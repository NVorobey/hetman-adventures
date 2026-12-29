// Екран бою: малювання поля, вибір дій гравцем, ходи комп'ютера.
import { drawSprite } from '../sprites.js';
import { playMortar, playClub, drawGunner, drawMine, drawGround, drawGunnerFx } from './gunner.js';
import { drawObject } from '../art/objects.js';
import { createField } from './field.js';
import {
  W, H, troopOf, unitAt, currentUnit, reachable, canShoot, canShootAt, canTarget, meleeFrom, isObstacle,
  actMove, actAttack, actShoot, actWait, actDefend, actEndTurn, aiAct, isWild, selectable, selectUnit, hasMoved, hpPercent, isIced, inBlast, canBombard, actBombard,
} from './engine.js';
import { BATTLE_SPELLS, canCast, castBattleSpell, spellTargets, freeCells } from './spells.js';
import { spellDescription } from '../spells.js';

const AI_DELAY = 550; // мс між ходами комп'ютера (без анімації)

// Швидкість анімації бою: 0 — вимкнено, 1 — звичайна, 2 — швидка. Зберігається в браузері.
const SPEED_KEY = 'kb2r.battleAnim';
export const ANIM_SPEEDS = ['вимкнено', 'звичайна', 'швидка'];
export function getAnimSpeed() {
  const v = localStorage.getItem(SPEED_KEY);
  return v === '0' || v === '2' ? Number(v) : 1;
}
export function setAnimSpeed(v) { localStorage.setItem(SPEED_KEY, String(v)); }

const ease = (k) => (k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2);
const sleepMs = (ms) => new Promise((r) => setTimeout(r, ms));

