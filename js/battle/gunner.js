// Анімація Рудого Артилериста в бою: постріл із міномета (заряджання, спалах, політ міни, вибух) і удар гранатометом.
// Сцени playMortar / playClub лише змінюють anim (див. view.js), а малюють функції draw… нижче.
// stage: { anim, tween, k — множник тривалості, id — загін, from, to — клітинки, flip — дивиться ліворуч }.
import { drawSprite } from '../sprites.js';

// Точки на малюнку (частки клітинки атласу): дуло міномета й плече, навколо якого ходить рука з гранатометом.
const MUZZLE = { x: 0.863, y: 0.472 }, SHOULDER = { x: 0.458, y: 0.501 };
const SPRITE_Y = -0.125; // малюнок стоїть трохи вище за свою клітинку (як у view.js)
const TUBE = 27 * Math.PI / 180; // нахил труби від вертикалі
const calm = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
const easeOut = (t) => 1 - (1 - t) ** 3;

const addFx = (anim, kind, at, ms, extra = {}) => anim.fx.push({ kind, x: at.x, y: at.y, t0: performance.now(), ms, ...extra });
const quake = (anim, power, ms) => { if (!calm()) anim.quake = { t0: performance.now(), ms, power }; };

export async function playMortar({ anim, tween, k, id, from, to, flip }, hit) {
  const side = flip ? -1 : 1;
  const muzzle = { x: from.x + (flip ? 1 - MUZZLE.x : MUZZLE.x), y: from.y + SPRITE_Y + MUZZLE.y };
  // Міна (центр у клітинках) ковзає в дуло стабілізатором униз.
  const mine = { kind: 'mine', x: muzzle.x, y: muzzle.y, ang: -Math.PI / 2 + side * TUBE, fade: 1 };
  anim.shots.push(mine);
  addFx(anim, 'target', to, 1500 * k);
  await tween(260 * k, (t) => {
    const d = 0.42 * (1 - t * t);
    mine.x = muzzle.x + side * Math.sin(TUBE) * d; mine.y = muzzle.y - Math.cos(TUBE) * d;
    mine.fade = t > 0.85 ? (1 - t) / 0.15 : 1; // сховалась у трубі
  });
  mine.fade = 0;
  await tween(90 * k, () => {});
  // Постріл: спалах, дим, віддача
  addFx(anim, 'muzzle', muzzle, 520 * k, { side });
  quake(anim, 0.025, 160 * k);
  const recoil = tween(240 * k, (t) => anim.pose.set(id, { kind: 'mortar', flip, kick: Math.sin(Math.PI * Math.min(1, t * 1.15)) * (1 - t * 0.4) })).then(() => anim.pose.delete(id));
  const end = { x: to.x + 0.5, y: to.y + 0.55 }, dist = Math.hypot(end.x - muzzle.x, end.y - muzzle.y), lob = 1.5 + dist * 0.16;
  let puff = 0;
  mine.fade = 1;
  await tween((460 + dist * 55) * k, (t) => {
    const px = mine.x, py = mine.y;
    mine.x = muzzle.x + (end.x - muzzle.x) * t;
    mine.y = muzzle.y + (end.y - muzzle.y) * t - 4 * lob * t * (1 - t);
    if (t > 0) mine.ang = Math.atan2(mine.y - py, mine.x - px || 1e-6);
    if (t - puff > 0.05 && t < 0.95) { puff = t; addFx(anim, 'puff', { x: mine.x, y: mine.y }, 420 * k); }
  });
  await recoil;
  anim.shots.splice(anim.shots.indexOf(mine), 1);
  anim.fx = anim.fx.filter((f) => f.kind !== 'target');
  addFx(anim, 'crater', to, 2600 * k);
  addFx(anim, 'blast', to, 820 * k);
  addFx(anim, 'wave', to, 620 * k);
  quake(anim, 0.09, 380 * k);
  hit();
  await tween(380 * k, () => {});
}

export async function playClub({ anim, tween, k, id, from, to, flip }, hit) {
  const dx = to.x - from.x, dy = to.y - from.y;
  if (dx) flip = dx < 0; // обертається до того, кого б'є
  const pose = { kind: 'club', flip, angle: 0.5 };
  const REST = 0.5, BACK = -2.1, DOWN = 0.55; // кути гранатомета: спокій, замах за спину, удар
  const step = (q) => anim.pos.set(id, { x: from.x + dx * 0.24 * q, y: from.y + dy * 0.24 * q });
  anim.pose.set(id, pose);
  await tween(260 * k, (t) => { pose.angle = REST + (BACK - REST) * easeOut(t); step(-0.35 * easeOut(t)); });
  await tween(70 * k, () => {});
  await tween(130 * k, (t) => { pose.angle = BACK + (DOWN - BACK) * t * t; step(-0.35 + 1.35 * t * t); });
  addFx(anim, 'bonk', { x: from.x + dx * 0.8, y: from.y + dy * 0.8 }, 380 * k);
  quake(anim, 0.05, 220 * k);
  hit();
  await tween(150 * k, (t) => { pose.angle = DOWN - Math.sin(Math.PI * t) * 0.18; });
  await tween(220 * k, (t) => { pose.angle = DOWN + (REST - DOWN) * t; step(1 - t); });
  anim.pos.set(id, { x: from.x, y: from.y });
  anim.pose.delete(id);
}

