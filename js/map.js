// Карта світу: клітинки, місцевість, міста.
import { OPTIONS } from './config.js';
import { TERRAIN, TERRAIN_BY_CHAR, LEGACY_CHARS } from './terrain.js';

// Створює карту з текстового опису (див. js/maps/test-map.js).
export function createMapFromRows(def) {
  const height = def.rows.length;
  const width = Math.max(...def.rows.map((r) => r.length));
  const tiles = new Array(width * height);
  const cities = [];
  const dwellings = []; // пірамідки найму: { id, x, y, troop: null | id війська, stock }
  let start = { x: Math.floor(width / 2), y: Math.floor(height / 2) };

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const ch = def.rows[y][x] ?? '~';
      if (ch === 'C') {
        const name = def.cityNames?.[cities.length] ?? `Місто ${cities.length + 1}`;
        cities.push({ id: cities.length, name, x, y });
        tiles[y * width + x] = TERRAIN.grass.id;
      } else if (ch === 'P') {
        dwellings.push({ id: dwellings.length, x, y, troop: null, stock: 0 });
        tiles[y * width + x] = TERRAIN.grass.id;
      } else if (ch === 'H') {
        start = { x, y };
        tiles[y * width + x] = TERRAIN.grass.id;
      } else {
        const t = TERRAIN_BY_CHAR[LEGACY_CHARS[ch] ?? ch];
        if (!t) console.warn(`Невідомий символ карти "${ch}" у (${x}, ${y})`);
        tiles[y * width + x] = (t ?? TERRAIN.water).id;
      }
    }
  }

  const map0 = { width, height, tiles, cities };
  updateCoasts(map0);

  // Туман: 1 — клітинку вже бачили, 0 — ні. Частина стану гри (зберігатиметься).
  const explored = new Uint8Array(width * height);

  // chests — скрині { x, y }; nextChestAt — коли з'явиться наступна (див. chests.js).
  return { name: def.name, width, height, tiles, cities, dwellings, chests: [], nextChestAt: 0, enemies: [], wizards: [], nextWizardAt: null, start, explored };
}

export function inBounds(map, x, y) {
  return x >= 0 && y >= 0 && x < map.width && y < map.height;
}

// Повертає опис місцевості (об'єкт з TERRAIN) або null за межами карти.
export function terrainAt(map, x, y) {
  if (!inBounds(map, x, y)) return null;
  return TERRAIN[map.tiles[y * map.width + x]];
}

// Замок займає 3 клітинки в ряд: (x−1, y), (x, y) — брама, (x+1, y). Повертає замок, що накриває клітинку.
export function castleCovering(map, x, y) {
  return map.castles?.find((c) => c.y === y && Math.abs(c.x - x) <= 1) ?? null;
}

// Чи стоїть на клітинці пірамідка-телепорт (див. teleports.js).
export const isTeleport = (map, x, y) => !!map.teleports?.some((t) => t.x === x && t.y === y);

// Клітинка пасхалки з порталом (див. portal.js) — та сама на кожному континенті; нічого іншого на ній не з'являється.
// Клітинка на південь від неї теж без об'єктів (місцевість — будь-яка): портал відкривається, лише коли герой заходить звідти.
export const isPortalApproach = (x, y) => isPortalTile(x, y - 1);
export const isPortalTile = (x, y) => x === OPTIONS.portalTile[0] && y === OPTIONS.portalTile[1];

export function cityAt(map, x, y) {
  return map.cities.find((c) => c.x === x && c.y === y) ?? null;
}

export function isPassable(map, x, y) {
  const t = terrainAt(map, x, y);
  return !!t && t.passable;
}

// Відкриває квадрат клітинок навколо (x, y) з «радіусом» r (r = 2 → 5×5).
export function reveal(map, x, y, r) {
  for (let yy = y - r; yy <= y + r; yy++) {
    for (let xx = x - r; xx <= x + r; xx++) {
      if (inBounds(map, xx, yy)) map.explored[yy * map.width + xx] = 1;
    }
  }
}

export function isExplored(map, x, y) {
  return inBounds(map, x, y) && map.explored[y * map.width + x] === 1;
}

// Місто на березі: поруч є вода — там причал для корабля. Спершу сторони, потім діагоналі.
// Перераховується після змін ландшафту (канал землекопів, міст), тож причал з'являється й біля нової води.
const COAST_DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];
export function updateCoasts(map) {
  const { width, height, tiles } = map;
  for (const c of map.cities) {
    c.coast = null;
    for (const [dx, dy] of COAST_DIRS) {
      const nx = c.x + dx, ny = c.y + dy;
      if (nx >= 0 && ny >= 0 && nx < width && ny < height && tiles[ny * width + nx] === TERRAIN.water.id) {
        c.coast = { dx, dy };
        break;
      }
    }
  }
}
