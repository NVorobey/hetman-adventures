// Об'єкти карти з атласу assets/map-objects.webp (генератор — tools/map-objects-gen.html).
// Малюнки — у клітинці 100×100 одиниць; UNIT — пікселів атласу на одиницю.
export const UNIT = 3;
// x, y — місце в атласі (пікселі); w, h — розмір; ox, oy — де в ньому лівий верхній кут клітинки (одиниці: прапори й дахи виступають).
const cell = (col, row) => ({ x: col * 360, y: row * 366, w: 120, h: 122, ox: 10, oy: 18 });
export const ATLAS = {
  hero: cell(0, 0), enemy: cell(1, 0), city: cell(2, 0), pyramid: cell(3, 0), chest: cell(4, 0),
  pier: cell(0, 1), ship: cell(1, 1), teleport: cell(2, 1), scroll: cell(3, 1), wizardGood: cell(4, 1),
  castle: { x: 0, y: 732, w: 320, h: 122, ox: 10, oy: 18 }, wizardEvil: cell(3, 2), flagEvil: cell(4, 2),
  castleDark: { x: 0, y: 1098, w: 320, h: 122, ox: 10, oy: 18 }, flagOwn: cell(3, 3),
};
export const ATLAS_SIZE = [1800, 1464];

const image = typeof Image !== 'undefined' ? new Image() : null;
if (image) image.src = 'assets/map-objects.webp';

// Готові копії потрібного розміру: зменшувати атлас щокадру — задорого для телефона.
const scaled = new Map();
function sized(name, w, h) {
  const key = `${name}:${w}x${h}`;
  let c = scaled.get(key);
  if (c) return c;
  if (scaled.size > 60) scaled.clear(); // змінився розмір екрана
  const a = ATLAS[name];
  c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.drawImage(image, a.x, a.y, a.w * UNIT, a.h * UNIT, 0, 0, w, h);
  scaled.set(key, c);
  return c;
}

// Малює об'єкт у клітинку з лівим верхнім кутом (px, py) і розміром s.
// scale — збільшення відносно клітинки (ноги лишаються на місці), flip — дзеркально.
export function drawObject(ctx, name, px, py, s, { scale = 1, flip = false } = {}) {
  if (!image?.complete || !image.naturalWidth) return false;
  const a = ATLAS[name], u = s * scale / 100, m = ctx.getTransform(), k = Math.hypot(m.a, m.b); // k — пікселів екрана на одиницю
  const c = sized(name, Math.max(1, Math.round(a.w * u * k)), Math.max(1, Math.round(a.h * u * k)));
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.translate(px + s / 2, py + s);
  if (flip) ctx.scale(-1, 1);
  ctx.drawImage(c, (-50 - a.ox) * u, (-100 - a.oy) * u, a.w * u, a.h * u);
  ctx.restore();
  return true;
}

// Викликає fn, коли атлас завантажено (одразу, якщо вже готовий).
export function whenObjectsReady(fn) {
  if (!image) return;
  if (image.complete) fn(); else image.addEventListener('load', fn, { once: true });
}
