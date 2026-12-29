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
// grain: 'coarse' — великі масиви; 'fine' — дрібні плями з проходами між ними.
const patchy = (w, h, random, grain = 'coarse') => {
  const [s1, s2, k] = grain === 'fine' ? [4, 2, 0.55] : [7, 3, 0.65];
  const a = valueNoise(w, h, s1, random), b = valueNoise(w, h, s2, random);
  return a.map((v, i) => v * k + b[i] * (1 - k));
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

function thin(T, w, h, random) {
  const solid = [];
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const c = T[y * w + x];
    if (c !== 'T' && c !== '^') continue;
    let same = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && T[(y + dy) * w + x + dx] === c) same++;
    if (same >= 7) solid.push(y * w + x);
  }
  solid.forEach((i) => { if (random() < 0.4) T[i] = '.'; });
}

// Відстань (у кроках по 4 сусідах) від кожної клітинки до моря — води, з'єднаної з краєм карти.
function seaDistance(T, w, h) {
  const d = new Int32Array(w * h).fill(1e9);
  const q = [];
  const seaC = components(w, h, (i) => T[i] === '~');
  const border = seaC.label[0];
  for (let i = 0; i < w * h; i++) if (seaC.label[i] === border) { d[i] = 0; q.push(i); }
  for (let k = 0; k < q.length; k++) {
    const j = q[k], x = j % w, y = (j - x) / w;
    for (const [dx, dy] of N4) {
      const nx = x + dx, ny = y + dy, n = ny * w + nx;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h || d[n] <= d[j] + 1) continue;
      d[n] = d[j] + 1; q.push(n);
    }
  }
  return d;
}

// Великий залив: від берега до середини острова — смуга води шириною 3–5, що звужується. Повертає [] (перешийка немає).
function carveBay(T, w, h, random, size = 0.42) {
  const cx = w / 2, cy = h / 2, ang = random() * Math.PI * 2;
  const len = Math.min(w, h) * size;
  for (let t = 0; t <= 1; t += 0.01) {
    const reach = Math.min(w, h) * 0.52; // від берега (далеко від центру) вглиб на len
    const px = cx + Math.cos(ang) * (reach - len * t), py = cy + Math.sin(ang) * (reach - len * t);
    const r = (1.2 + t * 1.6 + (random() < 0.3 ? 0.6 : 0)) * Math.min(1, size / 0.3);
    for (let y = Math.floor(py - r); y <= py + r; y++) for (let x = Math.floor(px - r); x <= px + r; x++) {
      if (x < 2 || y < 2 || x >= w - 2 || y >= h - 2) continue;
      if (Math.hypot(x - px, y - py) <= r) T[y * w + x] = '~';
    }
  }
  return [];
}

// Дрібні озера всередині суходолу (не ближче 3 клітинок до моря): неправильні плями радіусом 1,5–2,8.
function carveLakes(T, w, h, n, random) {
  for (let k = 0; k < n; k++) {
    const sea = seaDistance(T, w, h);
    const spots = [];
    for (let i = 0; i < w * h; i++) if (sea[i] >= 4 && T[i] !== '~') spots.push(i);
    if (!spots.length) return;
    const c = spots[Math.floor(random() * spots.length)], cx = c % w, cy = (c - cx) / w;
    const R = 1.5 + random() * 1.3;
    for (let y = cy - 3; y <= cy + 3; y++) for (let x = cx - 3; x <= cx + 3; x++) {
      const i = y * w + x;
      if (Math.hypot(x - cx, y - cy) <= R + (random() - 0.5) * 0.8 && sea[i] >= 2) T[i] = '~';
    }
  }
}

// Озеро всередині: кругла пляма води за 6–8 клітинок від моря; перешийок до моря (найкоротший шлях) повертається,
// щоб зробити його горами.
function carveLake(T, w, h, random) {
  const sea = seaDistance(T, w, h);
  const spots = [];
  for (let i = 0; i < w * h; i++) if (sea[i] >= 6 && sea[i] <= 8) spots.push(i);
  if (!spots.length) return null;
  const c = spots[Math.floor(random() * spots.length)], cx = c % w, cy = (c - cx) / w;
  const R = 2.6 + random();
  const lake = [];
  for (let y = cy - 4; y <= cy + 4; y++) for (let x = cx - 4; x <= cx + 4; x++) {
    const i = y * w + x;
    if (Math.hypot(x - cx, y - cy) <= R && sea[i] >= 3) { T[i] = '~'; lake.push(i); }
  }
  // Перешийок: від краю озера вниз по відстані до моря.
  let cur = lake.reduce((a, b) => (sea[b] < sea[a] ? b : a));
  const path = [];
  while (sea[cur] > 1) {
    const x = cur % w, y = (cur - x) / w;
    let best = cur;
    for (const [dx, dy] of N4) { const n = (y + dy) * w + x + dx; if (sea[n] < sea[best]) best = n; }
    if (best === cur) break;
    cur = best;
    if (T[cur] !== '~') path.push(cur);
  }
  return path;
}

