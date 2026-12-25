// Об'єкти карти з атласу assets/map-objects.webp (генератор — tools/map-objects-gen.html).
// Малюнки — у клітинці 100×100 одиниць; UNIT — пікселів атласу на одиницю.
import { scaledCopy, pixelScale } from './scaled.js';

export const UNIT = 3;
// x, y — місце в атласі (пікселі); w, h — розмір; ox, oy — де в ньому лівий верхній кут клітинки (одиниці: прапори й дахи виступають).
const cell = (col, row) => ({ x: col * 360, y: row * 366, w: 120, h: 122, ox: 10, oy: 18 });
export const ATLAS = {
  hero: cell(0, 0), enemy: cell(1, 0), city: cell(2, 0), pyramid: cell(3, 0), chest: cell(4, 0),
  pier: cell(0, 1), ship: cell(1, 1), teleport: cell(2, 1), scroll: cell(3, 1), wizardGood: cell(4, 1),
  castle: { x: 0, y: 732, w: 320, h: 122, ox: 10, oy: 18 }, wizardEvil: cell(3, 2), flagEvil: cell(4, 2),
  castleDark: { x: 0, y: 1098, w: 320, h: 122, ox: 10, oy: 18 }, flagOwn: cell(3, 3), rock: cell(4, 3),
};
export const ATLAS_SIZE = [1800, 1464];

const image = typeof Image !== 'undefined' ? new Image() : null;
if (image) image.src = 'assets/map-objects.webp';

// Малює об'єкт у клітинку з лівим верхнім кутом (px, py) і розміром s.
// scale — збільшення відносно клітинки (ноги лишаються на місці), flip — дзеркально.
export function drawObject(ctx, name, px, py, s, { scale = 1, flip = false } = {}) {
  if (!image?.complete || !image.naturalWidth) return false;
  const a = ATLAS[name], u = s * scale / 100, k = pixelScale(ctx);
  const c = scaledCopy(name, image, a.x, a.y, a.w * UNIT, a.h * UNIT, a.w * u * k, a.h * u * k);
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
