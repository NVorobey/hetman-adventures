// Шум і змішування кольорів для мальованої місцевості. Випадкові значення — у готовій таблиці 256×256: так швидше.
const TABLE = new Float32Array(65536);
{
  let s = 20931;
  for (let i = 0; i < TABLE.length; i++) {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    TABLE[i] = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
}

// Стабільне «випадкове» число 0..1 для цілих координат; s — зерно.
export const hash = (x, y, s = 0) => TABLE[((x + s * 37) & 255) | (((y + s * 91) & 255) << 8)];

// Гладкий шум 0..1. period — через скільки цілих кроків візерунок повторюється (для текстур без швів).
export function noise(x, y, s = 0, period = 256) {
  let X = Math.floor(x), Y = Math.floor(y);
  let u = x - X, v = y - Y;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
  X = ((X % period) + period) % period; Y = ((Y % period) + period) % period;
  const X1 = (X + 1) % period, Y1 = (Y + 1) % period, sx = s * 37, sy = s * 91;
  const r0 = ((Y + sy) & 255) << 8, r1 = ((Y1 + sy) & 255) << 8, c0 = (X + sx) & 255, c1 = (X1 + sx) & 255;
  const a = TABLE[r0 | c0], b = TABLE[r0 | c1], c = TABLE[r1 | c0], d = TABLE[r1 | c1];
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

// Сума кількох шарів шуму, 0..1.
export function fbm(x, y, octaves, s = 0, period = 256) {
  let a = 0.5, sum = 0, norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += a * noise(x, y, s + i, period);
    norm += a; a *= 0.5; x *= 2; y *= 2; period *= 2;
    if (period > 256) period = 256;
  }
  return sum / norm;
}

export const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const smooth = (a, b, x) => { x = clamp01((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const css = (c, a = 1) => `rgba(${c.map((v) => Math.max(0, Math.min(255, Math.round(v)))).join(',')},${a})`;

// Послідовність випадкових чисел із зерна.
export function rng(seed) {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeCanvas(w, h) {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}
