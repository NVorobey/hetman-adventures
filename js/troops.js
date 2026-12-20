// Типи військ. Поки лише назви та рівень (для майбутнього балансу);
// характеристики й ціни додамо разом з армією та боєм. Назви — власні, робочі.
export const TROOPS = [
  { id: 'peasants',   name: 'Селяни',        tier: 1 },
  { id: 'militia',    name: 'Ополченці',     tier: 1 },
  { id: 'archers',    name: 'Лучники',       tier: 2 },
  { id: 'cossacks',   name: 'Козаки',        tier: 2 },
  { id: 'dwarves',    name: 'Гноми',         tier: 2 },
  { id: 'elves',      name: 'Ельфи',         tier: 3 },
  { id: 'mavkas',     name: 'Мавки',         tier: 3 },
  { id: 'wolfmen',    name: 'Вовкулаки',     tier: 3 },
  { id: 'knights',    name: 'Лицарі',        tier: 4 },
  { id: 'centaurs',   name: 'Кентаври',      tier: 4 },
  { id: 'trolls',     name: 'Тролі',         tier: 4 },
  { id: 'giants',     name: 'Велетні',       tier: 5 },
  { id: 'cyclopes',   name: 'Циклопи',       tier: 5 },
  { id: 'dragons',    name: 'Змії-горинищі', tier: 6 },
];

export const TROOP_BY_ID = Object.fromEntries(TROOPS.map((t) => [t.id, t]));
