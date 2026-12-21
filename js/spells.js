// Чари героя. Два типи: на марші (по карті) і в бою (згодом). Чари купуються в містах і одноразові.
// Сила чар може залежати від магічної сили героя (hero.magic).
import { OPTIONS } from './config.js';

const dist = (e, hero) => Math.max(Math.abs(e.x - hero.x), Math.abs(e.y - hero.y));

export const SPELLS = [
  { id: 'hurricane', name: 'Ураган', type: 'march', price: 500,
    text: 'зносить ворожі загони з сусідніх клітинок (замість них десь з\'являються нові)' },
  { id: 'attention', name: 'Струнко', type: 'march', price: 300,
    text: 'вороги в радіусі 2 завмирають і припиняють переслідування' },
];
export const SPELL_BY_ID = Object.fromEntries(SPELLS.map((s) => [s.id, s]));
export const emptySpells = () => Object.fromEntries(SPELLS.map((s) => [s.id, 0]));

// Ураган завжди діє на сусідні клітинки.
export const hurricaneRadius = () => 1;

// Ураган: прибирає ворогів у радіусі. Повертає знесених ворогів (порожній список — нікого поруч).
export function castHurricane(state) {
  const { map, hero } = state;
  const r = hurricaneRadius(hero);
  const blown = map.enemies.filter((e) => dist(e, hero) <= r);
  map.enemies = map.enemies.filter((e) => !blown.includes(e));
  state.spells.hurricane--;
  return blown;
}

// Радіус дії чар (для перевірки «чи є кого зачарувати»).
export const spellRadius = (id) => (id === 'hurricane' ? hurricaneRadius() : OPTIONS.attentionRadius);
export const enemiesInRadius = (state, id) => state.map.enemies.filter((e) => dist(e, state.hero) <= spellRadius(id));

// «Струнко»: скільки дій героя вороги стоять завмерлі (залежить від магічної сили).
export const attentionTurns = (hero) => OPTIONS.attentionTurns + Math.floor(hero.magic / OPTIONS.attentionMagicPerTurn);

// «Струнко»: вороги в радіусі завмирають (не переслідують і не нападають) на attentionTurns дій.
export function castAttention(state) {
  const frozen = enemiesInRadius(state, 'attention');
  const turns = attentionTurns(state.hero);
  // +1: сама дія чар теж забирає годину (і один «тік» заморожування).
  for (const e of frozen) { e.chasing = false; e.chaseTurns = 0; e.frozen = turns + 1; }
  state.spells.attention--;
  return frozen;
}

// Випадкові чари на марші (знахідка у скрині).
export function randomMarchSpell(random = Math.random) {
  const list = SPELLS.filter((s) => s.type === 'march');
  return list[Math.floor(random() * list.length)];
}

export function buySpell(state, id) {
  const s = SPELL_BY_ID[id];
  if (state.economy.gold < s.price) return false;
  state.economy.gold -= s.price;
  state.spells[id]++;
  return true;
}
