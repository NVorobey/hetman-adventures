// Генератор випадкового континенту. Повертає опис у тому ж текстовому форматі, що й ручні карти
// (див. js/maps/test-map.js), — далі його перетворює createMapFromRows().
import { OPTIONS } from './config.js';

// Гладкий шум: випадкові значення у вузлах сітки з кроком step, між ними — плавна інтерполяція.
function valueNoise(w, h, step, random) {
  const gw = Math.ceil(w / step) + 2, gh = Math.ceil(h / step) + 2;
  const g = Array.from({ length: gw * gh }, () => random());
  const s = (t) => t * t * (3 - 2 * t);
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const gx = x / step, gy = y / step, x0 = Math.floor(gx), y0 = Math.floor(gy);
      const tx = s(gx - x0), ty = s(gy - y0);
      const a = g[y0 * gw + x0], b = g[y0 * gw + x0 + 1], c = g[(y0 + 1) * gw + x0], d = g[(y0 + 1) * gw + x0 + 1];
      out[y * w + x] = (a + (b - a) * tx) * (1 - ty) + (c + (d - c) * tx) * ty;
    }
  }
  return out;
}
const fractal = (w, h, random) => {
  const a = valueNoise(w, h, 12, random), b = valueNoise(w, h, 6, random), c = valueNoise(w, h, 3, random);
  return a.map((v, i) => v * 0.6 + b[i] * 0.3 + c[i] * 0.1);
};
// Дрібніший шум для плям лісу, гір і пустель (щоб їх було кілька, а не одна велика).
const patchy = (w, h, random) => {
  const a = valueNoise(w, h, 7, random), b = valueNoise(w, h, 3, random);
  return a.map((v, i) => v * 0.65 + b[i] * 0.35);
};
// Поріг, вище за який лежить частка frac значень (серед індексів idx).
function quantile(values, idx, frac) {
  const v = idx.map((i) => values[i]).sort((p, q) => p - q);
  return v[Math.min(v.length - 1, Math.max(0, Math.floor(v.length * (1 - frac))))];
}

const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];

// Зв'язні області клітинок, для яких ok(i) — true. Повертає масив міток (-1 — не входить) і розміри.
function components(w, h, ok) {
  const label = new Int32Array(w * h).fill(-1);
  const sizes = [];
  for (let i = 0; i < w * h; i++) {
    if (label[i] >= 0 || !ok(i)) continue;
    const id = sizes.length; let n = 0; const stack = [i]; label[i] = id;
    while (stack.length) {
      const j = stack.pop(); n++;
      const x = j % w, y = (j - x) / w;
      for (const [dx, dy] of N4) {
        const nx = x + dx, ny = y + dy, k = ny * w + nx;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h || label[k] >= 0 || !ok(k)) continue;
        label[k] = id; stack.push(k);
      }
    }
    sizes.push(n);
  }
  return { label, sizes };
}

