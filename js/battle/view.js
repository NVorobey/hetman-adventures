// Екран бою: малювання поля, вибір дій гравцем, ходи комп'ютера.
import { drawSprite } from '../sprites.js';
import {
  W, H, troopOf, unitAt, currentUnit, reachable, canShoot, canShootAt, canTarget, meleeFrom, isObstacle,
  actMove, actAttack, actShoot, actWait, actDefend, actEndTurn, aiAct, isWild, selectable, selectUnit, hasMoved, hpPercent,
} from './engine.js';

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
  let b = null, onEnd = null, cell = 40, ox = 0, oy = 0, raf = 0, aiTimer = 0, hover = null, dark = false;
  // Стан анімації: busy — програємо події (ввід вимкнено); pos — видима позиція загону (дробова, у клітинках);
  // shown — видима кількість (до удару показуємо стару); flash — коли загін блимає; fade — згасання знищених;
  // shots — снаряди в польоті; floats — числа, що спливають.
  let busy = false;
  const anim = { pos: new Map(), shown: new Map(), flash: new Map(), fade: new Map(), shots: [], floats: [] };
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

  // Програє накопичені події рушія. Позиції й кількості, які ще не «настали», показуємо старими.
  async function playEvents() {
    const evs = b.events.splice(0);
    const k = speedK();
    if (!evs.length || !k) { anim.pos.clear(); anim.shown.clear(); return; }
    busy = true; updateButtons();
    for (const e of evs) {
      if (e.type === 'move' && !anim.pos.has(e.unit)) anim.pos.set(e.unit, { ...e.path[0] });
      if (e.type === 'hit' && !anim.shown.has(e.def)) anim.shown.set(e.def, e.before);
      if (e.type === 'regen' && !anim.shown.has(e.unit)) anim.shown.set(e.unit, e.before);
    }
    for (const e of evs) {
      if (e.type === 'move') await playMove(e, k);
      else if (e.type === 'hit') await playHit(e, k);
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
    const a = centerOf(e.att), d = centerOf(e.def);
    const att = unitById(e.att);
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
    const text = single ? (e.after ? `${e.hp}%` : '✖') : e.killed ? `−${e.killed}` : '0';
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
    cell = Math.floor(Math.min(w / W, h / H));
    ox = Math.floor((w - cell * W) / 2); oy = Math.floor((h - cell * H) / 2);
  }

  // Хід гравця — лише для керованих загонів; некеровані ходять самі.
  const isPlayerTurn = () => b && !b.over && currentUnit(b).side === b.playerSide && !isWild(currentUnit(b));

  // Що станеться, якщо гравець торкнеться клітинки.
  function actionAt(x, y) {
    if (!isPlayerTurn()) return null;
    const u = currentUnit(b);
    const target = unitAt(b, x, y);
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
    const u = b && !b.over ? currentUnit(b) : null;
    const reach = isPlayerTurn() && !busy ? reachable(b, u) : new Map();
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const px = ox + x * cell, py = oy + y * cell;
      ctx.fillStyle = dark ? ((x + y) % 2 ? '#3d3a4a' : '#444153') : (x + y) % 2 ? '#5a9642' : '#62a048';
      ctx.fillRect(px, py, cell, cell);
      if (reach.has(`${x},${y}`)) { ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fillRect(px, py, cell, cell); }
      if (isObstacle(b, x, y)) drawRock(px, py);
    }
    ctx.strokeStyle = 'rgba(0,0,0,0.15)';
    for (let i = 0; i <= W; i++) { ctx.beginPath(); ctx.moveTo(ox + i * cell + 0.5, oy); ctx.lineTo(ox + i * cell + 0.5, oy + H * cell); ctx.stroke(); }
    for (let i = 0; i <= H; i++) { ctx.beginPath(); ctx.moveTo(ox, oy + i * cell + 0.5); ctx.lineTo(ox + W * cell, oy + i * cell + 0.5); ctx.stroke(); }

    // Свої загони, що ще не ходили в цьому раунді, — тонка жовта рамка (торкніться, щоб ходити ними).
    if (isPlayerTurn() && !busy) {
      ctx.strokeStyle = 'rgba(242,194,48,0.85)'; ctx.lineWidth = 2;
      for (const v of selectable(b)) if (v !== u) ctx.strokeRect(ox + v.x * cell + 3, oy + v.y * cell + 3, cell - 6, cell - 6);
    }
    for (const v of b.units) if (v.count > 0 || anim.pos.has(v.id) || anim.shown.get(v.id) > 0) drawUnit(v, v === u && !busy, time);
    const now = performance.now();
    for (const [id, f] of anim.fade) { // знищені загони згасають
      const k = (now - f.t0) / f.ms;
      if (k >= 1 || anim.shown.get(id) > 0) { anim.fade.delete(id); continue; }
      ctx.globalAlpha = 1 - k;
      drawUnit(unitById(id), false, time, { x: f.x, y: f.y + k * 0.15 }, 0);
      ctx.globalAlpha = 1;
    }
    for (const sh of anim.shots) drawShot(sh);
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

    // Підказка під курсором (ПК).
    if (hover && !busy) {
      const a = actionAt(hover.x, hover.y);
      if (a && a.kind !== 'move') {
        ctx.strokeStyle = a.kind === 'shoot' ? '#ffd23f' : a.kind === 'select' ? '#9cc0ff' : '#ff4d4d';
        ctx.lineWidth = 3;
        ctx.strokeRect(ox + hover.x * cell + 2, oy + hover.y * cell + 2, cell - 4, cell - 4);
      }
    }
    ctx.strokeStyle = '#c9a84a'; ctx.lineWidth = 2;
    ctx.strokeRect(ox - 1, oy - 1, W * cell + 2, H * cell + 2);
  }

  function drawRock(px, py) {
    ctx.fillStyle = '#7d776d';
    ctx.beginPath();
    ctx.moveTo(px + cell * 0.15, py + cell * 0.85);
    ctx.lineTo(px + cell * 0.3, py + cell * 0.35);
    ctx.lineTo(px + cell * 0.6, py + cell * 0.2);
    ctx.lineTo(px + cell * 0.85, py + cell * 0.5);
    ctx.lineTo(px + cell * 0.85, py + cell * 0.85);
    ctx.fill();
  }

  function drawShot(sh) {
    const x = ox + (sh.x + 0.5) * cell, y = oy + (sh.y + 0.4) * cell;
    const ang = Math.atan2(sh.y - (sh.py ?? sh.y), sh.x - (sh.px ?? sh.x - 0.01));
    ctx.save(); ctx.translate(x, y);
    if (sh.kind === 'arrow') {
      ctx.rotate(ang); ctx.strokeStyle = '#e8dcc0'; ctx.lineWidth = Math.max(2, cell * 0.035);
      ctx.beginPath(); ctx.moveTo(-cell * 0.22, 0); ctx.lineTo(cell * 0.18, 0); ctx.stroke();
      ctx.fillStyle = '#b9c0c8'; ctx.beginPath(); ctx.moveTo(cell * 0.24, 0); ctx.lineTo(cell * 0.14, -cell * 0.05); ctx.lineTo(cell * 0.14, cell * 0.05); ctx.fill();
    } else {
      const r = { rock: 0.13, stone: 0.05, bullet: 0.035, orb: 0.16 }[sh.kind] * cell;
      ctx.fillStyle = { rock: '#7d776d', stone: '#9a9a9a', bullet: '#2a2a2a', orb: '#b04dff' }[sh.kind];
      ctx.strokeStyle = sh.kind === 'orb' ? '#e6c8ff' : '#1a1410'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, Math.max(2, r), 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }

  function drawUnit(v, active, time, at = null, shownCount = null) {
    const t = troopOf(v);
    const p = at ?? anim.pos.get(v.id) ?? v;
    const flashAge = anim.flash.has(v.id) ? performance.now() - anim.flash.get(v.id) : Infinity;
    const shake = flashAge < 300 ? Math.sin(flashAge / 18) * cell * 0.05 * (1 - flashAge / 300) : 0;
    v = { ...v, x: p.x + shake / cell, y: p.y, count: shownCount ?? anim.shown.get(v.id) ?? v.count };
    const cx = ox + (v.x + 0.5) * cell, cy = oy + (v.y + 0.45) * cell, r = cell * 0.32;
    const mine = v.side === b.playerSide;
    if (active) {
      ctx.fillStyle = `rgba(242,194,48,${0.35 + 0.25 * Math.sin(time * 5)})`;
      ctx.fillRect(ox + v.x * cell, oy + v.y * cell, cell, cell);
    }
    const wild = isWild(v); // некерований — фіолетовий з пунктиром
    // підставка кольору сторони під спрайтом
    ctx.fillStyle = wild ? 'rgba(107,63,160,0.75)' : mine ? 'rgba(42,79,168,0.75)' : 'rgba(168,50,45,0.75)';
    ctx.beginPath(); ctx.ellipse(cx, oy + (v.y + 0.78) * cell, cell * 0.38, cell * 0.13, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = wild ? '#e0b0ff' : mine ? '#9cc0ff' : '#ffb0a8'; ctx.lineWidth = 2;
    if (wild) ctx.setLineDash([4, 3]);
    ctx.stroke();
    ctx.setLineDash([]);
    const size = Math.floor(cell * 0.82);
    const bob = Math.round(Math.sin(time * 3 + v.x + v.y) * cell * 0.015);
    if (!drawSprite(ctx, t.id, Math.round(cx - size / 2), Math.round(oy + v.y * cell + cell * 0.02) + bob, size, v.side === 'B')) {
      ctx.fillStyle = '#fff';
      ctx.font = `700 ${Math.round(cell * 0.2)}px system-ui, sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(t.name.slice(0, 3), cx, cy);
    }
    if (flashAge < 260) { // удар — червоний спалах
      ctx.fillStyle = `rgba(255,60,40,${0.45 * (1 - flashAge / 260)})`;
      ctx.beginPath(); ctx.ellipse(cx, oy + (v.y + 0.45) * cell, cell * 0.4, cell * 0.45, 0, 0, Math.PI * 2); ctx.fill();
    }
    if (v.count <= 0 && !at) return;
    // кількість
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const label = t.single ? `♥ ${hpPercent(v)}%` : String(v.count);
    ctx.font = `600 ${Math.round(cell * 0.19)}px system-ui, sans-serif`;
    const lw = ctx.measureText(label).width + 8, lh = cell * 0.24;
    ctx.fillStyle = 'rgba(0,0,0,0.75)';
    ctx.fillRect(cx - lw / 2, oy + (v.y + 1) * cell - lh - 2, lw, lh);
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(label, cx, oy + (v.y + 1) * cell - lh / 2 - 2);
  }

  function updateInfo() {
    logEl.textContent = b.log.slice(-3).join('\n');
    if (b.over) { info.textContent = 'Бій закінчено'; return; }
    const u = currentUnit(b), t = troopOf(u);
    const who = isWild(u) ? `Некеровані (слухаються до ${u.cap})` : u.side === b.playerSide ? 'Ваш хід' : 'Хід ворога';
    const extra = (t.shots ? ` · стріл: ${u.shots}${canShoot(b, u) ? '' : ' (ворог поруч — лише врукопаш)'}` : '')
      + (hasMoved(u) ? ` · кроків лишилось: ${u.movesLeft} («Чекати» — завершити хід)` : '');
    const others = isPlayerTurn() ? selectable(b).length - 1 : 0;
    info.textContent = `${who}: ${t.name}${t.single ? '' : ` × ${u.count}`}${t.fly ? ' · літають' : ''}${extra}`
      + (others > 0 ? ' · можна вибрати інший загін (жовта рамка)' : '');
    updateButtons();
  }

  function updateButtons() {
    for (const btn of root.querySelectorAll('[data-act]')) btn.disabled = busy || !isPlayerTurn();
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
      if (act === 'wait') { actWait(b); step(); }
      else if (act === 'defend') { actDefend(b); step(); }
      else if (act === 'end') { actEndTurn(b); step(); }
      else if (act === 'retreat') {
        if (btn.dataset.armed) { delete btn.dataset.armed; btn.textContent = 'Відступити'; finish('retreat'); }
        else { btn.dataset.armed = '1'; btn.textContent = 'Точно відступити?'; }
      }
    });
  }
  window.addEventListener('resize', () => { if (!root.hidden) resize(); });

  return {
    isActive: () => !root.hidden,
    // Запускає бій; onFinish(result: 'win' | 'lose' | 'retreat'). onDark — поле Темного континенту.
    start(battle, onFinish, onDark = false) {
      dark = onDark;
      b = battle; onEnd = onFinish; hover = null; busy = false;
      anim.pos.clear(); anim.shown.clear(); anim.flash.clear(); anim.fade.clear(); anim.shots.length = 0; anim.floats.length = 0;
      root.hidden = false;
      const rb = root.querySelector('[data-act="retreat"]');
      delete rb.dataset.armed; rb.textContent = 'Відступити';
      resize();
      raf = requestAnimationFrame(loop);
      step();
    },
  };
}
