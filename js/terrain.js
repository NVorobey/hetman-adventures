// Типи місцевості. Логіка (прохідність, вартість кроку) окремо від вигляду (колір/малюнок).
// moveCost — скільки одиниць часу забирає крок НА цю клітинку (рівнина = 1).
// Час у грі ще не рахується; значення для пустелі — припущення, уточнити грою.
export const TERRAIN = {
  grass:    { id: 'grass',    name: 'Рівнина', passable: true,  moveCost: 1, color: '#5e9c45' },
  sand:     { id: 'sand',     name: 'Берег',   passable: true,  moveCost: 1, color: '#d8c27a' },
  desert:   { id: 'desert',   name: 'Пустеля', passable: true,  moveCost: 2, color: '#e3b867' },
  bridge:   { id: 'bridge',   name: 'Міст',    passable: true,  moveCost: 1, color: '#9a6a3c' },
  forest:   { id: 'forest',   name: 'Ліс',     passable: false, color: '#3f7a35' },
  mountain: { id: 'mountain', name: 'Гори',    passable: false, color: '#8a8378' },
  water:    { id: 'water',    name: 'Вода',    passable: false, color: '#2f5f9e' },
};

// Символи для опису карт текстом.
export const TERRAIN_BY_CHAR = {
  '.': TERRAIN.grass,
  ',': TERRAIN.sand,
  ':': TERRAIN.desert,
  '=': TERRAIN.bridge,
  'T': TERRAIN.forest,
  '^': TERRAIN.mountain,
  '~': TERRAIN.water,
};