// Артилерист посеред дії; (x, y, size) — квадрат малюнка.
export function drawGunner(ctx, pose, x, y, size) {
  ctx.save();
  if (pose.flip) { ctx.translate(2 * x + size, 0); ctx.scale(-1, 1); }
  if (pose.kind === 'mortar') { // віддача: осідає й відхиляється назад
    ctx.translate(x + size * 0.5, y + size * 0.955);
    ctx.scale(1 + pose.kick * 0.04, 1 - pose.kick * 0.07);
    ctx.rotate(-pose.kick * 0.05);
    drawSprite(ctx, 'artillerist', -size * 0.5, -size * 0.955, size);
  } else {
    drawSprite(ctx, 'artillerist-body', x, y, size);
    ctx.translate(x + size * SHOULDER.x, y + size * SHOULDER.y);
    ctx.rotate(pose.angle);
    drawSprite(ctx, 'artillerist-club', -size * SHOULDER.x, -size * SHOULDER.y, size);
  }
  ctx.restore();
}

// Міна: крапля зі стабілізатором; x, y — центр у клітинках.
export function drawMine(ctx, sh, { cell, ox, oy }) {
  if (!sh.fade) return;
  const u = cell / 100;
  ctx.save();
  ctx.globalAlpha = sh.fade;
  ctx.translate(ox + sh.x * cell, oy + sh.y * cell); ctx.rotate(sh.ang); ctx.scale(u, u);
  ctx.fillStyle = '#4c5638'; ctx.strokeStyle = '#1a1410'; ctx.lineWidth = 1.6; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(-9, 0); ctx.lineTo(-20, -6.5); ctx.lineTo(-17, 0); ctx.lineTo(-20, 6.5); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(17, 0); ctx.quadraticCurveTo(9, -8, -1, -6); ctx.lineTo(-11, -2); ctx.lineTo(-11, 2); ctx.lineTo(-1, 6); ctx.quadraticCurveTo(9, 8, 17, 0); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#d9a83a'; ctx.fillRect(2, -6.6, 3, 13.2);
  ctx.restore();
}

