// Переможна хода на екрані перемоги: герой виїздить до Темного замку й зупиняється, а повз нього проходять усі загони.
// Кожен проходить один раз; найсильніші йдуть останніми й стають поруч із героєм — це фінальна картина.
// Малюнки військ — по одному кадру, тож кроки робимо самі: ноги сходяться й розходяться, тіло підскакує.
import { drawObject, whenObjectsReady } from './art/objects.js';
import { drawSprite, whenTroopsReady } from './sprites.js';
import { TROOP_BY_ID } from './troops.js';

const W = 560, H = 260, GROUND = H * 0.78; // сцена в умовних одиницях; щільність полотна — за розміром на екрані
const MAX_DENSITY = 3;     // більше пікселів на одиницю малюнки військ не дають
const SPEED = 46;          // одиниць за секунду
const STRIDE = 21;         // одиниць на один крок
const HERO = 128, TROOP = 92, ROW = 74; // розміри героя й воїна, відстань між загонами
const FIRST = HERO * 0.5 + 62;          // від героя до першого загону
const HERO_START = W * 0.1, HERO_STOP = W * 0.66;
const STAY = 4;            // стільки загонів лишається поруч із героєм наприкінці
const HIP = 0.66;          // вище цієї частки малюнка — тіло, нижче — ноги
const STRIP = 2;           // ноги малюємо смужками такої висоти (пікселів): вищі дають зубчасті краї
const FOUR_LEGS = new Set(['centaurs', 'griffins', 'dragons', 'horsearchers', 'hero']);
const CONFETTI = ['#ffd94a', '#4a86e0', '#f2f2f2', '#e8604c'];

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}

// Нерухоме тло: світанок, сонце з променями, узятий Темний замок, трава.
function paintBackdrop(w, h) {
  const [c, g] = makeCanvas(w, h);
  g.scale(w / W, h / H);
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
// size — у пікселях полотна: далі малюнок ставимо піксель у піксель, щоб він не розмивався.
function paintMarcher(id, size) {
  const pad = Math.ceil(size * 0.2);
  const [c, g] = makeCanvas(size + pad * 2, size + pad * 2);
  if (id === 'hero') { // лівий верхній кут малюнка (на 10 і 18 % вище й лівіше за клітинку) — теж на цілий піксель
    drawObject(g, 'hero', pad + (size * 0.1) % 1, pad + (size * 0.18) % 1, size);
  } else drawSprite(g, id, pad, pad, size);
  return { c, pad, size };
}

// Один учасник (усе в пікселях): x — середина, foot — низ клітинки, steps — кроки відносно місця
// зупинки (0 — стоїть, ноги розставлені), t — час для літунів.
function drawMarcher(g, { c, pad, size }, id, x, foot, steps, t) {
  const full = c.width, left = Math.round(x - full / 2);
  if (left + full < 0 || left > g.canvas.width) return;
  const top = Math.round(foot) - size - pad;
  if (TROOP_BY_ID[id]?.fly) { // літуни не крокують, а погойдуються в повітрі
    g.drawImage(c, left, top - Math.round(size * (0.055 + Math.sin(t * 4) * 0.045)));
    return;
  }
  const pass = 0.5 - 0.5 * Math.cos(steps * Math.PI * 2); // 0 — ноги розставлені, 1 — зійшлися
  const squeeze = pass * (FOUR_LEGS.has(id) ? 0.2 : 0.36);
  const y = top - Math.round(pass * size * 0.03);
  const hip = pad + Math.round(size * HIP);
  g.drawImage(c, 0, 0, full, hip, left, y, full, hip);
  const legs = full - hip;
  for (let a = 0; a < legs; a += STRIP) {
    const h = Math.min(STRIP, legs - a);
    const w = full * (1 - squeeze * Math.min(1, (a + h / 2) / (size * (1 - HIP))));
    g.drawImage(c, 0, hip + a, full, h, left + (full - w) / 2, y + hip + a, w, h);
  }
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

// Сцена ходи. army — [{ troop, count }] від найсильнішого; density — пікселів полотна на одиницю сцени.
// Повертає draw(t), t — секунди від початку; draw.end — коли всі пройшли й стали.
export function createMarch(canvas, army, density = 2) {
  const w = canvas.width = Math.round(W * density), h = canvas.height = Math.round(H * density);
  const g = canvas.getContext('2d');
  const px = (units) => Math.round(units * density);
  const backdrop = paintBackdrop(w, h);
  const hero = paintMarcher('hero', px(HERO));
  // Порядок у колоні: слабші попереду, найсильніші наприкінці — вони й лишаються з героєм.
  const squads = [...army].reverse().map((u, i) => ({
    id: u.troop, start: HERO_START - FIRST - i * ROW, stays: i >= army.length - STAY,
    near: paintMarcher(u.troop, px(TROOP)), far: u.count > 1 ? paintMarcher(u.troop, px(TROOP * 0.88)) : null,
  }));
  const passing = Math.max(0, squads.length - STAY); // стільки загонів проходить далі, за край сцени
  const heroPath = HERO_STOP - HERO_START, path = heroPath + passing * ROW;
  function draw(t) {
    const rode = Math.min(heroPath, t * SPEED);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(backdrop, 0, 0);
    // Ті, хто лишається, стають біля героя, решта йде далі за край сцени.
    const gone = (u) => (u.stays ? Math.min(path, t * SPEED) : t * SPEED);
    const steps = (u) => (path - gone(u)) / STRIDE;
    // Спершу дальній ряд (дрібніший), потім ближній, герой — найближче до глядача.
    for (const u of squads) if (u.far) drawMarcher(g, u.far, u.id, (u.start + gone(u) + 24) * density, (GROUND + 12) * density, steps(u) && steps(u) + 0.12, t + 0.4);
    for (const u of squads) drawMarcher(g, u.near, u.id, (u.start + gone(u)) * density, (GROUND + 26) * density, steps(u), t);
    drawMarcher(g, hero, 'hero', (HERO_START + rode) * density, (GROUND + 42) * density, (heroPath - rode) / STRIDE, t);
    g.setTransform(density, 0, 0, density, 0, 0);
    drawConfetti(g, t);
  }
  draw.end = (path + (passing ? W - HERO_STOP + FIRST : 0)) / SPEED;
  return draw;
}

// Полотно з ходою для вікна. Анімація зупиняється сама, щойно вікно закрито;
// якщо в системі вимкнено анімації — одразу фінальна картина.
export function buildMarch(army) {
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H; // пропорції, поки не відомий розмір на екрані
  const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  whenObjectsReady(() => whenTroopsReady(() => {
    let start = null, draw = null, shownWidth = 0;
    const tick = (now) => {
      if (!canvas.getClientRects().length) return; // вікно сховане або вміст замінено
      start ??= now;
      const width = canvas.clientWidth * (window.devicePixelRatio || 1);
      if (width !== shownWidth) { // полотно рівно в пікселях екрана — чітко; телефон повернули — перемальовуємо
        shownWidth = width;
        draw = createMarch(canvas, army, Math.min(MAX_DENSITY, width / W));
        if (still) draw(draw.end);
      }
      if (!still) draw((now - start) / 1000);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }));
  return canvas;
}
