// Кімнати за порталом (пасхалка, portal.js): приймальня з черговим і кабінет Рудого Артилериста, у кожній — поле для відповіді.
// Функції build… повертають { root, input } — вузол для ui.open({ content }) і саме поле.
import { parseNumber, parseName } from './portal.js';
import { drawObject, whenObjectsReady } from './art/objects.js';
import { drawSprite, whenTroopsReady } from './sprites.js';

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

  // Черговий: кашкет, кітель, вуса
  g.fillStyle = vert(100, 160, '#5d7046', '#43532f');
  g.beginPath(); g.moveTo(281, 162); g.quadraticCurveTo(282, 119, 312, 116); g.lineTo(332, 116); g.quadraticCurveTo(362, 119, 363, 162); g.fill();
  box(286, 122, 15, 5, '#d9b35a', 2); box(343, 122, 15, 5, '#d9b35a', 2);
  g.fillStyle = '#efe7d0'; g.beginPath(); g.moveTo(313, 115); g.lineTo(331, 115); g.lineTo(322, 130); g.fill();
  box(316, 104, 12, 13, '#d59f77', 3);
  oval(303, 93, 3.5, 5, '#d59f77'); oval(341, 93, 3.5, 5, '#d59f77');
  oval(322, 92, 18.5, 20, '#e6b48c');
  oval(315, 92, 2, 2.4, '#2b2118'); oval(329, 92, 2, 2.4, '#2b2118');
  g.strokeStyle = '#4a3018'; g.lineWidth = 2; g.beginPath(); g.moveTo(311, 86.5); g.lineTo(318, 87.5); g.moveTo(326, 87.5); g.lineTo(333, 86.5); g.stroke();
  g.fillStyle = '#4a3018'; g.beginPath(); g.moveTo(322, 100); g.quadraticCurveTo(312, 98, 306, 106); g.quadraticCurveTo(316, 107, 322, 103); g.quadraticCurveTo(328, 107, 338, 106); g.quadraticCurveTo(332, 98, 322, 100); g.fill();
  g.fillStyle = '#4b5c36'; g.beginPath(); g.moveTo(297, 78); g.quadraticCurveTo(296, 62, 322, 61); g.quadraticCurveTo(348, 62, 347, 78); g.fill();
  box(302, 76, 40, 6, '#2f3a22', 2); oval(322, 83, 19, 3.6, '#1f2616'); oval(322, 71, 4, 4, '#e9c65d');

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

// Кабінет: мапа, полиця, ящик із мінами й сам Рудий Артилерист.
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
  // Ящик із мінами
  for (let i = 0; i < 4; i++) { const x = 404 + i * 19; g.fillStyle = '#4c5638'; g.beginPath(); g.moveTo(x, 142); g.quadraticCurveTo(x + 8, 152, x + 5, 166); g.lineTo(x - 5, 166); g.quadraticCurveTo(x - 8, 152, x, 142); g.fill(); box(x - 5.6, 157, 11.2, 3, '#d9a83a'); }
  box(388, 164, 92, 42, vert(164, 206, '#6f7a48', '#4f5a32'), 2); box(388, 178, 92, 3, 'rgba(20,25,5,0.4)'); label('МІНИ', 434, 192, 12, '#e8e2c0');
  // Гетьман і господар кабінету
  drawObject(g, 'hero', 176, 126, 84);
  drawSprite(g, 'artillerist', 246, 42, 168, true);
}

const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
};

function room(draw, about) {
  const c = el('canvas', 'reception-room');
  c.width = W * 2; c.height = H * 2;
  c.setAttribute('role', 'img');
  c.setAttribute('aria-label', about);
  draw(c);
  // Атласи могли ще не завантажитись — тоді домалюємо людей пізніше.
  whenObjectsReady(() => draw(c)); whenTroopsReady(() => draw(c));
  return c;
}

// Кімната, репліка й поле. parse(текст) → відповідь або null (порожньо — це ще не відповідь); onAnswer(відповідь).
function riddle({ picture, speech, name, field, parse, onAnswer }) {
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
  root.append(picture, el('p', '', speech), form);
  return { root, input };
}

export const buildReceptionView = (onAnswer) => riddle({
  picture: room(drawReception, 'Приймальня: за столом сидить черговий, на дошці — «Бригада № ??»'),
  speech: 'Черговий підводить очі від паперів: «Добридень! Далі пускаю лише своїх. Який номер нашої бригади?»',
  name: 'Номер бригади', field: { inputMode: 'numeric', maxLength: 6 }, parse: parseNumber, onAnswer,
});

export const buildOfficeView = (onAnswer) => riddle({
  picture: room(drawOffice, 'Кабінет: біля міномета стоїть рудобородий артилерист'),
  speech: '«Свої!» — і вас ведуть на прийом до самого Рудого Артилериста, капітана мінометної батареї. Той мружиться: «Бригаду знаєте. А мене як звати?»',
  name: 'Його ім\u2019я', field: { maxLength: 20, className: 'wide' }, parse: parseName, onAnswer,
});
