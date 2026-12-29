// Світ: кілька континентів. Активний лише той, де зараз герой (state.world.current, state.map);
// на інших час «стоїть»: вороги, скрині й чарівники оживають, коли герой туди повертається.
import { OPTIONS } from './config.js';
import { createMapFromRows } from './map.js';
import { TEST_MAP } from './maps/test-map.js';
import { CONTINENTS } from './continents.js';
import { generateContinent } from './mapgen.js';
import { initCityWorkers } from './workers.js';
import { initMarkets } from './trade.js';
import { initCitySpells } from './spells.js';
import { initChests, freeTiles } from './chests.js';
import { initScrolls } from './scrolls.js';
import { placeEnemies } from './enemies.js';
import { pierOf } from './ship.js';
import { placeCastles } from './villains.js';
import { portalReachable } from './portal.js';
import { placeTeleports } from './teleports.js';

// Новий континент з усім вмістом. test — перший континент береться з ручної тестової карти.
export function createContinent(index, hoursLeft, test = false, random = Math.random) {
  for (;;) {
    const map = buildContinent(index, hoursLeft, test, random);
    if (CONTINENTS[index].dark && !map.castles.length) continue; // без Темного замку гру не пройти — генеруємо ще раз
    if ((index === 0 && test) || portalReachable(map)) return map; // дорогу до порталу міг перекрити замок
  }
}

function buildContinent(index, hoursLeft, test, random) {
  const def = index === 0 && test ? TEST_MAP : generateContinent(CONTINENTS[index], random);
  const map = createMapFromRows(def);
  map.index = index;
  placeCastles(map, random);
  placeTeleports(map, random);
  const at = { ...map.start };
  initCityWorkers(map);
  initMarkets(map);
  initCitySpells(map, random);
  initChests(map, at, hoursLeft, random);
  initScrolls(map, hoursLeft, random);
  placeEnemies(map, at, [], random);
  return map;
}

export function createWorld(hoursLeft, test = false) {
  return { current: 0, continents: CONTINENTS.map((_, i) => createContinent(i, hoursLeft, test)) };
}

// Старі збереження (один континент) — догенеровуємо решту.
export function completeWorld(world, hoursLeft) {
  for (let i = world.continents.length; i < CONTINENTS.length; i++) world.continents.push(createContinent(i, hoursLeft));
}

// Герой повертається на континент: таймери, що «прострочились», поки його не було, зсуваємо,
// щоб не спрацювали всі разом; погоня й заморожування скидаються; сувої з'являтимуться заново.
function wakeContinent(map, hoursLeft) {
  if (map.nextChestAt > hoursLeft) map.nextChestAt = hoursLeft - OPTIONS.chestEveryHours[0];
  map.nextWizardAt = null; // wizards.js призначить заново
  map.wizards = [];
  initScrolls(map, hoursLeft);
  for (const e of map.enemies) { e.chasing = false; e.chaseTurns = 0; e.frozen = 0; }
}

// Переносить героя на континент index у клітинку pos. Побувавши на континенті, герой має його карту.
export function enterContinent(state, index, pos) {
  const { hero, world } = state;
  if (world.current !== index) {
    world.current = index;
    state.map = world.continents[index];
    wakeContinent(state.map, state.clock.hoursLeft);
  }
  if (!hero.maps.includes(index)) hero.maps.push(index);
  hero.x = pos.x; hero.y = pos.y; hero.anim = null; hero.onShip = false;
}

// Випадкове вільне місце на континенті.
export function randomSpot(map, random = Math.random) {
  const spots = freeTiles(map, null);
  return spots.length ? spots[Math.floor(random() * spots.length)] : { ...map.start };
}

// Портові міста континенту (біля води) — туди припливає корабель.
export const portsOf = (map) => map.cities.filter((c) => pierOf(c));
