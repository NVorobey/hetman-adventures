// Пасхалка: на клітинці OPTIONS.portalTile кожного континенту, якщо зайти на неї з півдня, перед героєм відкривається портал у приймальню.
// Черговий питає номер бригади, далі Рудий Артилерист питає своє ім'я; хто вгадав обидва, до того він приєднується.
// Тут лише правила; вікна відкриває main.js, малюнки кімнат — reception.js.
import { OPTIONS } from './config.js';
import { isPortalTile, isPassable, castleCovering } from './map.js';
import { ARTILLERIST } from './troops.js';
import { addTroops } from './army.js';

// Чи служить уже Рудий Артилерист у героя — в армії або в гарнізоні захопленого замку.
export function hasArtillerist({ army, world }) {
  const here = (list) => list.some((u) => u.troop === ARTILLERIST.id && u.count > 0);
  return here(army) || world.continents.some((m) => m.castles.some((c) => here(c.army)));
}

// Він один, тож портал відкривається, лише доки його немає (розпустили чи не заплатили — можна покликати знову).
// step — останній крок героя { dx, dy }: рахується лише крок рівно з півдня на північ.
export const portalOpensAt = (state, x, y, step) => isPortalTile(x, y) && step?.dx === 0 && step.dy === -1 && !hasArtillerist(state);

// Чи дійде герой пішки від старту до порталу з півдня. Гори й воду враховує генератор (mapgen.js),
// але замок, поставлений у вузькому проході, може перекрити дорогу — тоді world.js генерує континент ще раз.
export function portalReachable(map) {
  const [px, py] = OPTIONS.portalTile, seen = new Set(), stack = [[map.start.x, map.start.y]];
  while (stack.length) {
    const [x, y] = stack.pop(), k = y * map.width + x;
    if (seen.has(k) || !isPassable(map, x, y) || castleCovering(map, x, y)) continue;
    if (x === px && y === py + 1) return isPassable(map, px, py) && !castleCovering(map, px, py);
    seen.add(k);
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) if ((dx || dy) && !(x + dx === px && y + dy === py)) stack.push([x + dx, y + dy]);
  }
  return false;
}

// Номер із введеного тексту («28», « 28 », «28-ма») або null, якщо номера там немає.
export function parseNumber(text) {
  const m = /^\s*(\d{1,6})(?!\d)/.exec(text);
  return m ? Number(m[1]) : null;
}
export const isBrigade = (n) => n === OPTIONS.portalAnswer;

// Ім'я без зайвих пробілів або null, якщо поле порожнє.
export const parseName = (text) => text.trim().replace(/\s+/g, ' ') || null;
// Великі й малі літери не розрізняємо; латинську i, схожу на українську, теж приймаємо.
const plain = (name) => name.toLowerCase().replaceAll('i', 'і').replace(/[^а-яіїєґ]/g, '');
export const isName = (name) => plain(name) === plain(OPTIONS.portalName);

// Рудий Артилерист стає до війська. Повертає його загін { troop, count, inBattle }.
export const joinArtillerist = (state) => addTroops(state.army, ARTILLERIST.id, 1);
