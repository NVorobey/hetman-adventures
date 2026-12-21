// Пірамідки-телепорти: кам'яні, на кожному континенті OPTIONS.teleportPairs пар. Ступив на одну —
// можна миттєво (за 1 год) перенестися до парної. Пари далеко одна від одної; часто ведуть туди,
// куди пішки не дійти (за ліс, гори).
import { OPTIONS } from './config.js';
import { freeTiles } from './chests.js';

export const PAIR_COLORS = ['#4fc3f7', '#b388ff', '#69f0ae', '#ffb74d'];
export const PAIR_NAMES = ['блакитною', 'фіолетовою', 'зеленою', 'помаранчевою']; // «з … руною»

export const teleportAt = (map, x, y) => map.teleports?.find((t) => t.x === x && t.y === y) ?? null;
export const partnerOf = (map, tp) => map.teleports.find((t) => t.pair === tp.pair && t !== tp) ?? null;

export function placeTeleports(map, random = Math.random) {
  map.teleports = [];
  const pick = (list) => list[Math.floor(random() * list.length)];
  const dist = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
  const ok = (p) => map.tiles[p.y * map.width + p.x] === 'grass'
    && map.cities.every((c) => dist(c, p) >= 3) && map.teleports.every((t) => dist(t, p) >= 6);
  for (let pair = 0; pair < OPTIONS.teleportPairs; pair++) {
    const free = freeTiles(map, null).filter(ok);
    if (free.length < 2) break;
    const a = pick(free);
    const far = free.filter((p) => dist(p, a) >= OPTIONS.teleportMinDistance);
    const b = pick(far.length ? far : free.filter((p) => p !== a));
    map.teleports.push({ x: a.x, y: a.y, pair }, { x: b.x, y: b.y, pair });
  }
}
