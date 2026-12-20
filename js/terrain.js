// Типи місцевості. Логіка (прохідність) окремо від вигляду (колір/малюнок).
export const TERRAIN = {
  grass:    { id: 'grass',    name: 'Рівнина', passable: true,  color: '#5e9c45' },
  sand:     { id: 'sand',     name: 'Пісок',   passable: true,  color: '#d8c27a' },
  forest:   { id: 'forest',   name: 'Ліс',     passable: true,  color: '#3f7a35' },
  mountain: { id: 'mountain', name: 'Гори',    passable: false, color: '#8a8378' },
  water:    { id: 'water',    name: 'Вода',    passable: false, color: '#2f5f9e' },
};

// Символи для опису карт текстом.
export const TERRAIN_BY_CHAR = {
  '.': TERRAIN.grass,
  ',': TERRAIN.sand,
  'T': TERRAIN.forest,
  '^': TERRAIN.mountain,
  '~': TERRAIN.water,
};
