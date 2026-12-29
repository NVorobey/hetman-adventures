// Чари переходу (на марші): «Перехід до міста» і «Перехід до замку». Переносять героя до міста чи замку
// поточного континенту, який він уже бачив (не в тумані). На інший континент чари не переносять.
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

// Куди можна перейти: [{ city | castle, spot: { x, y } | null, here }]. here — герой уже там.
export function gateTargets(state, id) {
  const { map, hero } = state;
  if (id === 'towngate') {
    return map.cities.filter((c) => isExplored(map, c.x, c.y))
      .map((city) => ({ city, spot: { x: city.x, y: city.y }, here: dist(city, hero) === 0 }));
  }
  return (map.castles ?? []).filter((c) => castleSeen(map, c)).map((castle) => ({
    castle,
    spot: spotAtCastle(map, castle),
    here: Math.abs(hero.x - castle.x) <= 2 && Math.abs(hero.y - castle.y) <= 1,
  }));
}

// Витрачає чари й переносить героя. Корабель, якщо герой був на ньому, лишається на місці.
export function castGate(state, id, target) {
  if (!state.spells[id] || !target.spot || target.here) return false;
  state.spells[id]--;
  enterContinent(state, state.world.current, target.spot);
  return true;
}
