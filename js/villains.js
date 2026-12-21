// Лиходії та їхні замки. На кожному континенті — OPTIONS.castlesPerContinent замки, у кожному лиходій із військом.
// Контракт на лиходія береться в місті (один за раз); без контракту штурм заборонено; для штурму потрібна облогова зброя.
// Переможений лиходій дає гроші за контракт і частину старої карти (згодом відкриє шостий континент).
import { OPTIONS } from './config.js';
import { CONTINENTS, continentOf } from './continents.js';
import { armyOfLoad } from './enemies.js';
import { freeTiles } from './chests.js';
import { cityAt } from './map.js';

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

export const castleAt = (map, x, y) => map.castles?.find((c) => c.x === x && c.y === y) ?? null;

// Розставляє замки на континенті: на рівнині, подалі від міст і героя, не впритул одне до одного.
export function placeCastles(map, random = Math.random) {
  map.castles = [];
  const villains = VILLAINS.filter((v) => v.continent === (map.index ?? 0));
  const far = (p, list, r) => list.every((o) => Math.max(Math.abs(o.x - p.x), Math.abs(o.y - p.y)) >= r);
  for (const v of villains) {
    const spots = freeTiles(map, null).filter((p) => map.tiles[p.y * map.width + p.x] === 'grass'
      && far(p, map.cities, 5) && far(p, [map.start], 6) && far(p, map.castles, 6) && !cityAt(map, p.x, p.y));
    const pool = spots.length ? spots : freeTiles(map, null);
    if (!pool.length) break;
    const p = pool[Math.floor(random() * pool.length)];
    const maxTier = Math.min(6, continentOf(map).maxTier + 1);
    map.castles.push({ x: p.x, y: p.y, villain: v.id, army: armyOfLoad(villainLoad(v), random, maxTier, 5), captured: false });
  }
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
