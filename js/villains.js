// Лиходії та їхні замки. На кожному континенті — OPTIONS.castlesPerContinent замки, у кожному лиходій із військом.
// Контракт на лиходія береться в місті (один за раз); без контракту штурм заборонено; для штурму потрібна облогова зброя.
// Переможений лиходій дає гроші за контракт і частину старої карти (згодом відкриє шостий континент).
import { OPTIONS } from './config.js';
import { CONTINENTS, continentOf } from './continents.js';
import { armyOfLoad } from './enemies.js';
import { freeTiles } from './chests.js';
import { castleCovering } from './map.js';

// Імена власні. continent — індекс континенту, rank — 0…2 (чим більший, тим сильніший).
export const VILLAINS = [
  ['Отаман Різун', 'Відьмак Чорнобров', 'Пан Кривошия'],
  ['Болотяник Ряска', 'Пані Трясовиця', 'Мольфар Морок'],
  ['Хан Суховій', 'Курганний Князь', 'Степовий Упир'],
  ['Опришок Чорногор', 'Відьма Скелиця', 'Князь Камінь'],
  ['Пірат Солоний Вус', 'Морська Відьма Мара', 'Адмірал Глибина'],
].flatMap((names, continent) => names.map((name, rank) => ({ id: continent * 3 + rank, name, continent, rank })));
export const VILLAIN_BY_ID = Object.fromEntries(VILLAINS.map((v) => [v.id, v]));
export const MAP_PIECES = VILLAINS.length;

const mult = (v) => CONTINENTS[v.continent].enemyMult;
// Сила гарнізону й нагорода за контракт.
export const villainLoad = (v) => Math.round(OPTIONS.villainLoad[v.rank] * mult(v));
export const villainReward = (v) => Math.round(OPTIONS.villainReward[v.rank] * mult(v) / 100) * 100;

// Гарнізон замку: залежить лише від континенту й рангу лиходія (не від сили героя).
// П'ять загонів із військ континенту; найсильніший рівень, який дозволяє сила.
export function garrisonOf(map, villainId, random = Math.random) {
  return armyOfLoad(villainLoad(VILLAIN_BY_ID[villainId]), random, 6, 5, continentOf(map).troops);
}

export const castleAt = castleCovering; // замок — 3 клітинки в ряд, брама посередині

// Розставляє замки на континенті: 3 вільні клітинки рівнини в ряд, подалі від міст і героя, не впритул одне до одного.
// Під брамою (знизу) — прохідна клітинка, щоб до замку можна було підійти.
export function placeCastles(map, random = Math.random) {
  map.castles = [];
  const villains = VILLAINS.filter((v) => v.continent === (map.index ?? 0));
  const far = (p, list, r) => list.every((o) => Math.max(Math.abs(o.x - p.x), Math.abs(o.y - p.y)) >= r);
  for (const v of villains) {
    const free = freeTiles(map, null);
    const key = new Set(free.filter((p) => map.tiles[p.y * map.width + p.x] === 'grass').map((p) => `${p.x},${p.y}`));
    const fits = (p) => key.has(`${p.x - 1},${p.y}`) && key.has(`${p.x},${p.y}`) && key.has(`${p.x + 1},${p.y}`)
      && key.has(`${p.x},${p.y + 1}`);
    const spots = free.filter((p) => fits(p) && far(p, map.cities, 5) && far(p, [map.start], 6) && far(p, map.castles, 7));
    const pool = spots.length ? spots : free.filter(fits);
    if (!pool.length) break;
    const p = pool[Math.floor(random() * pool.length)];
    map.castles.push({ x: p.x, y: p.y, villain: v.id, army: garrisonOf(map, v.id, random), captured: false });
  }
}

// Збереження, де замок займав 1 клітинку: якщо бічні клітинки не рівнина — переставляємо замки
// (стан лиходіїв — гарнізон, полон — зберігається).
export function fixCastleFootprint(map, random = Math.random) {
  const grass = (x, y) => map.tiles[y * map.width + x] === 'grass';
  if (!map.castles?.some((c) => !grass(c.x - 1, c.y) || !grass(c.x + 1, c.y))) return;
  const old = Object.fromEntries(map.castles.map((c) => [c.villain, c]));
  map.castles = [];
  placeCastles(map, random);
  for (const c of map.castles) if (old[c.villain]) { c.army = old[c.villain].army; c.captured = old[c.villain].captured; }
}

// Замок лиходія (на будь-якому континенті світу).
export function castleOf(world, villainId) {
  for (const [i, m] of world.continents.entries()) {
    const c = m.castles?.find((k) => k.villain === villainId);
    if (c) return { continent: i, castle: c };
  }
  return null;
}

// Контракти, які пропонує місто: ще не переможені лиходії цього континенту.
export function offeredContracts(state) {
  return (state.map.castles ?? []).filter((c) => !c.captured).map((c) => VILLAIN_BY_ID[c.villain]);
}
