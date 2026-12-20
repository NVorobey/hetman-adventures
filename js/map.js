// Карта світу: клітинки, місцевість, міста.
import { TERRAIN, TERRAIN_BY_CHAR } from './terrain.js';

// Створює карту з текстового опису (див. js/maps/test-map.js).
export function createMapFromRows(def) {
  const height = def.rows.length;
  const width = Math.max(...def.rows.map((r) => r.length));
  const tiles = new Array(width * height);
  const cities = [];
  let start = { x: Math.floor(width / 2), y: Math.floor(height / 2) };

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const ch = def.rows[y][x] ?? '~';
      if (ch === 'C') {
        const name = def.cityNames?.[cities.length] ?? `Місто ${cities.length + 1}`;
        cities.push({ id: cities.length, name, x, y });
        tiles[y * width + x] = TERRAIN.grass.id;
      } else if (ch === 'H') {
        start = { x, y };
        tiles[y * width + x] = TERRAIN.grass.id;
      } else {
        const t = TERRAIN_BY_CHAR[ch];
        if (!t) console.warn(`Невідомий символ карти "${ch}" у (${x}, ${y})`);
        tiles[y * width + x] = (t ?? TERRAIN.water).id;
      }
    }
  }

  // Місто на березі: поруч (по сторонах) є вода. Знадобиться для кораблів.
  for (const c of cities) {
    c.coast = null;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = c.x + dx, ny = c.y + dy;
      if (nx >= 0 && ny >= 0 && nx < width && ny < height && tiles[ny * width + nx] === TERRAIN.water.id) {
        c.coast = { dx, dy };
        break;
      }
    }
  }

  return { name: def.name, width, height, tiles, cities, start };
}

export function inBounds(map, x, y) {
  return x >= 0 && y >= 0 && x < map.width && y < map.height;
}

// Повертає опис місцевості (об'єкт з TERRAIN) або null за межами карти.
export function terrainAt(map, x, y) {
  if (!inBounds(map, x, y)) return null;
  return TERRAIN[map.tiles[y * map.width + x]];
}

export function cityAt(map, x, y) {
  return map.cities.find((c) => c.x === x && c.y === y) ?? null;
}

export function isPassable(map, x, y) {
  const t = terrainAt(map, x, y);
  return !!t && t.passable;
}
