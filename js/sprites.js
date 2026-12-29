// Мальовані війська: атлас assets/troops.webp (генератор — tools/troops-gen.html, малюнки — tools/troops-art.js).
import { scaledCopy, pixelScale } from './art/scaled.js';

export const ATLAS_CELL = 256, ATLAS_COLS = 5;
// Порядок клітинок атласу; нові додаємо в кінець.
export const TROOP_ATLAS = ['peasants', 'militia', 'archers', 'cossacks', 'dwarves', 'elves', 'mavkas', 'wolfmen',
  'knights', 'chuhaisters', 'centaurs', 'trolls', 'giants', 'cyclopes', 'dragons',
  'slingers', 'druzhyna', 'lisovyky', 'drowners', 'haidamaky', 'horsearchers', 'opryshky', 'eagles', 'blacksea', 'upyri', 'griffins', 'mary',
  'overlord', 'artillerist',
  'artillerist-body', 'artillerist-club']; // для удару в бою: тіло без міномета й рука з гранатометом (js/battle/gunner.js)

const atlas = typeof Image !== 'undefined' ? new Image() : null;
if (atlas) atlas.src = 'assets/troops.webp';

// Викликає fn, коли атлас завантажено (одразу, якщо вже готовий).
export function whenTroopsReady(fn) {
  if (!atlas) return;
  if (atlas.complete) fn(); else atlas.addEventListener('load', fn, { once: true });
}

// Малює військо у квадрат (x, y, size). flip — дзеркально (обличчям ліворуч). false — ще немає чого малювати.
export function drawSprite(ctx, id, x, y, size, flip = false) {
  const i = TROOP_ATLAS.indexOf(id);
  if (i < 0 || !atlas?.complete || !atlas.naturalWidth) return false;
  const px = size * pixelScale(ctx);
  const c = scaledCopy(id, atlas, (i % ATLAS_COLS) * ATLAS_CELL, Math.floor(i / ATLAS_COLS) * ATLAS_CELL, ATLAS_CELL, ATLAS_CELL, px, px);
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  if (flip) { ctx.translate(x + size, y); ctx.scale(-1, 1); ctx.drawImage(c, 0, 0, size, size); } else ctx.drawImage(c, x, y, size, size);
  ctx.restore();
  return true;
}

// Портрет війська для вікон (DOM): canvas size×size, чіткий на щільних екранах; домалюється, коли завантажиться атлас.
export function troopPortrait(id, size = 48, cls = 'troop-portrait') {
  const c = document.createElement('canvas'), dpr = Math.min(3, window.devicePixelRatio || 1);
  c.width = c.height = Math.round(size * dpr);
  c.style.width = c.style.height = `${size}px`;
  c.className = cls;
  whenTroopsReady(() => drawSprite(c.getContext('2d'), id, 0, 0, c.width));
  return c;
}

// Великий портрет: клітинка атласу замала й розмилася б, тож одразу показуємо її, а тоді малюємо військо наново
// в потрібному розмірі. Малюнки вантажимо лише тут; якщо не вдалося (офлайн) — лишається атлас.
export function bigTroopPortrait(id, size) {
  const c = troopPortrait(id, size, 'troop-portrait-full');
  c.style.width = c.style.height = ''; // розмір — у css, щоб уміщалось на телефоні
  // Малювання триває до пів секунди, тож спершу даємо вікну з'явитися.
  const shown = new Promise((done) => requestAnimationFrame(() => setTimeout(done)));
  Promise.all([import('../tools/troops-art.js'), shown]).then(([{ paintTroop }]) => {
    const sharp = paintTroop(id, c.width);
    whenTroopsReady(() => {
      const g = c.getContext('2d');
      g.clearRect(0, 0, c.width, c.height);
      g.drawImage(sharp, 0, 0);
    });
  }).catch(() => {});
  return c;
}
