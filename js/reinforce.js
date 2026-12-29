// Чари «Дати військо» (на марші): до героя приєднується загін випадкового війська поточного континенту.
// Скільки — на магічну силу × OPTIONS.spellTroopsGoldPerMagic грошинок за ціною найму, але не більше, ніж дозволяє авторитет.
import { OPTIONS } from './config.js';
import { continentOf } from './continents.js';
import { TROOP_BY_ID } from './troops.js';
import { addTroops, authorityCap } from './army.js';

export const reinforceValue = (hero) => hero.magic * OPTIONS.spellTroopsGoldPerMagic;

// Хто може прийти: [{ troop, count, share }] — share: яка частка підмоги вміщується в авторитет (1 — уся).
function candidates({ map, hero, army }) {
  return continentOf(map).troops.map((troop) => {
    const want = Math.max(1, Math.floor(reinforceValue(hero) / TROOP_BY_ID[troop].price));
    const room = authorityCap(hero, troop) - (army.find((u) => u.troop === troop)?.count ?? 0);
    const count = Math.max(0, Math.min(want, room));
    return { troop, count, share: count / want };
  }).filter((c) => c.count > 0);
}

// Повертає { troop, count, inBattle } або null (авторитет не дозволяє нікого — чари не витрачаються).
export function castReinforce(state, random = Math.random) {
  const all = candidates(state);
  if (!state.spells.troops || !all.length) return null;
  // Навмання серед тих, кого авторитет дозволяє взяти хоча б половину; немає таких — хто вміщується найповніше.
  const good = all.filter((c) => c.share >= 0.5);
  const { troop, count } = good.length ? good[Math.floor(random() * good.length)] : all.sort((a, b) => b.share - a.share)[0];
  state.spells.troops--;
  const squad = addTroops(state.army, troop, count);
  return { troop, count, inBattle: squad.inBattle };
}
