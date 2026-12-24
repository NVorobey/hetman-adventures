// Рухома вода: дві безшовні текстури, що повільно пливуть назустріч одна одній — хвилі й відблиски на гребенях.
import { fbm, smooth, rgb, mix, makeCanvas } from './noise.js';
import { darken } from './tile.js';

export const WATER_SPAN = 3; // текстура вкриває стільки клітинок
const DEEP = rgb('#1f5480'), LIGHT = rgb('#2e7596');

export function paintWater({ size, dark }) {
  const base = makeCanvas(size, size), crest = makeCanvas(size, size);
  const gb = base.getContext('2d'), gc = crest.getContext('2d');
  const A = gb.createImageData(size, size), B = gc.createImageData(size, size);
  const h = new Float32Array(size * size), h2 = new Float32Array(size * size);
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const u = i / size, v = j / size, bend = fbm(u * 9, v * 6, 2, 61, 3) * 1.4;
    h[j * size + i] = fbm(u * 12 + bend, v * 24, 3, 51, 12);
    h2[j * size + i] = fbm(u * 12 + bend, v * 24, 3, 151, 12);
  }
  const at = (H, i, j) => H[((j + size) % size) * size + ((i + size) % size)];
  const st = Math.max(1, Math.round(size / 200));
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const o = j * size + i, e = o * 4;
    const slope = Math.max(-0.6, Math.min(0.6, (h[o] - at(h, i + st, j + st)) * 9));
    const c = mix(DEEP, LIGHT, smooth(0.3, 0.75, fbm(i / size * 6, j / size * 6, 2, 71, 6)) * 0.6), m = 1 + slope * 0.26;
    A.data[e] = c[0] * m; A.data[e + 1] = c[1] * m; A.data[e + 2] = c[2] * m; A.data[e + 3] = 255;
    const s2 = (h2[o] - at(h2, i + st, j + st)) * 9;
    B.data[e] = 205; B.data[e + 1] = 232; B.data[e + 2] = 238;
    B.data[e + 3] = 255 * 0.34 * smooth(0.6, 0.68, h2[o]) * smooth(0, 0.12, s2);
  }
  gb.putImageData(A, 0, 0); gc.putImageData(B, 0, 0);
  if (dark) { darken(base); darken(crest); }
  return { base, crest };
}