// Одна спроба. Повертає опис карти або null, якщо вийшло погано.
function attempt(cont, random) {
  const [w, h] = OPTIONS.continentSize;
  const T = new Array(w * h).fill('~');
  // Суходіл: шум мінус «спад» до країв — острів посередині.
  const elev = fractal(w, h, random);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const nx = (x / (w - 1)) * 2 - 1, ny = (y / (h - 1)) * 2 - 1;
      const d = Math.max(Math.abs(nx), Math.abs(ny)) * 0.5 + Math.hypot(nx, ny) * 0.5;
      elev[y * w + x] -= d * d * 0.9;
      if (x < 2 || y < 2 || x >= w - 2 || y >= h - 2) elev[y * w + x] = -9; // рамка з води
    }
  }
  const all = [...Array(w * h).keys()];
  const seaLevel = quantile(elev, all, OPTIONS.landShare);
  let land = all.filter((i) => elev[i] >= seaLevel);
  land.forEach((i) => { T[i] = '.'; });
  // Дрібні острівці (менше 8 клітинок) топимо.
  const lc = components(w, h, (i) => T[i] !== '~');
  all.forEach((i) => { if (lc.label[i] >= 0 && lc.sizes[lc.label[i]] < 8) T[i] = '~'; });
  land = all.filter((i) => T[i] !== '~');
  // Гори, ліси, пустелі — за окремими шумами.
  const put = (ch, frac) => {
    if (frac <= 0) return;
    const noise = patchy(w, h, random);
    const free = land.filter((i) => T[i] === '.');
    const thr = quantile(noise, free, frac * land.length / free.length);
    free.forEach((i) => { if (noise[i] >= thr) T[i] = ch; });
  };
  put('^', cont.mountain);
  put('T', cont.forest);
  put(':', cont.desert);

  // Область, по якій можна ходити (рівнина й пустеля). Старт — у найбільшій.
  const walk = components(w, h, (i) => T[i] === '.' || T[i] === ':');
  const main = walk.sizes.indexOf(Math.max(...walk.sizes));
  if (walk.sizes[main] < OPTIONS.continentMinWalk) return null;

  const xy = (i) => [i % w, Math.floor(i / w)];
  const dist = (a, b) => { const [ax, ay] = xy(a), [bx, by] = xy(b); return Math.max(Math.abs(ax - bx), Math.abs(ay - by)); };
  const coastal = (i) => { const [x, y] = xy(i); return N4.some(([dx, dy]) => T[(y + dy) * w + x + dx] === '~'); };
  const grassNear = (i) => { const [x, y] = xy(i); return N4.filter(([dx, dy]) => T[(y + dy) * w + x + dx] === '.').map(([dx, dy]) => (y + dy) * w + x + dx); };
  const pick = (list) => list[Math.floor(random() * list.length)];
  const grass = all.filter((i) => T[i] === '.' && grassNear(i).length >= 1);
  const taken = [];
  const farFrom = (i, r) => taken.every((t) => dist(i, t) >= r);

  // Міста: перше (порт і старт героя) — на березі в головній області; ще одне теж у головній.
  const cities = [];
  const placeCity = (filter) => {
    const opts = grass.filter((i) => filter(i) && farFrom(i, OPTIONS.cityMinDistance));
    if (!opts.length) return false;
    const c = pick(opts); cities.push(c); taken.push(c); return true;
  };
  if (!placeCity((i) => walk.label[i] === main && coastal(i))) return null;
  if (!placeCity((i) => walk.label[i] === main)) return null;
  for (let k = 2; k < OPTIONS.citiesPerContinent; k++) {
    if (!placeCity((i) => random() < 0.6 ? coastal(i) : true) && !placeCity(() => true)) return null;
  }
  // Герой стоїть поруч із першим містом.
  const hero = pick(grassNear(cities[0]).filter((i) => !cities.includes(i)));
  if (hero === undefined) return null;
  taken.push(hero);
  // Пірамідки: половина в головній області.
  const dwellings = [];
  for (let k = 0; k < OPTIONS.dwellingsPerContinent; k++) {
    const opts = grass.filter((i) => (k % 2 ? true : walk.label[i] === main) && farFrom(i, OPTIONS.dwellingMinDistance));
    if (!opts.length) break;
    const d = pick(opts); dwellings.push(d); taken.push(d);
  }
  cities.forEach((i) => { T[i] = 'C'; });
  dwellings.forEach((i) => { T[i] = 'P'; });
  T[hero] = 'H';
  const rows = [];
  for (let y = 0; y < h; y++) rows.push(T.slice(y * w, (y + 1) * w).join(''));
  // Порядок назв міст = порядок у рядках карти (createMapFromRows іде зверху вниз).
  return { name: cont.name, rows, cityNames: [...cont.cities] };
}

export function generateContinent(cont, random = Math.random) {
  for (let i = 0; i < 50; i++) {
    const def = attempt(cont, random);
    if (def) return def;
  }
  throw new Error('Не вдалося згенерувати континент');
}
