// Кімнати за порталом (пасхалка, portal.js): приймальня з черговою і кабінет Рудого Артилериста, у кожній — поле для відповіді.
// Функції build… повертають { root, input } — вузол для ui.open({ content }) і саме поле.
import { parseNumber, parseName } from './portal.js';
import { drawObject, whenObjectsReady } from './art/objects.js';
import { drawSprite, whenTroopsReady } from './sprites.js';
import { zoomablePicture } from './picture-zoom.js';

const W = 500, H = 230; // поле малюнка в одиницях; на canvas — удвічі більше

// Портал: темно-фіолетовий овал зі спіралями. open — наскільки розкрився (0…1). Ним же карта малює портал біля героя.
export function drawPortal(ctx, cx, cy, rx, ry, time, open = 1) {
  if (open <= 0) return;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(rx * open, ry * (0.35 + 0.65 * open));
  const halo = ctx.createRadialGradient(0, 0, 0.6, 0, 0, 1.4);
  halo.addColorStop(0, 'rgba(170,110,255,0.75)'); halo.addColorStop(1, 'rgba(120,60,230,0)');
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(0, 0, 1.4, 0, Math.PI * 2); ctx.fill();
  const core = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  core.addColorStop(0, '#f3e6ff'); core.addColorStop(0.35, '#a46cf0'); core.addColorStop(0.8, '#3a1a78'); core.addColorStop(1, '#1d0d45');
  ctx.fillStyle = core;
  ctx.beginPath(); ctx.arc(0, 0, 1, 0, Math.PI * 2); ctx.fill();
  ctx.lineCap = 'round';
  for (let arm = 0; arm < 4; arm++) {
    ctx.beginPath();
    for (let k = 0; k <= 24; k++) {
      const r = 0.12 + k / 24 * 0.8, a = arm * Math.PI / 2 + k * 0.13 - time * 2.2;
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.strokeStyle = arm % 2 ? 'rgba(130,225,255,0.7)' : 'rgba(255,235,255,0.6)';
    ctx.lineWidth = 0.07;
    ctx.stroke();
  }
  ctx.strokeStyle = '#d9b8ff'; ctx.lineWidth = 0.07;
  ctx.beginPath(); ctx.arc(0, 0, 0.98, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}

// Пензлі кімнати: прямокутник, овал, вертикальний градієнт, напис.
function tools(c) {
  const g = c.getContext('2d');
  g.setTransform(c.width / W, 0, 0, c.height / H, 0, 0);
  const box = (x, y, w, h, fill, r = 0) => { g.fillStyle = fill; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
  const oval = (x, y, rx, ry, fill) => { g.fillStyle = fill; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); g.fill(); };
  const vert = (y0, y1, a, b) => { const q = g.createLinearGradient(0, y0, 0, y1); q.addColorStop(0, a); q.addColorStop(1, b); return q; };
  const label = (text, x, y, size, color) => { g.fillStyle = color; g.font = `700 ${size}px system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, x, y); };
  return { g, box, oval, vert, label };
}

// Стіна, дерев'яні панелі, підлога
function walls({ g, box, vert }, top, bottom) {
  box(0, 0, W, 170, vert(0, 120, top, bottom));
  box(0, 112, W, 60, vert(112, 172, '#8a5a34', '#68401f'));
  for (let x = 0; x < W; x += 42) box(x + 4, 119, 34, 46, 'rgba(40,20,5,0.18)', 2);
  box(0, 109, W, 5, '#a87347');
  box(0, 170, W, 60, vert(170, 230, '#7a5636', '#54381f'));
  g.strokeStyle = 'rgba(30,15,5,0.35)'; g.lineWidth = 1.2;
  for (let i = -6; i <= 6; i++) { g.beginPath(); g.moveTo(250 + i * 46, 170); g.lineTo(250 + i * 78, 230); g.stroke(); }
}

// Чергова за столом: берет із кокардою, русява коса через плече, кітель з погонами й шевроном.
function drawDutyOfficer({ g, box, oval, vert }) {
  const shape = (fill, d) => { g.fillStyle = fill; g.fill(new Path2D(d)); };
  const line = (color, width, d) => { g.strokeStyle = color; g.lineWidth = width; g.stroke(new Path2D(d)); };
  g.save();
  g.lineCap = 'round'; g.lineJoin = 'round';
  const hair = vert(66, 118, '#9a5f2c', '#6f3f1a');
  // Волосся за головою й шия
  shape(hair, 'M302 88 C300 70 344 70 342 88 C344 102 341 112 335 116 L309 116 C303 112 300 102 302 88 Z');
  shape('#d9a07c', 'M317 104 L327 104 L327.5 117 L322 123 L316.5 117 Z');
  // Кітель: плечі, талія, рукави
  shape(vert(114, 160, '#657a4b', '#43532f'), 'M315 114 C306 118 293 118 289 127 C285 137 284 150 283 162 L361 162 C360 150 359 137 355 127 C351 118 338 118 329 114 L322 124 Z');
  line('rgba(30,40,18,0.5)', 1.3, 'M297 134 C299 144 298 152 297 160 M347 134 C345 144 346 152 347 160');
  // Сорочка, краватка, вилоги
  shape('#f1ead6', 'M315.5 114 L322 122 L328.5 114 L331 119 L322 138 L313 119 Z');
  shape('#2f3a22', 'M320 121 L324 121 L325 134 L322 139 L319 134 Z');
  shape('#74895a', 'M314.5 113.5 L308 121 L313 125 L310 128 L322 144 L319.5 132 Z');
  shape('#74895a', 'M329.5 113.5 L336 121 L331 125 L334 128 L322 144 L324.5 132 Z');
  // Погони, шеврон, ґудзики
  for (const s of [-1, 1]) { g.save(); g.translate(322 + s * 24.5, 121.5); g.rotate(s * 0.22); box(-7, -2.3, 14, 4.6, '#d9b35a', 1.6); box(-3.4, -0.8, 1.8, 1.8, '#5a4316', 0.9); box(1.6, -0.8, 1.8, 1.8, '#5a4316', 0.9); g.restore(); }
  box(349.5, 134, 7, 4, '#3f7fd0', 1); box(349.5, 137.5, 7, 4, '#f2c230', 1);
  oval(322, 147.5, 1.3, 1.3, '#e9c65d');
  // Обличчя
  shape('#efc09c', 'M306 88 C306 74 338 74 338 88 C338.5 99 331 111.5 322 111.5 C313 111.5 305.5 99 306 88 Z');
  oval(311.5, 99.5, 3.4, 2.1, 'rgba(226,110,95,0.33)'); oval(332.5, 99.5, 3.4, 2.1, 'rgba(226,110,95,0.33)');
  for (const s of [-1, 1]) {
    const x = 322 + s * 7;
    oval(x, 93.2, 3.2, 2.7, '#fffaf2'); oval(x, 93.3, 2.1, 2.5, '#3f7a55'); oval(x, 93.4, 1.1, 1.4, '#1d1712'); oval(x + 0.7, 92.4, 0.6, 0.6, '#ffffff');
    line('#2b1a10', 1.3, `M${x - s * 3.3} 92.4 Q${x} 89 ${x + s * 3.6} 91.8 L${x + s * 5} 90.4`);
    line('#7a4a22', 1.2, `M${x - s * 3.4} 87.2 Q${x + s * 0.6} 85 ${x + s * 4.4} 87`);
  }
  line('#d2916d', 1, 'M322 95.5 Q323.4 98.6 321.2 99');
  shape('#c9444a', 'M316.8 102.2 Q320 101.6 322 102.6 Q324 101.6 327.2 102.2 Q322 108.4 316.8 102.2 Z');
  line('#8f2a32', 0.7, 'M316.6 102 Q322 105.4 327.4 102');
  // Пасма обабіч обличчя, сережки
  shape(hair, 'M325 76 C314 77 309 84 307.6 97 C303 93 302 82 306 76 Z');
  shape(hair, 'M325 76 C332 78 336 85 336.6 97 C341 93 342 82 338 76 Z');
  oval(306.6, 100, 1.1, 1.1, '#f2d98a'); oval(337.4, 100, 1.1, 1.1, '#f2d98a');
  // Коса через плече
  for (let i = 0; i < 6; i++) { const x = 339 - i * 0.7 + (i % 2 ? 1.2 : -1.2), y = 107 + i * 6; oval(x, y, 4.8 - i * 0.3, 4.4, i % 2 ? '#8a5226' : '#9a5f2c'); line('rgba(70,35,10,0.55)', 0.8, `M${x - 3} ${y - 1.5} Q${x} ${y + 1} ${x + 3} ${y - 2}`); }
  box(333, 139.4, 6, 2.8, '#c9444a', 1.2); shape('#8a5226', 'M333.6 142 L338.4 142 L336 149 Z');
  // Берет із кокардою, набакир
  shape(vert(60, 82, '#5f7444', '#3f4e2b'), 'M303 80 C299 66 312 60 326 61 C343 62 351 70 347 76 C345 79 341 78 340 79 C330 74 314 75 303 80 Z');
  line('#2b3520', 2.6, 'M303.6 80 C314 75 330 74 340.4 79.2');
  oval(314, 71.8, 3.6, 3.6, '#e9c65d'); oval(314, 71.8, 2, 2, '#3f7fd0');
  g.restore();
}

function drawReception(c) {
  const t = tools(c), { g, box, oval, vert, label } = t;
  walls(t, '#cdbf98', '#b3a47c');
  // Килимова доріжка від порталу до столу
  g.fillStyle = '#8c2f2b'; g.beginPath(); g.moveTo(60, 188); g.lineTo(330, 188); g.lineTo(318, 222); g.lineTo(34, 222); g.fill();
  g.strokeStyle = '#d9b35a'; g.lineWidth = 2; g.stroke();

  // Двері з табличкою
  box(414, 34, 70, 138, '#4b2c14', 3);
  box(419, 39, 60, 133, vert(39, 172, '#9a6337', '#75461f'), 2);
  box(427, 62, 44, 42, 'rgba(40,20,5,0.25)', 2); box(427, 114, 44, 48, 'rgba(40,20,5,0.25)', 2);
  oval(425, 109, 3.4, 3.4, '#e9c65d');
  box(400, 12, 96, 18, '#20304f', 3);
  label('ПРИЙМАЛЬНЯ', 448, 21.5, 11.5, '#f2d98a');

  // Вікно
  box(158, 22, 76, 74, '#6d4322', 3);
  box(163, 27, 66, 64, vert(27, 91, '#8fc4ea', '#e6f0d6'));
  g.fillStyle = '#6fa04e'; g.beginPath(); g.moveTo(163, 91); g.quadraticCurveTo(185, 68, 205, 80); g.quadraticCurveTo(220, 72, 229, 78); g.lineTo(229, 91); g.fill();
  box(194, 27, 4, 64, '#6d4322'); box(163, 55, 66, 4, '#6d4322'); box(152, 95, 88, 6, '#8a5a34', 2);

  // Дошка: номер бригади — загадка
  box(262, 6, 84, 50, '#5b371b', 3); box(267, 11, 74, 40, '#2d4a3a', 2);
  label('БРИГАДА', 304, 21, 11, '#dfe8d8'); label('№ ? ?', 304, 38, 18, '#f2c230');

  // Годинник
  oval(376, 44, 17, 17, '#5b371b'); oval(376, 44, 14, 14, '#f6efd9');
  g.strokeStyle = '#2b2118'; g.lineCap = 'round'; g.lineWidth = 2.4;
  g.beginPath(); g.moveTo(376, 44); g.lineTo(369, 39); g.stroke();
  g.lineWidth = 1.6; g.beginPath(); g.moveTo(376, 44); g.lineTo(376, 33); g.stroke();

  drawDutyOfficer(t);

  // Стіл: лампа, телефон, папери, дзвінок
  box(252, 152, 142, 9, '#a87040', 3);
  box(259, 160, 128, 48, vert(160, 208, '#80502a', '#5d3718'), 2);
  box(268, 168, 50, 32, 'rgba(30,14,4,0.25)', 2); box(328, 168, 50, 32, 'rgba(30,14,4,0.25)', 2);
  oval(293, 184, 3, 3, '#e9c65d'); oval(353, 184, 3, 3, '#e9c65d');
  box(372, 124, 4, 28, '#c79a3a'); box(363, 149, 22, 4, '#c79a3a', 2);
  const light = g.createRadialGradient(374, 126, 4, 374, 126, 44); light.addColorStop(0, 'rgba(255,240,170,0.6)'); light.addColorStop(1, 'rgba(255,240,170,0)');
  g.fillStyle = light; g.beginPath(); g.arc(374, 126, 44, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#2f7a4d'; g.beginPath(); g.moveTo(366, 112); g.lineTo(382, 112); g.lineTo(391, 127); g.lineTo(357, 127); g.fill();
  box(300, 147, 38, 5, '#f4eedd', 1); box(304, 144, 34, 4, '#e3dac0', 1);
  box(262, 142, 26, 10, '#23252b', 3); box(259, 136, 32, 6, '#34373f', 3);

  // Вазон
  for (const [x, y, a] of [[-15, -30, -0.7], [-6, -42, -0.25], [6, -42, 0.25], [15, -30, 0.7]]) {
    g.save(); g.translate(134 + x * 0.7, 150 + y * 0.6); g.rotate(a); oval(0, 0, 6, 20, a < 0 ? '#3f7a35' : '#56933f'); g.restore();
  }
  g.fillStyle = '#b0603a'; g.beginPath(); g.moveTo(118, 152); g.lineTo(150, 152); g.lineTo(145, 182); g.lineTo(123, 182); g.fill();
  box(115, 148, 38, 7, '#c8734a', 2);

  // Портал і герой, що з нього вийшов
  drawPortal(g, 58, 118, 40, 72, 0.6);
  drawObject(g, 'hero', 38, 110, 104);
}

const path = (g) => ({
  shape: (fill, d) => { g.fillStyle = fill; g.fill(new Path2D(d)); },
  line: (color, width, d) => { g.strokeStyle = color; g.lineWidth = width; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke(new Path2D(d)); },
});

// Коричневий кіт сидить на килимі; (x, y) — середина знизу.
function drawSittingCat({ g, oval }, x, y) {
  const { shape, line } = path(g), fur = '#8a5a3a', dark = '#57341d', edge = '#331c0e';
  g.save(); g.translate(x, y);
  oval(1, 0, 19, 3.6, 'rgba(30,10,5,0.35)');
  line(edge, 8.4, 'M10 -4 C24 -2 25 -14 19 -22'); line(fur, 6.4, 'M10 -4 C24 -2 25 -14 19 -22'); line('#fff1dc', 5.4, 'M20.4 -19.4 L19 -22');
  const body = 'M-7 -30 C-15 -18 -16 -2 -10 0 L11 0 C17 -3 15 -19 7 -30 Z';
  shape(fur, body); line(edge, 1.2, body);
  line(dark, 1.8, 'M13 -14 L8.6 -13 M13.4 -9 L9 -8.6 M-13 -14 L-9.6 -13');
  shape('#fff1dc', 'M-5 -28 C-8 -18 -5 -11 0 -11 C5 -11 8 -18 5 -28 Z');
  line(edge, 0.9, 'M0 -10 L0 -1'); oval(-4.2, -1.4, 4.6, 2.6, '#fff1dc'); oval(4.2, -1.4, 4.6, 2.6, '#fff1dc');
  line(edge, 0.7, 'M-5.4 -0.6 L-5.4 -2 M-3 -0.6 L-3 -2 M3 -0.6 L3 -2 M5.4 -0.6 L5.4 -2');
  const head = 'M-11.5 -37 L-11 -52 L-4.6 -47.4 Q0 -48.6 4.6 -47.4 L11 -52 L11.5 -37 C11.5 -30 6 -26.5 0 -26.5 C-6 -26.5 -11.5 -30 -11.5 -37 Z';
  shape(fur, head); line(edge, 1.2, head);
  shape('#f3b0a0', 'M-9.4 -48.6 L-9.2 -43.6 L-6.2 -46.2 Z M9.4 -48.6 L9.2 -43.6 L6.2 -46.2 Z');
  line(dark, 1.5, 'M0 -47 L0 -43.4 M-3 -46.4 L-2.6 -43.8 M3 -46.4 L2.6 -43.8 M-10.6 -36 L-8 -35.8 M10.6 -36 L8 -35.8');
  oval(-4.6, -38.4, 2.7, 3, '#d8e86a'); oval(4.6, -38.4, 2.7, 3, '#d8e86a'); oval(-4.6, -38.2, 1.1, 2.5, '#1d1712'); oval(4.6, -38.2, 1.1, 2.5, '#1d1712');
  oval(-2.3, -31.8, 3, 2.3, '#fff1dc'); oval(2.3, -31.8, 3, 2.3, '#fff1dc');
  shape('#c9545a', 'M-1.6 -34.4 L1.6 -34.4 L0 -32.6 Z'); line(edge, 0.8, 'M0 -32.6 L0 -31.6 M-2.4 -30.8 Q-1 -30 0 -31.6 Q1 -30 2.4 -30.8');
  line('rgba(255,255,255,0.8)', 0.5, 'M-5 -32.4 L-14 -34 M-5 -31.4 L-13.6 -30.6 M5 -32.4 L14 -34 M5 -31.4 L13.6 -30.6');
  g.restore();
}

// Сірий смугастий кіт спить на паперах; (x, y) — середина знизу.
function drawSleepingCat({ g, oval }, x, y) {
  const { shape, line } = path(g), fur = '#8d939b', dark = '#5c626b', edge = '#33373d';
  g.save(); g.translate(x, y);
  const body = 'M-15 0 C-20 -13 -4 -21 10 -19 C25 -17 30 -7 26 0 Z';
  shape(fur, body); line(edge, 1.2, body);
  line(dark, 2, 'M4 -18.4 C5 -15 5 -13 4 -11 M10.5 -18.4 C12 -15 12 -13 11 -11 M17 -16.8 C19 -14 19 -12 18 -10');
  line(edge, 7, 'M24 -3 C14 -1.6 6 -2 -1 -2.6'); line(fur, 5, 'M24 -3 C14 -1.6 6 -2 -1 -2.6'); line(dark, 5, 'M3 -2.4 L-1 -2.6');
  const head = 'M-25.6 -8 L-25.4 -19 L-19.6 -15.6 Q-15.6 -16.8 -11.8 -15.6 L-6 -19 L-5.8 -8 C-5.8 -2.4 -10 0 -15.7 0 C-21.4 0 -25.6 -2.4 -25.6 -8 Z';
  shape(fur, head); line(edge, 1.2, head);
  shape('#e2a7a7', 'M-23.8 -16.2 L-23.6 -12.6 L-21.2 -14.4 Z M-7.6 -16.2 L-7.8 -12.6 L-10.2 -14.4 Z');
  line(dark, 1.4, 'M-15.7 -15.4 L-15.7 -12.4 M-18.4 -15 L-18 -12.8 M-13 -15 L-13.4 -12.8');
  line(edge, 1.1, 'M-21.6 -8.2 Q-19.8 -6.4 -18 -8.2 M-13.4 -8.2 Q-11.6 -6.4 -9.8 -8.2');
  oval(-17.4, -3.8, 2.3, 1.8, '#e9ecef'); oval(-14, -3.8, 2.3, 1.8, '#e9ecef');
  shape('#c9747a', 'M-17 -6 L-14.4 -6 L-15.7 -4.4 Z');
  line('rgba(255,255,255,0.75)', 0.5, 'M-19.6 -4.4 L-27.6 -5.4 M-19.6 -3.4 L-27 -2.4 M-11.8 -4.4 L-4 -5.4 M-11.8 -3.4 L-4.4 -2.4');
  g.fillStyle = '#f6f1dc'; g.textAlign = 'center';
  for (const [dx, dy, size] of [[-1, -22, 8], [5, -28, 10], [12, -35, 12]]) { g.font = `700 ${size}px system-ui, sans-serif`; g.fillText('z', dx, dy); }
  g.restore();
}

// Кабінет: мапа, полиця, ящик із мінами, двоє котів і сам Рудий Артилерист.
function drawOffice(c) {
  const t = tools(c), { g, box, oval, vert, label } = t;
  walls(t, '#a9b39a', '#8c977c');
  // Мапа з позначками
  box(28, 18, 150, 84, '#5b371b', 3); box(33, 23, 140, 74, '#e6d8ac');
  g.fillStyle = '#a9c084'; g.beginPath(); g.moveTo(40, 40); g.quadraticCurveTo(80, 22, 120, 34); g.quadraticCurveTo(168, 40, 164, 66); g.quadraticCurveTo(140, 96, 92, 86); g.quadraticCurveTo(44, 90, 40, 40); g.fill();
  g.strokeStyle = '#4f86b8'; g.lineWidth = 3; g.beginPath(); g.moveTo(98, 30); g.quadraticCurveTo(90, 50, 112, 62); g.quadraticCurveTo(120, 74, 108, 87); g.stroke();
  g.strokeStyle = '#b8322a'; g.lineWidth = 2; g.setLineDash([5, 4]); g.beginPath(); g.moveTo(58, 72); g.quadraticCurveTo(80, 48, 142, 52); g.stroke(); g.setLineDash([]);
  for (const [x, y] of [[58, 72], [142, 52]]) { oval(x, y, 4, 4, '#b8322a'); oval(x - 1, y - 1, 1.4, 1.4, '#ffd8d0'); }
  // Вікно
  box(330, 20, 76, 74, '#6d4322', 3); box(335, 25, 66, 64, vert(25, 89, '#f0b56a', '#f6e2b0'));
  oval(382, 66, 10, 10, '#fff3c4'); box(366, 25, 4, 64, '#6d4322'); box(335, 53, 66, 4, '#6d4322'); box(324, 93, 88, 6, '#8a5a34', 2);
  // Табличка з іменем — затерта
  box(424, 34, 66, 32, '#20304f', 3); label('ІМ\u2019Я', 457, 43, 8.5, '#b9c4da'); label('Т _ _ _ _ _ _', 457, 56, 9.5, '#f2d98a');
  // Килим
  oval(250, 204, 168, 20, '#7c2c2a'); oval(250, 204, 154, 16, '#a03c34');
  // Стіл із паперами, кухоль
  box(24, 146, 150, 9, '#a87040', 3); box(32, 154, 134, 50, vert(154, 204, '#80502a', '#5d3718'), 2);
  box(41, 162, 54, 34, 'rgba(30,14,4,0.25)', 2); box(103, 162, 54, 34, 'rgba(30,14,4,0.25)', 2); oval(68, 179, 3, 3, '#e9c65d'); oval(130, 179, 3, 3, '#e9c65d');
  box(46, 141, 44, 5, '#f4eedd', 1); box(50, 138, 38, 4, '#e3dac0', 1);
  g.strokeStyle = '#d9dde2'; g.lineWidth = 3; g.beginPath(); g.arc(150, 138, 5, -1.4, 1.4); g.stroke(); box(134, 129, 16, 17, '#d9dde2', 2);
  drawSleepingCat(t, 70, 139);
  // Ящик із мінами
  for (let i = 0; i < 4; i++) { const x = 404 + i * 19; g.fillStyle = '#4c5638'; g.beginPath(); g.moveTo(x, 142); g.quadraticCurveTo(x + 8, 152, x + 5, 166); g.lineTo(x - 5, 166); g.quadraticCurveTo(x - 8, 152, x, 142); g.fill(); box(x - 5.6, 157, 11.2, 3, '#d9a83a'); }
  box(388, 164, 92, 42, vert(164, 206, '#6f7a48', '#4f5a32'), 2); box(388, 178, 92, 3, 'rgba(20,25,5,0.4)'); label('МІНИ', 434, 192, 12, '#e8e2c0');
  // Гетьман і господар кабінету
  drawObject(g, 'hero', 176, 126, 84);
  drawSprite(g, 'artillerist', 246, 42, 168, true);
  drawSittingCat(t, 374, 216);
}

const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
};

function room(draw, about, onClose) {
  const { root, redraw } = zoomablePicture({ draw, width: W, height: H, about, onClose });
  // Атласи могли ще не завантажитись — тоді домалюємо людей пізніше.
  whenObjectsReady(redraw); whenTroopsReady(redraw);
  return root;
}

// Кімната (picture — малюнок, about — що на ньому), репліка й поле. parse(текст) → відповідь або null (порожньо — це ще не відповідь); onAnswer(відповідь).
function riddle({ picture, about, speech, name, field, parse, onAnswer }) {
  const root = el('div', 'reception');
  const form = el('form', 'reception-form');
  const label = el('label', '', name);
  const input = el('input');
  Object.assign(input, { type: 'text', autocomplete: 'off', spellcheck: false, id: 'riddle-answer', ...field });
  label.htmlFor = input.id;
  form.append(label, input, el('button', 'btn', 'Відповісти'));
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const answer = parse(input.value);
    if (answer === null) { input.value = ''; input.focus(); return; }
    onAnswer(answer);
  });
  // Роздивився картинку — і можна далі писати відповідь; на телефоні поле саме не відкриваємо, щоб не вискакувала клавіатура.
  const back = () => { if (!window.matchMedia('(pointer: coarse)').matches) input.focus(); };
  root.append(room(picture, about, back), el('p', '', speech), form);
  return { root, input };
}

export const buildReceptionView = (onAnswer) => riddle({
  picture: drawReception, about: 'Приймальня: за столом сидить чергова у формі, на дошці — «Бригада № ??»',
  speech: 'Чергова підводить очі від паперів: «Добридень! Далі пускаю лише своїх. Який номер нашої бригади?»',
  name: 'Номер бригади', field: { inputMode: 'numeric', maxLength: 6 }, parse: parseNumber, onAnswer,
});

export const buildOfficeView = (onAnswer) => riddle({
  picture: drawOffice, about: 'Кабінет: біля міномета стоїть рудобородий артилерист, коричневий кіт сидить на килимі, сірий спить на столі',
  speech: '«Свої!» — і вас ведуть на прийом до самого Рудого Артилериста, капітана мінометної батареї. Той мружиться: «Бригаду знаєте. А мене як звати?»',
  name: 'Його ім\u2019я', field: { maxLength: 20, className: 'wide' }, parse: parseName, onAnswer,
});
