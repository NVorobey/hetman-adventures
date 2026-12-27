// Переможна хода на екрані перемоги: герой веде повз узятий Темний замок усі свої загони.
// Малюнки військ — по одному кадру, тож кроки робимо самі: ноги сходяться й розходяться, тіло підскакує.
import { drawObject, whenObjectsReady } from './art/objects.js';
import { drawSprite, whenTroopsReady } from './sprites.js';
import { TROOP_BY_ID } from './troops.js';

const W = 560, H = 260, GROUND = H * 0.78, DENSITY = 2; // сцена в умовних одиницях, полотно вдвічі щільніше
const SPEED = 46;          // одиниць за секунду
const STEP = 0.46;         // секунд на один крок
const HERO = 128, TROOP = 92, ROW = 74; // розміри героя й воїна, відстань між загонами
const FIRST = HERO * 0.5 + 62;          // від героя до першого загону
const HIP = 0.66;          // вище цієї частки малюнка — тіло, нижче — ноги
const STRIPS = 14;         // на скільки смужок ділимо ноги
const FOUR_LEGS = new Set(['centaurs', 'griffins', 'dragons', 'horsearchers', 'hero']);
const CONFETTI = ['#ffd94a', '#4a86e0', '#f2f2f2', '#e8604c'];

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.round(w * DENSITY); c.height = Math.round(h * DENSITY);
  const g = c.getContext('2d');
  g.scale(DENSITY, DENSITY);
  return [c, g];
}

// Нерухоме тло: світанок, сонце з променями, узятий Темний замок, трава.
function paintBackdrop() {
  const [c, g] = makeCanvas(W, H);
  const sky = g.createLinearGradient(0, 0, 0, GROUND);
  sky.addColorStop(0, '#3a2a5e'); sky.addColorStop(0.55, '#c8605a'); sky.addColorStop(1, '#ffd27a');
  g.fillStyle = sky; g.fillRect(0, 0, W, H);
  const sx = W * 0.72, sy = GROUND - 26;
  g.fillStyle = 'rgba(255,240,180,0.18)';
  for (let i = 0; i < 9; i++) {
    const a = Math.PI + (i + 0.5) * Math.PI / 9;
    g.beginPath(); g.moveTo(sx, sy);
    g.lineTo(sx + Math.cos(a - 0.07) * W, sy + Math.sin(a - 0.07) * W);
    g.lineTo(sx + Math.cos(a + 0.07) * W, sy + Math.sin(a + 0.07) * W); g.fill();
  }
  g.fillStyle = '#fff0b8'; g.beginPath(); g.arc(sx, sy, 54, 0, Math.PI * 2); g.fill();
  drawObject(g, 'flagOwn', sx - 28, GROUND - 115, 48); // прапор переможця
  drawObject(g, 'castleDark', sx - 135, GROUND - 78, 90);
  const grass = g.createLinearGradient(0, GROUND, 0, H);
  grass.addColorStop(0, '#7da044'); grass.addColorStop(1, '#3f6428');
  g.fillStyle = grass; g.fillRect(0, GROUND, W, H - GROUND);
  return c;
}

// Готовий малюнок учасника ходи з полями довкола (прапор і шапка героя виступають за клітинку).
function paintMarcher(id, size) {
  const pad = size * 0.2;
  const [c, g] = makeCanvas(size + pad * 2, size + pad * 2);
  if (id === 'hero') drawObject(g, 'hero', pad, pad, size); else drawSprite(g, id, pad, pad, size);
  return { c, pad };
}