// Ефекти на землі, під загонами: приціл на цілі, вирва після вибуху й хвиля, що накриває сусідні клітинки.
export function drawGround(ctx, f, t, { cell, ox, oy }) {
  if (!['target', 'crater', 'wave'].includes(f.kind)) return;
  const cx = ox + (f.x + 0.5) * cell, cy = oy + (f.y + 0.8) * cell;
  ctx.save();
  if (f.kind === 'target') {
    ctx.globalAlpha = Math.min(1, t * 6) * (0.75 + 0.25 * Math.sin(t * 40));
    ctx.strokeStyle = '#ff5a3c'; ctx.lineWidth = Math.max(1.5, cell * 0.03);
    const r = cell * (0.62 - 0.14 * Math.min(1, t * 3));
    ctx.beginPath(); ctx.ellipse(cx, cy, r, r * 0.4, 0, 0, 7); ctx.stroke();
    for (const [x, y] of [[1, 0], [-1, 0], [0, 0.4], [0, -0.4]]) { ctx.beginPath(); ctx.moveTo(cx + x * r * 0.72, cy + y * r * 0.72); ctx.lineTo(cx + x * r * 1.2, cy + y * r * 1.2); ctx.stroke(); }
  } else if (f.kind === 'wave') {
    const q = easeOut(t), y = cy - cell * 0.3, r = cell * (0.3 + 1.25 * q);
    const g = ctx.createRadialGradient(cx, y, r * 0.35, cx, y, r);
    g.addColorStop(0, 'rgba(255,170,70,0)'); g.addColorStop(0.75, `rgba(255,150,50,${0.5 * (1 - t)})`); g.addColorStop(1, 'rgba(255,220,150,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, y, r, 0, 7); ctx.fill();
    ctx.globalAlpha = 0.9 * (1 - t); ctx.strokeStyle = '#ffe0a0'; ctx.lineWidth = cell * 0.05 * (1 - t);
    ctx.beginPath(); ctx.arc(cx, y, r * 0.86, 0, 7); ctx.stroke();
  } else {
    ctx.globalAlpha = t < 0.6 ? 0.75 : 0.75 * (1 - (t - 0.6) / 0.4);
    ctx.translate(cx, cy); ctx.scale(1, 0.4);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, cell * 0.5);
    g.addColorStop(0, '#120d0a'); g.addColorStop(0.55, 'rgba(40,28,18,0.85)'); g.addColorStop(1, 'rgba(60,42,24,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, cell * 0.5, 0, 7); ctx.fill();
  }
  ctx.restore();
}

const blob = (ctx, x, y, r, color, a) => {
  if (r <= 0 || a <= 0) return;
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${color},${a})`); g.addColorStop(0.6, `rgba(${color},${a * 0.6})`); g.addColorStop(1, `rgba(${color},0)`);
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
};

// Ефекти поверх загонів. true — цей ефект звідси (решту малює view.js).
export function drawGunnerFx(ctx, f, t, { cell, ox, oy }) {
  if (['target', 'crater', 'wave'].includes(f.kind)) return true;
  if (!['muzzle', 'puff', 'blast', 'bonk'].includes(f.kind)) return false;
  const point = f.kind === 'muzzle' || f.kind === 'puff'; // ці задано точкою, інші — клітинкою
  const cx = ox + (f.x + (point ? 0 : 0.5)) * cell, cy = oy + (f.y + (point ? 0 : 0.6)) * cell;
  ctx.save();
  if (f.kind === 'puff') blob(ctx, cx, cy, cell * (0.05 + 0.08 * t), '225,222,212', 0.55 * (1 - t));
  else if (f.kind === 'muzzle') {
    for (let i = 0; i < 6; i++) { // дим
      const a = i * 1.05, q = easeOut(t);
      blob(ctx, cx + (f.side * 0.16 * q + Math.cos(a) * 0.14 * q) * cell, cy + (-0.3 * q + Math.sin(a) * 0.1 * q) * cell, cell * (0.08 + 0.16 * q), '205,200,190', 0.6 * (1 - t));
    }
    if (t < 0.3) { // вогонь із дула
      const p = 1 - t / 0.3;
      ctx.translate(cx, cy); ctx.rotate(f.side * TUBE); ctx.globalAlpha = p;
      for (const [w, h, c] of [[0.13, 0.42, '#ff8a2a'], [0.08, 0.3, '#ffe27a'], [0.04, 0.18, '#ffffff']]) {
        ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(-w * cell, 0); ctx.quadraticCurveTo(-w * cell, -h * 0.5 * cell, 0, -h * cell); ctx.quadraticCurveTo(w * cell, -h * 0.5 * cell, w * cell, 0); ctx.fill();
      }
    }
  } else if (f.kind === 'blast') {
    const q = easeOut(t);
    for (let i = 0; i < 9; i++) { // темний дим здіймається
      const a = i * 0.7, r = 0.34 * q;
      blob(ctx, cx + Math.cos(a) * r * cell, cy + (Math.sin(a) * r * 0.6 - 0.45 * t) * cell, cell * (0.18 + 0.26 * q), i % 2 ? '58,52,48' : '96,88,80', 0.9 * (1 - t * t));
    }
    if (t < 0.55) { // вогняна куля
      const p = t / 0.55;
      blob(ctx, cx, cy - 0.1 * cell, cell * (0.25 + 0.6 * easeOut(p)), '255,120,30', 0.95 * (1 - p));
      blob(ctx, cx, cy - 0.1 * cell, cell * (0.18 + 0.36 * easeOut(p)), '255,235,150', 1 - p);
    }
    if (t < 0.12) blob(ctx, cx, cy, cell * 1.3, '255,255,240', 0.8 * (1 - t / 0.12));
    ctx.fillStyle = '#4a3420'; // грудки землі
    for (let i = 0; i < 14; i++) {
      const a = -Math.PI * (0.08 + 0.84 * ((i * 0.618) % 1)), v = 0.7 + ((i * 0.37) % 1) * 0.7;
      const x = cx + Math.cos(a) * v * t * cell, y = cy + (Math.sin(a) * v * 1.3 * t + 1.7 * t * t) * cell, s = cell * (0.025 + 0.02 * (i % 3));
      ctx.globalAlpha = 1 - t; ctx.fillRect(x - s / 2, y - s / 2, s, s);
    }
    ctx.globalAlpha = 1 - t; ctx.strokeStyle = 'rgba(255,230,180,0.8)'; ctx.lineWidth = cell * 0.04 * (1 - t); // ударна хвиля
    ctx.beginPath(); ctx.ellipse(cx, cy + 0.2 * cell, cell * 0.85 * q, cell * 0.32 * q, 0, 0, 7); ctx.stroke();
  } else { // удар гранатометом: іскри зіркою
    ctx.translate(cx, cy - 0.15 * cell);
    ctx.globalAlpha = 1 - t;
    const r = cell * (0.16 + 0.26 * easeOut(t));
    ctx.fillStyle = '#ffe27a'; ctx.strokeStyle = '#d2571e'; ctx.lineWidth = cell * 0.025; ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, d = i % 2 ? r * 0.45 : r; ctx.lineTo(Math.cos(a) * d, Math.sin(a) * d); }
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
  return true;
}
