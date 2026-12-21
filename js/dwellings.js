// Пірамідки для найму військ. stock — скільки солдатів зараз можна найняти.
// Тип війська визначається випадково, коли герой уперше бачить пірамідку,
// і далі не змінюється (зберігається разом з картою).
import { TROOPS, TROOP_BY_ID, dwellingMax } from './troops.js';
import { isExplored } from './map.js';
import { continentOf } from './continents.js';

export function dwellingAt(map, x, y) {
  return map.dwellings.find((d) => d.x === x && d.y === y) ?? null;
}

// Призначає тип усім щойно відкритим пірамідкам. Повертає список знайдених зараз.
export function discoverDwellings(map, random = Math.random) {
  const found = [];
  const pool = TROOPS.filter((t) => continentOf(map).troops.includes(t.id)); // лише війська цього континенту
  for (const d of map.dwellings) {
    if (d.troop === null && isExplored(map, d.x, d.y)) {
      d.troop = pool[Math.floor(random() * pool.length)].id;
      d.stock = dwellingMax(d.troop); // знайдена пірамідка повна
      found.push(d);
    }
  }
  return found;
}

export function troopName(dwelling) {
  return TROOP_BY_ID[dwelling.troop]?.name ?? '???';
}

// Кінець тижня: випадково обирається тип військ (з військ поточного континенту), усі пірамідки з ним наповнюються до максимуму.
// Повертає { troop, name, refilled } — refilled: скільки знайдених героєм пірамідок поповнено.
export function weeklyRefill(map, random = Math.random) {
  const pool = TROOPS.filter((t) => continentOf(map).troops.includes(t.id)); // тип тижня — з військ континенту
  const t = pool[Math.floor(random() * pool.length)];
  let refilled = 0;
  for (const d of map.dwellings) {
    if (d.troop === t.id) { d.stock = dwellingMax(t.id); refilled++; }
  }
  return { troop: t.id, name: t.name, refilled };
}
