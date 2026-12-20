// Типи військ. Назви — власні, робочі.
// price — ціна найму одного солдата (грошинки). Утримання за тиждень = OPTIONS.upkeepPercent % від ціни.
// Значення попередні, для балансу.
// Характеристики для бою й ціни найму додамо разом з армією та боєм.
// Скільки солдатів уміщує пірамідка — див. DWELLING_MAX_BY_TIER (від 10000 найслабших до 100 найсильніших).
export const TROOPS = [
  { id: 'peasants',   name: 'Селяни',        tier: 1, price: 20 },
  { id: 'militia',    name: 'Ополченці',     tier: 1, price: 30 },
  { id: 'archers',    name: 'Лучники',       tier: 2, price: 70 },
  { id: 'cossacks',   name: 'Козаки',        tier: 2, price: 90 },
  { id: 'dwarves',    name: 'Гноми',         tier: 2, price: 80 },
  { id: 'elves',      name: 'Ельфи',         tier: 3, price: 200 },
  { id: 'mavkas',     name: 'Мавки',         tier: 3, price: 250 },
  { id: 'wolfmen',    name: 'Вовкулаки',     tier: 3, price: 300 },
  { id: 'knights',    name: 'Лицарі',        tier: 4, price: 700 },
  { id: 'chuhaisters', name: 'Чугайстри',     tier: 4, price: 900 }, // лісовий велетень-дух з гуцульських легенд
  { id: 'centaurs',   name: 'Кентаври',      tier: 4, price: 800 },
  { id: 'trolls',     name: 'Тролі',         tier: 4, price: 1000 },
  { id: 'giants',     name: 'Велетні',       tier: 5, price: 2500 },
  { id: 'cyclopes',   name: 'Циклопи',       tier: 5, price: 3000 },
  { id: 'dragons',    name: 'Змії-горинищі', tier: 6, price: 6000 },
];

export const TROOP_BY_ID = Object.fromEntries(TROOPS.map((t) => [t.id, t]));

// Максимальний запас солдатів у пірамідці за рівнем війська (попередньо; згодом змінимо для цікавості).
export const DWELLING_MAX_BY_TIER = { 1: 10000, 2: 4000, 3: 1600, 4: 630, 5: 250, 6: 100 };

export function dwellingMax(troopId) {
  return DWELLING_MAX_BY_TIER[TROOP_BY_ID[troopId]?.tier] ?? 0;
}

// «Вага» солдата для ліміту авторитету: сума (вага × кількість) по всій армії ≤ авторитет.
export const WEIGHT_BY_TIER = { 1: 1, 2: 2, 3: 4, 4: 8, 5: 15, 6: 30 };

export function troopWeight(troopId) {
  return WEIGHT_BY_TIER[TROOP_BY_ID[troopId]?.tier] ?? 1;
}
