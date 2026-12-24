// Готові копії малюнків атласу в потрібному розмірі: зменшувати великий атлас щокадру — задорого для телефона.
const copies = new Map();

// Копія ділянки (sx, sy, sw, sh) зображення розміром w × h пікселів; key — її унікальна назва.
export function scaledCopy(key, image, sx, sy, sw, sh, w, h) {
  w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h));
  key = `${key}:${w}x${h}`;
  let c = copies.get(key);
  if (c) return c;
  if (copies.size > 160) copies.clear(); // змінився розмір екрана
  c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.drawImage(image, sx, sy, sw, sh, 0, 0, w, h);
  copies.set(key, c);
  return c;
}

// Скільки пікселів екрана в одній одиниці поточної системи координат.
export function pixelScale(ctx) { const m = ctx.getTransform(); return Math.hypot(m.a, m.b); }