export function createBattleView() {
  const root = document.getElementById('battle');
  const canvas = document.getElementById('battle-canvas');
  const info = document.getElementById('battle-info');
  const logEl = document.getElementById('battle-log');
  const ctx = canvas.getContext('2d');
  const field = createField();
  let b = null, onEnd = null, cell = 40, ox = 0, oy = 0, raf = 0, aiTimer = 0, hover = null, dark = false;
  // Стан анімації: busy — програємо події (ввід вимкнено); pos — видима позиція загону (дробова, у клітинках);
  // shown — видима кількість (до удару показуємо стару); flash — коли загін блимає; fade — згасання знищених;
  // shots — снаряди в польоті; floats — числа, що спливають.
  let busy = false;
  const anim = { pos: new Map(), shown: new Map(), flash: new Map(), fade: new Map(), shots: [], floats: [], fx: [], pose: new Map(), quake: null };
  // Бойові чари: aim — чари, для яких гравець вибирає ціль ({ id, unit? } — для «Перенесення» спершу загін, потім клітинка).
  let aim = null;
  // Режим міномета: увімкнено кнопкою, доки він діє, дотик до клітинки — це постріл, а не хід.
  // mark — клітинка, на яку вже наведено дотиком (вистрілить другий дотик; мишею зону видно під курсором, тож досить кліку).
  let mortar = null;
  const mortarBtn = root.querySelector('[data-act="mortar"]');
  const spellPanel = document.createElement('div');
  spellPanel.className = 'battle-spells'; spellPanel.hidden = true;
  root.appendChild(spellPanel);
  const speedK = () => [0, 1, 0.5][getAnimSpeed()];

  // Плавна зміна від 0 до 1 за ms мілісекунд; fn(k) викликається щокадру.
  function tween(ms, fn) {
    return new Promise((resolve) => {
      const t0 = performance.now();
      const tick = (now) => {
        const k = Math.min(1, (now - t0) / ms);
        fn(k);
        if (k < 1) requestAnimationFrame(tick); else resolve();
      };
      requestAnimationFrame(tick);
    });
  }

  const unitById = (id) => b.units[id];
  const centerOf = (id) => { const p = anim.pos.get(id) ?? unitById(id); return { x: p.x, y: p.y }; };

  // Усі, кого зачепила подія: ціль (якщо стріляли не в порожню клітинку) й сусіди, яким дісталося від вибуху.
  const hitsOf = (e) => [...(e.type === 'hit' ? [e] : []), ...(e.splash ?? [])];

  // Програє накопичені події рушія. Позиції й кількості, які ще не «настали», показуємо старими.
  async function playEvents() {
    const evs = b.events.splice(0);
    const k = speedK();
    if (!evs.length || !k) { anim.pos.clear(); anim.shown.clear(); return; }
    busy = true; updateButtons();
    for (const e of evs) {
      if (e.type === 'move' && !anim.pos.has(e.unit)) anim.pos.set(e.unit, { ...e.path[0] });
      if (e.type === 'hit' || e.type === 'blast') for (const h of hitsOf(e)) if (!anim.shown.has(h.def)) anim.shown.set(h.def, h.before);
      if (e.type === 'regen' && !anim.shown.has(e.unit)) anim.shown.set(e.unit, e.before);
      if (e.type === 'spell') {
        for (const h of e.hits) if (!anim.shown.has(h.def)) anim.shown.set(h.def, h.before);
        if (e.heal && !anim.shown.has(e.heal.unit)) anim.shown.set(e.heal.unit, e.heal.before);
        if (e.move && !anim.pos.has(e.move.unit)) anim.pos.set(e.move.unit, { ...e.move.from });
      }
    }
    for (const e of evs) {
      if (e.type === 'spell') await playSpell(e, k);
      else if (e.type === 'move') await playMove(e, k);
      else if (e.type === 'hit' || e.type === 'blast') await playHit(e, k);
      else if (e.type === 'regen') {
        anim.shown.set(e.unit, e.after);
        const p = centerOf(e.unit);
        anim.floats.push({ x: p.x, y: p.y, text: `+${e.gain}`, color: '#7dff8a', t0: performance.now() });
        await sleepMs(350 * k);
      }
    }
    anim.pos.clear(); anim.shown.clear();
    busy = false;
  }

  // Чари: спершу видимий ефект, потім удари / лікування / переліт.
  async function playSpell(e, k) {
    const fx = (kind, at, ms) => { anim.fx.push({ kind, x: at.x, y: at.y, t0: performance.now(), ms }); return sleepMs(ms); };
    if (e.spell === 'leap') {
      await fx('leap', e.move.from, 260 * k);
      await playMove({ unit: e.move.unit, path: [e.move.from, e.move.to], fly: true }, k);
      return void await fx('leap', e.move.to, 260 * k);
    }
    const kind = e.spell;
    if (kind === 'fireball') { // куля летить згори до цілі
      const shot = { x: e.at.x, y: -1, kind: 'fire' };
      anim.shots.push(shot);
      await tween(320 * k, (q) => { shot.px = shot.x; shot.py = shot.y; shot.y = -1 + (e.at.y + 1) * q; });
      anim.shots.splice(anim.shots.indexOf(shot), 1);
    }
    const wait = fx(kind, e.at, ({ lightning: 380, fireball: 480, ice: 520, stoneskin: 520, livewater: 560, clone: 560 })[kind] * k);
    await sleepMs(150 * k);
    for (const h of e.hits) impact(h);
    if (e.heal) {
      anim.shown.set(e.heal.unit, e.heal.after);
      const p = centerOf(e.heal.unit);
      anim.floats.push({ x: p.x, y: p.y, text: e.heal.gain > 0 ? `+${e.heal.gain}` : '♥', color: '#7dff8a', t0: performance.now() });
    }
    await wait;
    const gone = e.hits.find((h) => h.after === 0);
    if (gone) for (const h of e.hits) if (h.after === 0) { const p = centerOf(h.def); anim.fade.set(h.def, { x: p.x, y: p.y, t0: performance.now(), ms: 450 * k }); }
    await sleepMs((gone ? 300 : 120) * k);
  }

  async function playMove(e, k) {
    const path = e.path;
    if (e.fly) { // переліт по дузі
      const [a, z] = [path[0], path[path.length - 1]];
      const dist = Math.hypot(z.x - a.x, z.y - a.y);
      await tween((260 + dist * 70) * k, (t) => {
        const q = ease(t);
        anim.pos.set(e.unit, { x: a.x + (z.x - a.x) * q, y: a.y + (z.y - a.y) * q - Math.sin(Math.PI * q) * Math.min(1.2, 0.3 + dist * 0.15) });
      });
    } else {
      for (let i = 1; i < path.length; i++) {
        const a = path[i - 1], z = path[i];
        await tween(170 * k, (t) => anim.pos.set(e.unit, { x: a.x + (z.x - a.x) * t, y: a.y + (z.y - a.y) * t }));
      }
    }
    anim.pos.set(e.unit, { ...path[path.length - 1] });
  }

  async function playHit(e, k) {
    const a = centerOf(e.att), d = e.at ?? centerOf(e.def);
    const att = unitById(e.att);
    if (troopOf(att).mortar) { // Рудий Артилерист — свої анімації
      const stage = { anim, tween, k, id: e.att, from: a, to: d, flip: att.side === 'B' };
      await (e.ranged || e.type === 'blast' ? playMortar : playClub)(stage, () => hitsOf(e).forEach(impact));
      await Promise.all(hitsOf(e).map((h) => afterImpact(h, k)));
      return;
    }
    if (e.ranged) { // снаряд: стріла / камінь / куля
      const t = troopOf(att);
      const kind = t.thrower ? 'rock' : t.id === 'blacksea' ? 'bullet' : t.id === 'slingers' ? 'stone' : t.id === 'overlord' ? 'orb' : 'arrow';
      const shot = { x: a.x, y: a.y, fx: a.x, fy: a.y, kind };
      anim.shots.push(shot);
      const dist = Math.hypot(d.x - a.x, d.y - a.y);
      const lob = kind === 'rock' || kind === 'stone' ? Math.min(1.5, 0.4 + dist * 0.15) : Math.min(0.5, dist * 0.06);
      await tween((180 + dist * 45) * k, (q) => {
        shot.px = shot.x; shot.py = shot.y;
        shot.x = a.x + (d.x - a.x) * q; shot.y = a.y + (d.y - a.y) * q - Math.sin(Math.PI * q) * lob;
      });
      anim.shots.splice(anim.shots.indexOf(shot), 1);
    } else { // випад до цілі й назад
      const base = anim.pos.get(e.att) ?? { x: att.x, y: att.y };
      const dx = (d.x - base.x) * 0.38, dy = (d.y - base.y) * 0.38;
      await tween(130 * k, (q) => anim.pos.set(e.att, { x: base.x + dx * q, y: base.y + dy * q }));
      impact(e);
      await tween(150 * k, (q) => anim.pos.set(e.att, { x: base.x + dx * (1 - q), y: base.y + dy * (1 - q) }));
      anim.pos.set(e.att, base);
      await afterImpact(e, k);
      return;
    }
    impact(e);
    await afterImpact(e, k);
  }

  function impact(e) {
    anim.shown.set(e.def, e.after);
    anim.flash.set(e.def, performance.now());
    const p = centerOf(e.def), single = troopOf(unitById(e.def)).single;
    const text = e.stone ? '🛡' : e.immune ? 'імунітет' : single ? (e.after ? `${e.hp}%` : '✖') : e.killed ? `−${e.killed}` : '0';
    anim.floats.push({ x: p.x, y: p.y, text, color: e.killed || single ? '#ff6b5e' : '#d8d8d8', t0: performance.now() });
  }

  async function afterImpact(e, k) {
    if (e.after === 0) { // знищено — згасає
      const p = centerOf(e.def);
      anim.fade.set(e.def, { x: p.x, y: p.y, t0: performance.now(), ms: 450 * k });
      await sleepMs(300 * k);
    } else await sleepMs(160 * k);
  }


  function resize() {
    const dpr = Math.max(1, window.devicePixelRatio || 1);
    const w = canvas.clientWidth, h = canvas.clientHeight;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cell = Math.floor(Math.min(w / W, h / H) * dpr) / dpr; // ціле число пікселів екрана — без розмиття
    ox = Math.floor((w - cell * W) / 2 * dpr) / dpr; oy = Math.floor((h - cell * H) / 2 * dpr) / dpr;
  }

  // Хід гравця — лише для керованих загонів; некеровані ходять самі.
  const isPlayerTurn = () => b && !b.over && currentUnit(b).side === b.playerSide && !isWild(currentUnit(b));

  // Що станеться, якщо гравець торкнеться клітинки.
  function actionAt(x, y) {
    if (!isPlayerTurn()) return null;
    if (aim) { // вибір цілі для чар
      const t = unitAt(b, x, y);
      if (aim.id === 'leap' && aim.unit) return freeCells(b).some((c) => c.x === x && c.y === y) ? { kind: 'spell', x, y } : null;
      return t && spellTargets(b, aim.id).includes(t) ? { kind: 'spell', target: t } : null;
    }
    const u = currentUnit(b);
    const target = unitAt(b, x, y);
    if (mortar) { // лише постріл: у ворога або в порожню клітинку
      if (target) return canShootAt(b, u, target) ? { kind: 'shoot', target, x, y } : null;
      return canBombard(b, u, x, y) ? { kind: 'bombard', x, y } : null;
    }
    if (target && !canTarget(u, target)) { // свій керований загін
      return target !== u && selectable(b).includes(target) ? { kind: 'select', target } : null;
    }
    if (target) { // ворог або свій некерований
      if (canShootAt(b, u, target)) return { kind: 'shoot', target };
      if (meleeFrom(b, u, target)) return { kind: 'attack', target };
      return null;
    }
    if (!target && reachable(b, u).has(`${x},${y}`)) return { kind: 'move', x, y };
    return null;
  }

  function draw(time) {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    ctx.fillStyle = '#1b1f2a';
    ctx.fillRect(0, 0, w, h);
    const now = performance.now();
    ctx.save();
    if (anim.quake) { // вибух струшує поле
      const q = (now - anim.quake.t0) / anim.quake.ms, p = cell * anim.quake.power * (1 - q);
      if (q >= 1) anim.quake = null; else ctx.translate(Math.sin(now / 13) * p, Math.cos(now / 11) * p);
    }
    const u = b && !b.over ? currentUnit(b) : null;
    const reach = isPlayerTurn() && !busy && !aim && !mortar ? reachable(b, u) : new Map();
    field.draw(ctx, ox, oy, cell, dark);
    for (const key of reach.keys()) { // куди можна піти
      const [x, y] = key.split(',').map(Number), m = cell * 0.05;
      ctx.fillStyle = 'rgba(255,244,190,0.26)'; ctx.strokeStyle = 'rgba(255,244,190,0.55)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.roundRect(ox + x * cell + m, oy + y * cell + m, cell - 2 * m, cell - 2 * m, cell * 0.1); ctx.fill(); ctx.stroke();
    }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (isObstacle(b, x, y)) drawObject(ctx, 'rock', ox + x * cell, oy + y * cell, cell, { scale: 0.94, flip: (x + y) % 2 === 1 });
    }

    if (mortar && !busy) { // куди долетить міна — помаранчеві клітинки з прицілом (жовті — це хід)
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        if (!actionAt(x, y)) continue;
        const px = ox + x * cell, py = oy + y * cell, m = cell * 0.05, cx = px + cell / 2, cy = py + cell / 2, r = cell * 0.1;
        ctx.fillStyle = 'rgba(255,110,40,0.2)'; ctx.strokeStyle = 'rgba(255,150,80,0.6)'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.roundRect(px + m, py + m, cell - 2 * m, cell - 2 * m, cell * 0.1); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(cx - r, cy); ctx.lineTo(cx + r, cy); ctx.moveTo(cx, cy - r); ctx.lineTo(cx, cy + r); ctx.stroke();
      }
    }

    // Ціль чар — фіолетова рамка.
    if (aim && !busy) {
      ctx.strokeStyle = 'rgba(200,140,255,0.95)'; ctx.fillStyle = 'rgba(200,140,255,0.18)'; ctx.lineWidth = 2.5;
      const cells = aim.id === 'leap' && aim.unit ? freeCells(b) : spellTargets(b, aim.id);
      for (const c of cells) { ctx.fillRect(ox + c.x * cell + 2, oy + c.y * cell + 2, cell - 4, cell - 4); ctx.strokeRect(ox + c.x * cell + 2, oy + c.y * cell + 2, cell - 4, cell - 4); }
    }
    // Свої загони, що ще не ходили в цьому раунді, — тонка жовта рамка (торкніться, щоб ходити ними).
    if (isPlayerTurn() && !busy && !aim && !mortar) {
      ctx.strokeStyle = 'rgba(242,194,48,0.85)'; ctx.lineWidth = 2;
      for (const v of selectable(b)) if (v !== u) ctx.strokeRect(ox + v.x * cell + 3, oy + v.y * cell + 3, cell - 6, cell - 6);
    }
    // Дальні ряди першими; кількість — поверх усіх, щоб сусід знизу її не затулив.
    const yOf = (v) => (anim.pos.get(v.id) ?? v).y;
    for (const f of anim.fx) drawGround(ctx, f, Math.max(0, now - f.t0) / f.ms, { cell, ox, oy }); // під загонами: приціл, вирва
    const seen = b.units.filter((v) => v.count > 0 || anim.pos.has(v.id) || anim.shown.get(v.id) > 0).sort((a, z) => yOf(a) - yOf(z));
    for (const v of seen) drawUnit(v, v === u && !busy, time);
    for (const v of seen) drawCount(v);
    for (const [id, f] of anim.fade) { // знищені загони згасають
      const k = (now - f.t0) / f.ms;
      if (k >= 1 || anim.shown.get(id) > 0) { anim.fade.delete(id); continue; }
      ctx.globalAlpha = 1 - k;
      drawUnit(unitById(id), false, time, { x: f.x, y: f.y + k * 0.15 });
      ctx.globalAlpha = 1;
    }
    for (const sh of anim.shots) if (sh.kind === 'mine') drawMine(ctx, sh, { cell, ox, oy }); else drawShot(sh);
    anim.fx = anim.fx.filter((f) => now - f.t0 < f.ms);
    for (const f of anim.fx) if (!drawGunnerFx(ctx, f, Math.max(0, now - f.t0) / f.ms, { cell, ox, oy })) drawFx(f, (now - f.t0) / f.ms);
    anim.floats = anim.floats.filter((f) => now - f.t0 < 1000);
    for (const f of anim.floats) { // числа втрат / поповнення спливають угору
      const k = (now - f.t0) / 1000;
      ctx.globalAlpha = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
      ctx.font = `800 ${Math.round(cell * 0.3)}px system-ui, sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const fx = ox + (f.x + 0.5) * cell, fy = oy + (f.y + 0.2 - k * 0.5) * cell;
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,0.8)'; ctx.strokeText(f.text, fx, fy);
      ctx.fillStyle = f.color; ctx.fillText(f.text, fx, fy);
      ctx.globalAlpha = 1;
    }

    // Підказка під курсором (ПК) або на клітинці, куди навели міномет дотиком.
    const spot = mortar?.mark ?? hover;
    if (spot && !busy) {
      const a = actionAt(spot.x, spot.y);
      if (a && a.kind !== 'move') {
        const blast = (a.kind === 'shoot' && troopOf(u).splash) || a.kind === 'bombard';
        const frame = (x, y) => ctx.strokeRect(ox + x * cell + 2, oy + y * cell + 2, cell - 4, cell - 4);
        if (blast) drawBlastZone(spot, u);
        ctx.strokeStyle = a.kind === 'spell' ? '#e0b0ff' : a.kind === 'bombard' ? '#ff8a3c' : a.kind === 'shoot' ? '#ffd23f' : a.kind === 'select' ? '#9cc0ff' : '#ff4d4d';
        ctx.lineWidth = 3;
        frame(spot.x, spot.y);
      }
    }
    ctx.strokeStyle = '#c9a84a'; ctx.lineWidth = 2;
    ctx.strokeRect(ox - 1, oy - 1, W * cell + 2, H * cell + 2);
    ctx.restore();
  }

  // Кого зачепить вибух: у режимі міномета — уся зона 3×3, а загони в ній — ворожі жовтим, свої червоним.
  function drawBlastZone(at, shooter) {
    const paint = (x, y, fill, line) => {
      ctx.fillStyle = fill; ctx.strokeStyle = line; ctx.lineWidth = 3;
      ctx.fillRect(ox + x * cell + 2, oy + y * cell + 2, cell - 4, cell - 4);
      ctx.strokeRect(ox + x * cell + 2, oy + y * cell + 2, cell - 4, cell - 4);
    };
    for (let y = Math.max(0, at.y - 1); y <= Math.min(H - 1, at.y + 1); y++) for (let x = Math.max(0, at.x - 1); x <= Math.min(W - 1, at.x + 1); x++) {
      const v = unitAt(b, x, y);
      if (!inBlast(at, { x, y })) { if (mortar) paint(x, y, 'rgba(255,110,40,0.35)', '#ff8a3c'); continue; }
      if (v && v !== shooter) paint(x, y, v.side === b.playerSide ? 'rgba(255,60,40,0.28)' : 'rgba(255,210,63,0.16)', v.side === b.playerSide ? '#ff4d4d' : 'rgba(255,210,63,0.8)');
      else if (mortar) paint(x, y, 'rgba(255,110,40,0.22)', 'rgba(255,138,60,0.35)');
    }
  }

  // Видимі ефекти чар (k — від 0 до 1).
  function drawFx(f, k) {
    const cx = ox + (f.x + 0.5) * cell, cy = oy + (f.y + 0.45) * cell;
    ctx.save();
    if (f.kind === 'lightning') { // зигзаг згори
      ctx.globalAlpha = k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4;
      const seed = Math.floor(performance.now() / 60);
      for (const [c, w] of [['rgba(150,190,255,0.6)', cell * 0.16], ['#ffffff', cell * 0.05]]) {
        ctx.strokeStyle = c; ctx.lineWidth = w; ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(cx, oy - cell * 0.2);
        for (let i = 1; i <= 6; i++) ctx.lineTo(cx + (i < 6 ? Math.sin(seed * 7 + i * 13) * cell * 0.3 : 0), oy - cell * 0.2 + (cy - oy + cell * 0.2) * i / 6);
        ctx.stroke();
      }
    } else if (f.kind === 'fireball') { // вибух на 3×3
      const r = cell * (0.4 + 1.2 * k);
      const g = ctx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r);
      g.addColorStop(0, `rgba(255,240,180,${1 - k})`); g.addColorStop(0.5, `rgba(255,140,40,${0.8 * (1 - k)})`); g.addColorStop(1, 'rgba(200,40,20,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fill();
    } else if (f.kind === 'ice' || f.kind === 'stoneskin' || f.kind === 'livewater' || f.kind === 'clone') {
      const col = { ice: '150,220,255', stoneskin: '190,180,165', livewater: '120,255,150', clone: '255,215,110' }[f.kind];
      ctx.globalAlpha = Math.sin(Math.PI * k);
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, cell * 0.6);
      g.addColorStop(0, `rgba(${col},0.75)`); g.addColorStop(1, `rgba(${col},0)`);
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, cell * 0.6, 0, 7); ctx.fill();
      ctx.strokeStyle = `rgba(${col},1)`; ctx.lineWidth = 2;
      for (let i = 0; i < 6; i++) { // іскри
        const a = i * Math.PI / 3 + k * 2, rr = cell * (0.2 + 0.3 * k);
        ctx.beginPath(); ctx.arc(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr - (f.kind === 'livewater' || f.kind === 'clone' ? k * cell * 0.3 : 0), cell * 0.04, 0, 7); ctx.stroke();
      }
    } else if (f.kind === 'leap') {
      ctx.globalAlpha = Math.sin(Math.PI * k);
      ctx.strokeStyle = '#e0b0ff'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(cx, oy + (f.y + 0.8) * cell, cell * 0.45 * (0.5 + k), cell * 0.16 * (0.5 + k), 0, 0, 7); ctx.stroke();
    }
    ctx.restore();
  }

  function drawShot(sh) {
    const x = ox + (sh.x + 0.5) * cell, y = oy + (sh.y + 0.4) * cell;
    const ang = Math.atan2(sh.y - (sh.py ?? sh.y), sh.x - (sh.px ?? sh.x - 0.01));
    ctx.save(); ctx.translate(x, y);
    const u = cell / 100; // усе нижче — у сотих частках клітинки
    ctx.scale(u, u); ctx.lineCap = 'round';
    if (sh.kind === 'arrow') {
      ctx.rotate(ang);
      for (const [c, w] of [['#2a1a10', 5], ['#c9a26a', 2.8]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(-24, 0); ctx.lineTo(18, 0); ctx.stroke(); }
      ctx.fillStyle = '#efe7d2'; ctx.strokeStyle = '#2a1a10'; ctx.lineWidth = 1;
      for (const f of [-1, 1]) { ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(-20, f * 6); ctx.lineTo(-29, f * 6); ctx.lineTo(-24, 0); ctx.fill(); ctx.stroke(); }
      ctx.fillStyle = '#d3dce6'; ctx.beginPath(); ctx.moveTo(29, 0); ctx.lineTo(16, -5); ctx.lineTo(16, 5); ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (sh.kind === 'fire') {
      const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 26);
      g.addColorStop(0, '#fff6c0'); g.addColorStop(0.4, '#ff9a2a'); g.addColorStop(1, 'rgba(220,50,20,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 26, 0, 7); ctx.fill();
    } else {
      const r = { rock: 14, stone: 6, bullet: 4, orb: 16 }[sh.kind];
      const [light, base, shade] = { rock: ['#c4beb6', '#8d8a86', '#4a4646'], stone: ['#d8d4cc', '#9b9a98', '#5a5858'], bullet: ['#8a8a92', '#3a3a42', '#15151a'], orb: ['#ffffff', '#b04dff', '#4a1080'] }[sh.kind];
      if (sh.kind === 'orb') { const q = ctx.createRadialGradient(0, 0, r * 0.5, 0, 0, r * 2); q.addColorStop(0, 'rgba(176,77,255,.6)'); q.addColorStop(1, 'rgba(176,77,255,0)'); ctx.fillStyle = q; ctx.beginPath(); ctx.arc(0, 0, r * 2, 0, 7); ctx.fill(); }
      const q = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r); q.addColorStop(0, light); q.addColorStop(0.5, base); q.addColorStop(1, shade);
      ctx.fillStyle = q; ctx.strokeStyle = '#1a1410'; ctx.lineWidth = sh.kind === 'orb' ? 0.1 : 1.2;
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }

  function drawUnit(v, active, time, at = null) {
    const t = troopOf(v);
    const p = at ?? anim.pos.get(v.id) ?? v;
    const flashAge = anim.flash.has(v.id) ? performance.now() - anim.flash.get(v.id) : Infinity;
    const shake = flashAge < 300 ? Math.sin(flashAge / 18) * cell * 0.05 * (1 - flashAge / 300) : 0;
    v = { ...v, x: p.x + shake / cell, y: p.y };
    const cx = ox + (v.x + 0.5) * cell, cy = oy + (v.y + 0.45) * cell;
    const mine = v.side === b.playerSide;
    if (active) {
      ctx.fillStyle = `rgba(242,194,48,${0.35 + 0.25 * Math.sin(time * 5)})`;
      ctx.fillRect(ox + v.x * cell, oy + v.y * cell, cell, cell);
    }
    const wild = isWild(v); // некерований — фіолетовий з пунктиром
    // підставка кольору сторони під спрайтом
    ctx.fillStyle = wild ? 'rgba(107,63,160,0.75)' : mine ? 'rgba(42,79,168,0.75)' : 'rgba(168,50,45,0.75)';
    ctx.beginPath(); ctx.ellipse(cx, oy + (v.y + 0.8) * cell, cell * 0.41, cell * 0.14, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = wild ? '#e0b0ff' : mine ? '#9cc0ff' : '#ffb0a8'; ctx.lineWidth = 2;
    if (wild) ctx.setLineDash([4, 3]);
    ctx.stroke();
    ctx.setLineDash([]);
    const size = cell; // ноги малюнка — на 0,955 його висоти, ставимо їх на підставку
    const bob = Math.round(Math.sin(time * 3 + v.x + v.y) * cell * 0.015);
    const pose = anim.pose.get(v.id);
    if (pose) drawGunner(ctx, pose, cx - size / 2, oy + (v.y - 0.125) * cell, size);
    else if (!drawSprite(ctx, t.id, cx - size / 2, oy + (v.y - 0.125) * cell + bob, size, v.side === 'B')) {
      ctx.fillStyle = '#fff';
      ctx.font = `700 ${Math.round(cell * 0.2)}px system-ui, sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(t.name.slice(0, 3), cx, cy);
    }
    if (v.stone) { // кам'яна шкіра — сіре кільце
      ctx.strokeStyle = 'rgba(200,190,175,0.95)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(cx, oy + (v.y + 0.45) * cell, cell * 0.38, cell * 0.44, 0, 0, Math.PI * 2); ctx.stroke();
    }
    if (isIced(b, v)) { // скуті кригою
      ctx.fillStyle = 'rgba(150,220,255,0.28)';
      ctx.beginPath(); ctx.ellipse(cx, oy + (v.y + 0.45) * cell, cell * 0.38, cell * 0.44, 0, 0, Math.PI * 2); ctx.fill();
      ctx.font = `${Math.round(cell * 0.24)}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = '#d8f2ff'; ctx.fillText('❄', ox + (v.x + 0.85) * cell, oy + (v.y + 0.15) * cell);
    }
    if (flashAge < 260) { // удар — червоний спалах
      ctx.fillStyle = `rgba(255,60,40,${0.45 * (1 - flashAge / 260)})`;
      ctx.beginPath(); ctx.ellipse(cx, oy + (v.y + 0.45) * cell, cell * 0.4, cell * 0.45, 0, 0, Math.PI * 2); ctx.fill();
    }
  }

  // Кількість бійців — табличка кольору сторони під загоном.
  function drawCount(u) {
    const t = troopOf(u), p = anim.pos.get(u.id) ?? u, v = { ...u, x: p.x, y: p.y, count: anim.shown.get(u.id) ?? u.count };
    if (v.count <= 0) return;
    const cx = ox + (v.x + 0.5) * cell;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const label = t.invulnerable ? '🛡' : t.single ? `♥ ${hpPercent(v)}%` : String(v.count);
    ctx.font = `600 ${Math.round(cell * 0.19)}px system-ui, sans-serif`;
    const lw = ctx.measureText(label).width + 8, lh = cell * 0.24;
    ctx.fillStyle = 'rgba(16,14,22,0.85)';
    ctx.strokeStyle = isWild(v) ? '#c08af0' : v.side === b.playerSide ? '#7fb0ff' : '#ff9488'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.roundRect(cx - lw / 2, oy + (v.y + 1) * cell - lh - 2, lw, lh, lh * 0.3); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(label, cx, oy + (v.y + 1) * cell - lh / 2 - 2);
  }

  function updateInfo() {
    logEl.textContent = b.log.slice(-3).join('\n');
    if (b.over) { info.textContent = 'Бій закінчено'; return; }
    const u = currentUnit(b), t = troopOf(u);
    if (aim) {
      const sp = BATTLE_SPELLS.find((s) => s.id === aim.id);
      info.textContent = `Чари «${sp.name}»: ${aim.id === 'leap' ? (aim.unit ? 'виберіть вільну клітинку' : 'виберіть свій загін')
        : sp.target === 'enemy' ? 'виберіть ворожий загін' : 'виберіть свій загін'} (фіолетова рамка)`;
      updateButtons();
      return;
    }
    if (mortar) {
      const own = mortar.mark ? b.units.filter((v) => v.count > 0 && v !== u && v.side === b.playerSide && inBlast(mortar.mark, v)) : [];
      info.textContent = mortar.mark ? `Наведено! Торкніться ще раз, щоб вистрілити${own.length ? `. Зачепить своїх: ${own.map((v) => troopOf(v).name).join(', ')}` : ''}`
        : 'Міномет: виберіть, куди стріляти (помаранчеві клітинки)';
      updateButtons();
      return;
    }
    const who = isWild(u) ? `Некеровані (слухаються до ${u.cap})` : u.side === b.playerSide ? 'Ваш хід' : 'Хід ворога';
    const extra = (t.shots ? ` · ${t.mortar ? 'мін' : 'стріл'}: ${u.shots === Infinity ? '∞' : u.shots}${canShoot(b, u) ? (t.splash ? ', вибух зачіпає всіх поруч із ціллю, і своїх' : '') : t.mortar ? ' (ворог поруч — б\u2019є гранатометом)' : ' (ворог поруч — лише врукопаш)'}` : '')
      + (hasMoved(u) ? ` · кроків лишилось: ${u.movesLeft} («Чекати» — завершити хід)` : '');
    const others = isPlayerTurn() ? selectable(b).length - 1 : 0;
    info.textContent = `${who}: ${t.name}${t.single ? '' : ` × ${u.count}`}${t.fly ? ' · літають' : ''}${extra}`
      + (others > 0 ? ' · можна вибрати інший загін (жовта рамка)' : '');
    updateButtons();
  }

  function updateButtons() {
    for (const btn of root.querySelectorAll('[data-act]')) btn.disabled = busy || !isPlayerTurn() || (!!aim && btn.dataset.act !== 'spell') || (!!mortar && btn.dataset.act !== 'mortar');
    // Кнопка міномета є, лише коли в бою є свій мінометник, і видно її в його хід (місце лишається, щоб поле не стрибало).
    mortarBtn.hidden = !b.units.some((v) => v.side === b.playerSide && troopOf(v).splash);
    const gunner = isPlayerTurn() && !!troopOf(currentUnit(b)).splash;
    mortarBtn.style.visibility = gunner ? '' : 'hidden';
    if (gunner && !canShoot(b, currentUnit(b))) mortarBtn.disabled = true;
    mortarBtn.classList.toggle('on', !!mortar);
    mortarBtn.setAttribute('aria-pressed', String(!!mortar));
    mortarBtn.textContent = mortar ? 'Скасувати постріл і ходити' : 'Стріляти по клітинці';
    const sb = root.querySelector('[data-act="spell"]');
    if (sb) {
      sb.textContent = aim ? 'Скасувати' : 'Чари';
      if (!aim && !busy && isPlayerTurn() && !canCast(b)) sb.disabled = true;
    }
  }

  // Список бойових чар (кількість у запасі, сила).
  function openSpellPanel() {
    spellPanel.replaceChildren();
    const head = document.createElement('div');
    head.className = 'battle-spells-head';
    head.textContent = `Чари (магічна сила ${b.magic}; одні чари за раунд)`;
    spellPanel.appendChild(head);
    for (const sp of BATTLE_SPELLS) {
      const n = b.spells[sp.id] ?? 0;
      const btn = document.createElement('button');
      btn.className = 'btn';
      btn.innerHTML = `<span><b>${sp.name}</b> × ${n}</span><small>${spellDescription(sp.id, { magic: b.magic }).replace(/^У бою\. /, '')}</small>`;
      btn.disabled = !n || !spellTargets(b, sp.id).length;
      btn.addEventListener('click', () => { spellPanel.hidden = true; aim = { id: sp.id }; updateInfo(); });
      spellPanel.appendChild(btn);
    }
    const close = document.createElement('button');
    close.className = 'btn'; close.textContent = 'Закрити';
    close.addEventListener('click', () => { spellPanel.hidden = true; });
    spellPanel.appendChild(close);
    spellPanel.hidden = false;
  }

  // Після кожної дії: програємо анімацію, потім оновлюємо підказки й передаємо хід.
  async function step() {
    const battle = b;
    await playEvents();
    if (b !== battle || root.hidden) return;
    updateInfo();
    if (b.over) { setTimeout(() => finish(b.over.winner === b.playerSide ? 'win' : 'lose'), 700); return; }
    if (!isPlayerTurn()) aiTimer = setTimeout(() => { aiAct(b); step(); }, speedK() ? AI_DELAY * 0.5 * speedK() : AI_DELAY);
  }

  function finish(result) {
    clearTimeout(aiTimer);
    cancelAnimationFrame(raf);
    root.hidden = true;
    aim = null; mortar = null; spellPanel.hidden = true;
    const cb = onEnd; onEnd = null;
    cb?.(result);
  }

  function loop(now) { draw(now / 1000); raf = requestAnimationFrame(loop); }

  const cellOf = (e) => {
    const r = canvas.getBoundingClientRect();
    const x = Math.floor((e.clientX - r.left - ox) / cell), y = Math.floor((e.clientY - r.top - oy) / cell);
    return x >= 0 && y >= 0 && x < W && y < H ? { x, y } : null;
  };
  canvas.addEventListener('pointermove', (e) => { hover = cellOf(e); });
  canvas.addEventListener('pointerdown', (e) => {
    const c = cellOf(e);
    if (!c || busy) return;
    const a = actionAt(c.x, c.y);
    if (!a) return;
    if (mortar) {
      const aimed = e.pointerType === 'mouse' || (mortar.mark?.x === c.x && mortar.mark.y === c.y);
      if (!aimed) { mortar.mark = c; updateInfo(); return; }
      mortar = null;
      if (a.kind === 'bombard') actBombard(b, a.x, a.y); else actShoot(b, a.target);
      step();
      return;
    }
    if (a.kind === 'spell') {
      if (aim.id === 'leap' && !aim.unit) { aim.unit = a.target; updateInfo(); return; }
      const ok = aim.id === 'leap' ? castBattleSpell(b, 'leap', aim.unit, { x: a.x, y: a.y }) : castBattleSpell(b, aim.id, a.target);
      aim = null;
      if (ok) step(); else updateInfo();
      return;
    }
    if (a.kind === 'select') { selectUnit(b, a.target); updateInfo(); return; }
    if (a.kind === 'move') actMove(b, a.x, a.y, true);
    else if (a.kind === 'attack') actAttack(b, a.target);
    else actShoot(b, a.target);
    step();
  });
  for (const btn of root.querySelectorAll('[data-act]')) {
    btn.addEventListener('click', () => {
      if (!isPlayerTurn() || busy) return;
      const act = btn.dataset.act;
      if (act === 'spell') {
        if (aim) { aim = null; updateInfo(); } else if (canCast(b)) openSpellPanel();
        return;
      }
      if (act === 'mortar') { mortar = mortar ? null : { mark: null }; hover = null; updateInfo(); return; }
      if (act === 'wait') { actWait(b); step(); }
      else if (act === 'defend') { actDefend(b); step(); }
      else if (act === 'end') { actEndTurn(b); step(); }
      else if (act === 'retreat') {
        if (btn.dataset.armed) { delete btn.dataset.armed; btn.textContent = 'Відступити'; finish('retreat'); }
        else { btn.dataset.armed = '1'; btn.textContent = 'Точно відступити?'; }
      }
    });
  }
  // Поле змінює розмір і тоді, коли підказка над ним займає ще один рядок.
  new ResizeObserver(() => { if (!root.hidden && b) { resize(); draw(performance.now() / 1000); } }).observe(canvas);

  return {
    isActive: () => !root.hidden,
    // Запускає бій; onFinish(result: 'win' | 'lose' | 'retreat'). onDark — поле Темного континенту.
    start(battle, onFinish, onDark = false) {
      dark = onDark;
      b = battle; onEnd = onFinish; hover = null; busy = false; aim = null; mortar = null; spellPanel.hidden = true;
      anim.pos.clear(); anim.shown.clear(); anim.flash.clear(); anim.fade.clear(); anim.shots.length = 0; anim.floats.length = 0; anim.fx.length = 0; anim.pose.clear(); anim.quake = null;
      root.hidden = false;
      const rb = root.querySelector('[data-act="retreat"]');
      delete rb.dataset.armed; rb.textContent = 'Відступити';
      resize();
      raf = requestAnimationFrame(loop);
      step();
    },
  };
}
