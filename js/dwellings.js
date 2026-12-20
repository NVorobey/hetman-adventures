// Пірамідки для найму військ.
// Тип війська визначається випадково, коли герой уперше бачить пірамідку,
// і далі не змінюється (зберігається разом з картою).
import { TROOPS, TROOP_BY_ID } from './troops.js';
import { isExplored } from './map.js';

export function dwellingAt(map, x, y) {
  return map.dwellings.find((d) => d.x === x && d.y === y) ?? null;
}

// Призначає тип усім щойно відкритим пірамідкам. Повертає список знайдених зараз.
export function discoverDwellings(map, random = Math.random) {
  const found = [];
  for (const d of map.dwellings) {
    if (d.troop === null && isExplored(map, d.x, d.y)) {
      d.troop = TROOPS[Math.floor(random() * TROOPS.length)].id;
      found.push(d);
    }
  }
  return found;
}

export function troopName(dwelling) {
  return TROOP_BY_ID[dwelling.troop]?.name ?? '???';
}