// Один учасник: x — середина, foot — низ клітинки, phase — у кроках.
function drawMarcher(g, { c, pad }, id, size, x, foot, phase) {
  const full = size + pad * 2;
  if (x + full / 2 < 0 || x - full / 2 > W) return;
  if (TROOP_BY_ID[id]?.fly) { // літуни не крокують, а погойдуються в повітрі
    g.drawImage(c, x - full / 2, foot - size - pad - 5 + Math.sin(phase * Math.PI * 0.6) * 4, full, full);
    return;
  }
  const pass = 0.5 - 0.5 * Math.cos(phase * Math.PI * 2); // 0 — ноги розставлені, 1 — зійшлися
  const squeeze = pass * (FOUR_LEGS.has(id) ? 0.2 : 0.36);
  const hop = pass * size * 0.03;
  const top = foot - size - pad;
  g.save();
  g.translate(x, foot);
  g.rotate(Math.sin(phase * Math.PI) * 0.022); // легке похитування
  g.translate(-x, -foot);
  const hip = pad + size * HIP, k = DENSITY;
  g.drawImage(c, 0, 0, c.width, hip * k, x - full / 2, top - hop, full, hip);
  const h = (full - hip) / STRIPS;
  for (let i = 0; i < STRIPS; i++) {
    const w = full * (1 - squeeze * Math.min(1, (i + 0.5) * h / (size * (1 - HIP))));
    // смужки трохи перекриваються, щоб між ними не було щілин
    g.drawImage(c, 0, (hip + i * h) * k, c.width, h * k, x - w / 2, top - hop + hip + i * h - 0.25, w, h + 0.5);
  }
  g.restore();
}

function drawConfetti(g, t) {
  for (let i = 0; i < 44; i++) {
    const a = (i * 0.618034) % 1, b = (i * 0.414214) % 1;
    const y = ((b * H + t * (20 + a * 22)) % (H + 20)) - 10;
    const x = a * W + Math.sin(t * (0.8 + b) + i) * 12;
    g.save();
    g.translate(x, y); g.rotate(t * (1 + a * 2) + i);
    g.scale(1, Math.cos(t * (3 + b * 2) + i)); // папірець перевертається
    g.fillStyle = CONFETTI[i % CONFETTI.length];
    g.fillRect(-2.6, -1.7, 5.2, 3.4);
    g.restore();
  }
}

// Сцена ходи. army — [{ troop, count }]. Повертає draw(t), t — секунди від початку.
// Хода йде по колу: коли пройшов останній загін, знову з'являється герой.
export function createMarch(canvas, army) {
  canvas.width = W * DENSITY; canvas.height = H * DENSITY;
  const g = canvas.getContext('2d');
  const cache = new Map();
  let backdrop = null;
  const marcher = (id, size) => {
    const key = `${id}:${size}`;
    if (!cache.has(key)) cache.set(key, paintMarcher(id, size));
    return cache.get(key);
  };
  const length = FIRST + Math.max(0, army.length - 1) * ROW;
  const loop = Math.max(W + HERO * 1.4, length + HERO * 1.2);
  return function draw(t) {
    backdrop ??= paintBackdrop();
    g.setTransform(DENSITY, 0, 0, DENSITY, 0, 0);
    g.drawImage(backdrop, 0, 0, W, H);
    const lead = W * 0.3 + t * SPEED, beat = t / STEP;
    // Кожен учасник повторюється через loop; fn викликається для кожного повторення, що може бути видиме.
    const each = (x, fn) => {
      const passed = Math.max(0, Math.ceil((x - W - HERO) / loop));
      for (let p = x - passed * loop; p > -HERO; p -= loop) fn(p);
    };
    // Спершу дальній ряд (дрібніший), потім ближній, щоб загони не перекривалися навпаки.
    for (const far of [true, false]) {
      army.forEach((u, i) => {
        if (far && u.count < 2) return;
        const size = far ? TROOP * 0.88 : TROOP;
        each(lead - FIRST - i * ROW + (far ? 24 : 0), (x) => drawMarcher(g, marcher(u.troop, size), u.troop, size, x, GROUND + (far ? 14 : 28), beat + (far ? 0.12 : 0)));
      });
    }
    each(lead, (x) => drawMarcher(g, marcher('hero', HERO), 'hero', HERO, x, GROUND + 34, beat));
    drawConfetti(g, t);
  };
}

// Полотно з ходою для вікна. Анімація зупиняється сама, щойно вікно закрито;
// якщо в системі вимкнено анімації — нерухома картина.
export function buildMarch(army) {
  const canvas = document.createElement('canvas');
  const draw = createMarch(canvas, army);
  const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  whenObjectsReady(() => whenTroopsReady(() => {
    draw(still ? 4 : 0); // на 4-й секунді видно і героя, і перші загони
    if (still) return;
    let start = null;
    const tick = (now) => {
      if (!canvas.getClientRects().length) return; // вікно сховане або вміст замінено
      start ??= now;
      draw((now - start) / 1000);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }));
  return canvas;
}
