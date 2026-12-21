// Чари героя. Два типи: на марші (по карті) і в бою (згодом). Чари купуються в містах і одноразові.
// Сила чар залежить від магічної сили героя (hero.magic).
import { OPTIONS } from './config.js';

export const SPELLS = [
  { id: 'hurricane', name: 'Ураган', type: 'march', price: 500,
    text: 'зносить ворожі загони з сусідніх клітинок (замість них десь з\'являються нові)' },
];
export const SPELL_BY_ID = Object.fromEntries(SPELLS.map((s) => [s.id, s]));
export const emptySpells = () => Object.fromEntries(SPELLS.map((s) => [s.id, 0]));

// Радіус урагану: 1 (сусідні клітинки), +1 за кожні OPTIONS.hurricaneMagicPerRadius магічної сили.
export const hurricaneRadius = (hero) => 1 + Math.floor(hero.magic / OPTIONS.hurricaneMagicPerRadius);

// Ураган: прибирає ворогів у радіусі. Повертає знесених ворогів (порожній список — нікого поруч).
export function castHurricane(state) {
  const { map, hero } = state;
  const r = hurricaneRadius(hero);
  const blown = map.enemies.filter((e) => Math.max(Math.abs(e.x - hero.x), Math.abs(e.y - hero.y)) <= r);
  map.enemies = map.enemies.filter((e) => !blown.includes(e));
  state.spells.hurricane--;
  return blown;
}

export function buySpell(state, id) {
  const s = SPELL_BY_ID[id];
  if (state.economy.gold < s.price) return false;
  state.economy.gold -= s.price;
  state.spells[id]++;
  return true;
}