// Пасхалка (portal.js): на клітинку portalTile має бути як зайти з півдня, тож до її південної сусідки потрібен
// пішохідний шлях із головної області. Якщо її відділяє лише вузька смуга лісу чи гір (до 4 клітинок) — прорубуємо стежку; якщо там вода чи глухий кут — false (інша спроба).
function openPortalTile(T, w, h) {
  const mainArea = () => {
    const c = components(w, h, (i) => T[i] === '.' || T[i] === ':');
    const main = c.sizes.indexOf(Math.max(...c.sizes));
    return (i) => main >= 0 && c.label[i] === main;
  };
  const portal = OPTIONS.portalTile[1] * w + OPTIONS.portalTile[0], start = portal + w;
  if (T[start] === '~' || T[portal] === '~') return false;
  if (T[portal] !== ':') T[portal] = '.';
  const isMain = mainArea();
  const from = new Map([[start, null]]);
  let layer = [start];
  for (let d = 0; d <= 4; d++) {
    const next = [];
    for (const j of layer) {
      if (isMain(j)) {
        for (let k = j; k !== null; k = from.get(k)) if (T[k] !== ':') T[k] = '.';
        return true;
      }
      const x = j % w, y = (j - x) / w;
      for (const [dx, dy] of N4) {
        const n = (y + dy) * w + x + dx;
        if (from.has(n) || T[n] === '~') continue;
        from.set(n, j); next.push(n);
      }
    }
    layer = next;
  }
  return false;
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
      elev[y * w + x] -= d * d * 0.55; // м'який спад до країв — суходіл займає більшу частину карти, береги порізані
      if (x < 2 || y < 2 || x >= w - 2 || y >= h - 2) elev[y * w + x] = -9; // рамка з води
    }
  }
  const all = [...Array(w * h).keys()];
  const seaLevel = quantile(elev, all, cont.land ?? OPTIONS.landShare);
  let land = all.filter((i) => elev[i] >= seaLevel);
  land.forEach((i) => { T[i] = '.'; });
  // Дрібні острівці (менше 8 клітинок) топимо.
  const lc = components(w, h, (i) => T[i] !== '~');
  all.forEach((i) => { if (lc.label[i] >= 0 && lc.sizes[lc.label[i]] < 8) T[i] = '~'; });
  land = all.filter((i) => T[i] !== '~');
  // Гори, ліси, пустелі — за окремими шумами.
  const put = (ch, frac, grain) => {
    if (frac <= 0) return;
    const noise = patchy(w, h, random, grain);
    const free = land.filter((i) => T[i] === '.');
    const thr = quantile(noise, free, frac * land.length / free.length);
    free.forEach((i) => { if (noise[i] >= thr) T[i] = ch; });
  };
  // Затоки й озера (Сіверщина): cont.bays невеликих заток від моря вглиб і cont.lakes дрібних озер.
  if (cont.bays || cont.lakes) {
    for (let k = 0; k < (cont.bays ?? 0); k++) carveBay(T, w, h, random, 0.16 + random() * 0.1);
    carveLakes(T, w, h, cont.lakes ?? 0, random);
    land = all.filter((i) => T[i] !== '~');
  }
  // Залив або озеро (Південне Узбережжя) — до розстановки гір і лісів.
  let isthmus = [];
  if (cont.water === 'bayOrLake') {
    isthmus = random() < 0.5 ? carveBay(T, w, h, random) : carveLake(T, w, h, random);
    if (isthmus === null) return null;
    land = all.filter((i) => T[i] !== '~');
  }
  // Смуга піску вздовж моря: суходіл ближче ніж coastSand клітинок до моря стає піском.
  const sea = cont.coastSand ? seaDistance(T, w, h) : null;
  const belt = (i) => sea && sea[i] <= cont.coastSand;
  if (sea) land.forEach((i) => { if (belt(i)) T[i] = ':'; });
  if (sea) land = land.filter((i) => !belt(i)).concat(land.filter(belt)); // порядок не важливий
  put('^', cont.mountain, 'fine'); // гори — пасмами й плямами з проходами
  put('T', cont.forest, 'fine'); // ліс — плямами, без суцільних масивів
  put(':', cont.desert);
  // Без суцільних масивів: усередині великої плями лісу чи гір (клітинка, оточена такими ж з усіх 8 боків)
  // частина клітинок стає рівниною — з'являються галявини й проходи.
  thin(T, w, h, random);
  // Перешийок між озером і морем — гори (каменярі знесуть, землекопи прокопають канал).
  isthmus.forEach((i) => { T[i] = '^'; });

  if (!openPortalTile(T, w, h)) return null;
  const portal = OPTIONS.portalTile[1] * w + OPTIONS.portalTile[0]; // тут і південніше не буде ні міста, ні пірамідки, ні старту

  // Область, по якій можна ходити (рівнина й пустеля). Старт — у найбільшій.
  const walk = components(w, h, (i) => T[i] === '.' || T[i] === ':');
  const main = walk.sizes.indexOf(Math.max(...walk.sizes));
  if (walk.sizes[main] < OPTIONS.continentMinWalk) return null;

  const xy = (i) => [i % w, Math.floor(i / w)];
  const dist = (a, b) => { const [ax, ay] = xy(a), [bx, by] = xy(b); return Math.max(Math.abs(ax - bx), Math.abs(ay - by)); };
  const coastal = (i) => { const [x, y] = xy(i); return N4.some(([dx, dy]) => T[(y + dy) * w + x + dx] === '~'); };
  const grassNear = (i) => { const [x, y] = xy(i); return N4.filter(([dx, dy]) => T[(y + dy) * w + x + dx] === '.').map(([dx, dy]) => (y + dy) * w + x + dx); };
  const groundNear = (i) => { const [x, y] = xy(i); return N4.filter(([dx, dy]) => '.:'.includes(T[(y + dy) * w + x + dx])).map(([dx, dy]) => (y + dy) * w + x + dx); };
  const pick = (list) => list[Math.floor(random() * list.length)];
  const grass = all.filter((i) => i !== portal && i !== portal + w && T[i] === '.' && grassNear(i).length >= 1);
  // На континенті з піщаним берегом порти стоять на піску біля моря (поруч має бути куди стати герою).
  const sandPort = cont.coastSand ? all.filter((i) => i !== portal && i !== portal + w && T[i] === ':' && coastal(i) && groundNear(i).length >= 1) : [];
  const taken = [];
  const farFrom = (i, r) => taken.every((t) => dist(i, t) >= r);

  // Міста: перше (порт і старт героя) — на березі в головній області; ще одне теж у головній.
  const cities = [];
  const placeCity = (filter, pool = grass) => {
    const opts = pool.filter((i) => filter(i) && farFrom(i, OPTIONS.cityMinDistance));
    if (!opts.length) return false;
    const c = pick(opts); cities.push(c); taken.push(c); return true;
  };
  const ports = cont.coastSand ? sandPort : grass;
  if (!placeCity((i) => walk.label[i] === main && coastal(i), ports)) return null;
  if (!placeCity((i) => walk.label[i] === main, cont.coastSand ? sandPort.concat(grass) : grass)) return null;
  for (let k = 2; k < Math.min(OPTIONS.citiesPerContinent, cont.cities.length); k++) {
    if (!placeCity((i) => random() < 0.6 ? coastal(i) : true, cont.coastSand ? sandPort.concat(grass) : grass)
      && !placeCity(() => true)) return null;
  }
  // Герой стоїть поруч із першим містом.
  const hero = pick((cont.coastSand ? groundNear : grassNear)(cities[0]).filter((i) => i !== portal && i !== portal + w && !cities.includes(i)));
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
  for (let i = 0; i < 300; i++) { // спроби дешеві (мілісекунди); на лісистих континентах інколи треба багато
    const def = attempt(cont, random);
    if (def) return def;
  }
  throw new Error('Не вдалося згенерувати континент');
}
