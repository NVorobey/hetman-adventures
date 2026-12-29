// Чари переходу (на марші): «Перехід до міста» і «Перехід до замку». Переносять героя до міста чи замку
// на будь-якому континенті, якщо він це місце вже бачив (не в тумані).
import { isExplored } from './map.js';
import { freeTiles } from './chests.js';
import { castleSeen } from './villains.js';
import { enterContinent } from './world.js';

export const isGate = (id) => id === 'towngate' || id === 'castlegate';

const dist = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

// Вільна клітинка впритул до замку (він займає 3 клітинки): найкраще — під брамою. null — усе навколо зайнято.
function spotAtCastle(map, castle) {
  const gate = { x: castle.x, y: castle.y + 1 };
  const around = freeTiles(map, null).filter((p) => Math.abs(p.x - castle.x) <= 2 && Math.abs(p.y - castle.y) <= 1);
  const away = (p) => Math.hypot(p.x - gate.x, p.y - gate.y);
  return around.sort((a, b) => away(a) - away(b))[0] ?? null;
}

// Куди можна перейти: [{ continent, city | castle, spot: { x, y } | null, here }] — спершу поточний континент,
// далі решта за порядком. here — герой уже там.
export function gateTargets(state, id) {
  const { world, hero } = state;
  const order = world.continents.map((_, i) => i).sort((a, b) => (b === world.current) - (a === world.current) || a - b);
  return order.flatMap((continent) => {
    const map = world.continents[continent], local = continent === world.current;
    if (id === 'towngate') {
      return map.cities.filter((c) => isExplored(map, c.x, c.y))
        .map((city) => ({ continent, city, spot: { x: city.x, y: city.y }, here: local && dist(city, hero) === 0 }));
    }
    return (map.castles ?? []).filter((c) => castleSeen(map, c)).map((castle) => ({
      continent,
      castle,
      spot: spotAtCastle(map, castle),
      here: local && Math.abs(hero.x - castle.x) <= 2 && Math.abs(hero.y - castle.y) <= 1,
    }));
  });
}

// Витрачає чари й переносить героя (можливо, на інший континент). Корабель, якщо герой був на ньому, лишається на місці.
export function castGate(state, id, target) {
  if (!state.spells[id] || !target.spot || target.here) return false;
  state.spells[id]--;
  enterContinent(state, target.continent, target.spot);
  return true;
}
