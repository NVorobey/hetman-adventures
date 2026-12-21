// Корабель: орендується в місті біля води. Герой сідає на нього, ступивши на його клітинку,
// пливе водою й висаджується, ступивши на прохідну землю (корабель лишається біля берега).
import { OPTIONS } from './config.js';
import { inBounds } from './map.js';

// Клітинка води біля причалу міста (null — місто не на березі).
export function pierOf(city) {
  return city.coast ? { x: city.x + city.coast.dx, y: city.y + city.coast.dy } : null;
}

export const shipAt = (ship, x, y) => !!ship && ship.x === x && ship.y === y;

// Корабель, якщо він на поточному континенті (інакше null). ship.continent — індекс континенту.
export const localShip = (state) => (state.ship && (state.ship.continent ?? 0) === state.world.current ? state.ship : null);

// Що можна зробити з кораблем у цьому місті: 'none' | 'rent' | 'here' | 'call'.
export function shipOption(state, city) {
  const pier = pierOf(city);
  if (!pier) return 'none';
  if (!state.ship) return 'rent';
  if (shipAt(localShip(state), pier.x, pier.y)) return 'here';
  return 'call';
}

// Оренда або повернення корабля до причалу. Повертає true, якщо вдалося.
export function rentOrCallShip(state, city) {
  const pier = pierOf(city);
  const opt = shipOption(state, city);
  if ((opt !== 'rent' && opt !== 'call') || state.economy.gold < OPTIONS.shipPrice) return false;
  state.economy.gold -= OPTIONS.shipPrice;
  state.ship = { x: pier.x, y: pier.y, continent: state.world.current };
  return true;
}

// Здати орендований корабель (у будь-якому місті біля води, де б корабель не стояв): повертається застава.
export function returnShip(state) {
  if (!state.ship || state.hero.onShip) return false;
  state.ship = null;
  state.economy.gold += OPTIONS.shipRefund;
  return true;
}

export const isWater = (map, x, y) => inBounds(map, x, y) && map.tiles[y * map.width + x] === 'water';
