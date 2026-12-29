// Пасхалка: на клітинці OPTIONS.portalTile кожного континенту, якщо зайти на неї з півдня, перед героєм відкривається портал у приймальню.
// Чергова питає номер бригади, далі Рудий Артилерист питає своє ім'я; хто вгадав обидва, до того він приєднується.
// Тут лише правила; вікна відкриває main.js, малюнки кімнат — reception.js.
import { OPTIONS } from './config.js';
import { isPortalTile } from './map.js';
import { ARTILLERIST } from './troops.js';
import { addTroops } from './army.js';

// Чи служить уже Рудий Артилерист у героя — в армії або в гарнізоні захопленого замку.
export function hasArtillerist({ army, world }) {
  const here = (list) => list.some((u) => u.troop === ARTILLERIST.id && u.count > 0);
  return here(army) || world.continents.some((m) => m.castles.some((c) => here(c.army)));
}

// Він один, тож портал відкривається, лише доки його немає (якщо розпустили — можна покликати знову).
// step — останній крок героя { dx, dy }: рахується лише крок рівно з півдня на північ.
export const portalOpensAt = (state, x, y, step) => isPortalTile(x, y) && step?.dx === 0 && step.dy === -1 && !hasArtillerist(state);

// Номер із введеного тексту («28», « 28 », «28-ма») або null, якщо номера там немає.
export function parseNumber(text) {
  const m = /^\s*(\d{1,6})(?!\d)/.exec(text);
  return m ? Number(m[1]) : null;
}
export const isBrigade = (n) => n === OPTIONS.portalAnswer;

// Ім'я без зайвих пробілів або null, якщо поле порожнє.
export const parseName = (text) => text.trim().replace(/\s+/g, ' ') || null;
// Великі й малі літери, пробіли та розділові знаки не мають значення. Кирилицею — повне ім'я або коротке (латинську i,
// схожу на українську, теж приймаємо), латинкою — транслітерація чи англійське написання.
const letters = (name) => name.toLowerCase().replace(/[^\p{L}]/gu, '');
const cyrillic = (name) => letters(name).replaceAll('i', 'і');
export const isName = (name) => [OPTIONS.portalName, OPTIONS.portalNickname].some((n) => cyrillic(n) === cyrillic(name))
  || OPTIONS.portalNameLatin.test(letters(name));

// Рудий Артилерист стає до війська. Повертає його загін { troop, count, inBattle }.
export const joinArtillerist = (state) => addTroops(state.army, ARTILLERIST.id, 1);
