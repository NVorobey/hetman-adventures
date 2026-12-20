// Типи військ. Назви — власні, робочі.
// upkeep — утримання одного солдата за тиждень (у грошинках). Значення попередні, для балансу.
// Характеристики для бою й ціни найму додамо разом з армією та боєм.
// Скільки солдатів уміщує пірамідка — див. DWELLING_MAX_BY_TIER (від 10000 найслабших до 100 найсильніших).
export const TROOPS = [
  { id: 'peasants',   name: 'Селяни',        tier: 1, upkeep: 1 },
  { id: 'militia',    name: 'Ополченці',     tier: 1, upkeep: 1 },
  { id: 'archers',    name: 'Лучники',       tier: 2, upkeep: 3 },
  { id: 'cossacks',   name: 'Козаки',        tier: 2, upkeep: 3 },
  { id: 'dwarves',    name: 'Гноми',         tier: 2, upkeep: 3 },
  { id: 'elves',      name: 'Ельфи',         tier: 3, upkeep: 6 },
  { id: 'mavkas',     name: 'Мавки',         tier: 3, upkeep: 6 },
  { id: 'wolfmen',    name: 'Вовкулаки',     tier: 3, upkeep: 6 },
  { id: 'knights',    name: 'Лицарі',        tier: 4, upkeep: 15 },
  { id: 'centaurs',   name: 'Кентаври',      tier: 4, upkeep: 15 },
  { id: 'trolls',     name: 'Тролі',         tier: 4, upkeep: 15 },
  { id: 'giants',     name: 'Велетні',       tier: 5, upkeep: 40 },
  { id: 'cyclopes',   name: 'Циклопи',       tier: 5, upkeep: 40 },
  { id: 'dragons',    name: 'Змії-горинищі', tier: 6, upkeep: 100 },
];

export const TROOP_BY_ID = Object.fromEntries(TROOPS.map((t) => [t.id, t]));

// Максимальний запас солдатів у пірамідці за рівнем війська (попередньо; згодом змінимо для цікавості).
export const DWELLING_MAX_BY_TIER = { 1: 10000, 2: 4000, 3: 1600, 4: 630, 5: 250, 6: 100 };

export function dwellingMax(troopId) {
  return DWELLING_MAX_BY_TIER[TROOP_BY_ID[troopId]?.tier] ?? 0;
}
