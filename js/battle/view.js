// Екран бою: малювання поля, вибір дій гравцем, ходи комп'ютера.
import { drawSprite } from '../sprites.js';
import {
  W, H, troopOf, unitAt, currentUnit, reachable, canShoot, meleeFrom, isObstacle,
  actMove, actAttack, actShoot, actWait, actDefend, actEndTurn, aiAct, isWild, selectable, selectUnit, hasMoved, hpPercent,
} from './engine.js';

const AI_DELAY = 550; // мс між ходами комп'ютера

export function createBattleView() {
  const root = document.getElementById('battle');
  const canvas = document.getElementById('battle-canvas');
  const info = document.getElementById('battle-info');
  const logEl = document.getElementById('battle-log');
  const ctx = canvas.getContext('2d');
  let b = null, onEnd = null, cell = 40, ox = 0, oy = 0, raf = 0, aiTimer = 0, hover = null, dark = false;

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
    if (target && target.side === u.side) {
      return target !== u && selectable(b).includes(target) ? { kind: 'select', target } : null;
    }
    if (target && target.side !== u.side) {
      if (canShoot(b, u)) return { kind: 'shoot', target };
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
    const reach = isPlayerTurn() ? reachable(b, u) : new Map();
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

    // Свої загони, що ще не ходили в цьому циклі, — тонка жовта рамка (торкніться, щоб ходити ними).
    if (isPlayerTurn()) {
      ctx.strokeStyle = 'rgba(242,194,48,0.85)'; ctx.lineWidth = 2;
      for (const v of selectable(b)) if (v !== u) ctx.strokeRect(ox + v.x * cell + 3, oy + v.y * cell + 3, cell - 6, cell - 6);
    }
    for (const v of b.units) if (v.count > 0) drawUnit(v, v === u, time);

    // Підказка під курсором (ПК).
    if (hover) {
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

  function drawUnit(v, active, time) {
    const t = troopOf(v);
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
    for (const btn of root.querySelectorAll('[data-act]')) btn.disabled = !isPlayerTurn();
  }

  function step() {
    updateInfo();
    if (b.over) { setTimeout(() => finish(b.over.winner === b.playerSide ? 'win' : 'lose'), 700); return; }
    if (!isPlayerTurn()) aiTimer = setTimeout(() => { aiAct(b); step(); }, AI_DELAY);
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
    if (!c) return;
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
      if (!isPlayerTurn()) return;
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
      b = battle; onEnd = onFinish; hover = null;
      root.hidden = false;
      const rb = root.querySelector('[data-act="retreat"]');
      delete rb.dataset.armed; rb.textContent = 'Відступити';
      resize();
      raf = requestAnimationFrame(loop);
      step();
    },
  };
}
