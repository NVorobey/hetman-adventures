// Чари «Дати військо» (на марші): гравець обирає військо, і загін приєднується до героя.
// Магічна сила визначає і вибір (що сильніша магія, то дальших континентів війська), і кількість:
// на магію × OPTIONS.spellTroopsGoldPerMagic грошинок за ціною найму, але не більше, ніж дозволяє авторитет.
import { OPTIONS } from './config.js';
import { CONTINENTS } from './continents.js';
import { TROOP_BY_ID } from './troops.js';
import { addTroops, authorityCap } from './army.js';

export const reinforceValue = (hero) => hero.magic * OPTIONS.spellTroopsGoldPerMagic;

// Яка магічна сила відкриває війська континенту: 10 — першого, 15 — другого, 20 — третього…
export const magicForContinent = (index) => OPTIONS.startMagic + index * OPTIONS.spellTroopsMagicStep;

// Наступний ще не відкритий континент: { continent, magic } або null.
export function nextReinforce(hero) {
  const i = CONTINENTS.findIndex((_, k) => k > 0 && hero.magic < magicForContinent(k));
  return i < 0 ? null : { continent: i, magic: magicForContinent(i) };
}

// Усі доступні війська: [{ troop, continent, want, count }] — want дає магія, count — скільки з них дозволяє авторитет.
// Військо, що водиться на кількох континентах, — один раз (за першим із них).
export function reinforceOptions({ hero, army }) {
  const seen = new Set(), out = [];
  CONTINENTS.forEach((c, continent) => {
    if (continent > 0 && hero.magic < magicForContinent(continent)) return;
    for (const troop of c.troops) {
      if (seen.has(troop)) continue;
      seen.add(troop);
      const want = Math.max(1, Math.floor(reinforceValue(hero) / TROOP_BY_ID[troop].price));
      const room = authorityCap(hero, troop) - (army.find((u) => u.troop === troop)?.count ?? 0);
      out.push({ troop, continent, want, count: Math.max(0, Math.min(want, room)) });
    }
  });
  return out;
}

// Витрачає чари й додає обраний загін. Повертає { troop, count, inBattle } або null.
export function castReinforce(state, troop) {
  const o = reinforceOptions(state).find((x) => x.troop === troop);
  if (!state.spells.troops || !o?.count) return null;
  state.spells.troops--;
  return { troop, count: o.count, inBattle: addTroops(state.army, troop, o.count).inBattle };
}
