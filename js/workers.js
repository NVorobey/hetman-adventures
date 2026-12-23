// Робітники: 4 типи, наймаються в містах. 1 робітник = 1 клітинка роботи, після чого зникає.
// Утримання не потребують. Запас — у кожному місті окремо для кожного типу.
import { OPTIONS } from './config.js';
import { TERRAIN } from './terrain.js';
import { inBounds, cityAt, castleCovering, isTeleport } from './map.js';
import { chestAt } from './chests.js';

// from — на якій місцевості працюють, to — що отримуємо.
export const WORKERS = [
  { id: 'bridger', name: 'Мостобуди', price: 300, verb: 'збудувати міст', from: { water: 'bridge', desert: 'sandBridge' } },
  { id: 'lumberjack', name: 'Лісоруби', price: 200, verb: 'вирубати ліс', from: { forest: 'grass' } },
  { id: 'digger', name: 'Землекопи', price: 400, verb: 'прокопати канал', from: { grass: 'water' } },
  { id: 'mason', name: 'Каменярі', price: 600, verb: 'знести гору', from: { mountain: 'grass' } },
];
export const WORKER_BY_ID = Object.fromEntries(WORKERS.map((w) => [w.id, w]));

const rnd = (random, [a, b]) => a + Math.floor(random() * (b - a + 1));
export const emptyWorkers = () => Object.fromEntries(WORKERS.map((w) => [w.id, 0]));

// Початковий запас робітників у містах.
export function initCityWorkers(map, random = Math.random) {
  for (const c of map.cities) {
    c.workers = Object.fromEntries(WORKERS.map((w) => [w.id, rnd(random, OPTIONS.cityWorkersStart)]));
  }
}

// Кінець тижня: випадкове місто поповнюється робітниками кожного типу на +1…+10.
export function weeklyWorkers(map, random = Math.random) {
  if (!map.cities.length) return null;
  const c = map.cities[Math.floor(random() * map.cities.length)];
  const added = {};
  for (const w of WORKERS) { added[w.id] = rnd(random, OPTIONS.cityWorkersWeekly); c.workers[w.id] += added[w.id]; }
  return { city: c.name, added };
}

export function hireWorkers(city, economy, heroWorkers, id, n) {
  const w = WORKER_BY_ID[id];
  n = Math.min(n, city.workers[id], Math.floor(economy.gold / w.price));
  if (n <= 0) return 0;
  city.workers[id] -= n;
  heroWorkers[id] += n;
  economy.gold -= n * w.price;
  return n;
}

// Яку роботу можна зробити на клітинці (x, y). Повертає { worker, to } або { reason }.
export function jobAt(map, x, y, heroWorkers, hero, ship = null) {
  if (!inBounds(map, x, y)) return { reason: 'край карти' };
  const tile = map.tiles[y * map.width + x];
  const w = WORKERS.find((k) => k.from[tile]);
  if (!w) return { reason: TERRAIN[tile].name.toLowerCase() };
  if (cityAt(map, x, y) || chestAt(map, x, y) || map.dwellings.some((d) => d.x === x && d.y === y)
    || castleCovering(map, x, y) || isTeleport(map, x, y)
    || map.enemies.some((e) => e.x === x && e.y === y) || (hero.x === x && hero.y === y) || (ship && ship.x === x && ship.y === y)) {
    return { reason: 'зайнято' };
  }
  if (!heroWorkers[w.id]) return { worker: w, reason: `немає: ${w.name.toLowerCase()}` };
  return { worker: w, to: w.from[tile] };
}


// Міст лягає в напрямку від героя: герой над/під клітинкою — міст вздовж (вертикальний), збоку — поперек.
// Навскіс — продовжує сусідній вертикальний міст, якщо він є над або під клітинкою, інакше поперек.
export function doJob(map, x, y, heroWorkers, job, hero = null) {
  let to = job.to;
  if (hero && (to === 'bridge' || to === 'sandBridge')) {
    const dx = x - hero.x, dy = y - hero.y;
    const at = (ax, ay) => (inBounds(map, ax, ay) ? map.tiles[ay * map.width + ax] : null);
    const vNear = [at(x, y - 1), at(x, y + 1)].some((t) => t === 'bridgeV' || t === 'sandBridgeV');
    if ((dx === 0 && dy !== 0) || (dx !== 0 && dy !== 0 && vNear)) to += 'V';
  }
  map.tiles[y * map.width + x] = to;
  heroWorkers[job.worker.id]--;
}
