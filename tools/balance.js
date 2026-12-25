// Перевірка балансу: сотні боїв «комп'ютер проти комп'ютера» (див. js/battle/odds.js).
// Працює і в браузері (tools/balance.html), і в Node: node tools/balance.js [континент 1–6] [боїв]
import { estimateOdds } from '../js/battle/odds.js';
import { CONTINENTS, continentOf } from '../js/continents.js';
import { TROOP_BY_ID, troopWeight } from '../js/troops.js';
import { armyLoadOf, armyValue, describeArmy } from '../js/enemies.js';
import { VILLAINS, FINAL_VILLAIN, garrisonOf, occupantArmy, villainLoad } from '../js/villains.js';
import { createContinent } from '../js/world.js';
import { OPTIONS } from '../js/config.js';

// Армія героя: 5 найсильніших військ континенту, кожного — скільки дозволяє авторитет.
export function heroArmy(index, authority) {
  const troops = [...CONTINENTS[index].troops].sort((a, b) => troopWeight(b) - troopWeight(a)).slice(0, OPTIONS.battleSquads);
  return troops.map((troop) => ({ troop, count: Math.max(0, Math.floor(authority / troopWeight(troop))) })).filter((u) => u.count > 0);
}

export const armyText = (army) => army.map((u) => `${TROOP_BY_ID[u.troop].name} ${u.count}`).join(', ');

// Цілі на континенті: вороги на карті (свіжа генерація), замки лиходіїв, розбійники ×2/×4/×8, Темний Гетьман.
export function targetsOf(index) {
  const map = createContinent(index, 84000);
  const out = map.enemies.map((e) => e.army).sort((a, b) => armyLoadOf(a) - armyLoadOf(b))
    .map((army, i) => ({ kind: 'Ворог на карті', name: `№${i + 1}`, army }));
  const villains = index === FINAL_VILLAIN.continent ? [FINAL_VILLAIN] : VILLAINS.filter((v) => v.continent === index);
  for (const v of villains) out.push({ kind: v.final ? 'Темний замок' : 'Замок', name: v.name, army: garrisonOf({ index }, v.id) });
  if (!villains[0]?.final) {
    const base = villainLoad(villains[villains.length - 1]);
    for (const m of [2, 4].filter((k) => k <= OPTIONS.occupantMaxMult)) out.push({ kind: 'Розбійники', name: `×${m} (від ${villains[villains.length - 1].name})`, army: occupantArmy({ index }, base * m) });
  }
  return out;
}

// Найменший авторитет, з яким шанс ≥ p (пошук по сітці авторитету).
export function authorityFor(index, enemy, p = 0.5, runs = 40) {
  let lo = 10, hi = 200000;
  if (estimateOdds(heroArmy(index, hi), enemy, false, runs) < p) return null;
  for (let i = 0; i < 14; i++) {
    const mid = Math.round(Math.sqrt(lo * hi));
    if (estimateOdds(heroArmy(index, mid), enemy, false, runs) >= p) hi = mid; else lo = mid;
    if (hi / lo < 1.08) break;
  }
  return hi;
}

// Повний звіт по континенту: для кожної цілі — сила, шанс з армією героя, потрібний авторитет.
export function report(index, authority, runs = 100, onRow = null) {
  const mine = heroArmy(index, authority);
  const rows = [];
  for (const t of targetsOf(index)) {
    const row = {
      ...t, load: armyLoadOf(t.army), value: armyValue(t.army), text: armyText(t.army),
      win: estimateOdds(mine, t.army, false, runs),
      need50: authorityFor(index, t.army, 0.5), need90: authorityFor(index, t.army, 0.9),
    };
    rows.push(row);
    onRow?.(row);
  }
  return { continent: CONTINENTS[index].name, authority, mine, mineText: armyText(mine), mineValue: armyValue(mine), rows };
}

// Node: друк у вигляді таблиці Markdown.
if (typeof process !== 'undefined' && process.argv?.[1]?.endsWith('balance.js')) {
  const idx = (Number(process.argv[2]) || 1) - 1, runs = Number(process.argv[3]) || 60;
  const auth = Number(process.argv[4]) || 100;
  const r = report(idx, auth, runs);
  console.log(`## ${r.continent} — армія героя з авторитетом ${auth}: ${r.mineText} (вартість ${r.mineValue})\n`);
  console.log('| Ціль | Сила | Склад | Шанс | Авторитет для 50% | для 90% | Ціна армії для 50% |\n|---|---|---|---|---|---|---|');
  for (const w of r.rows) console.log(`| ${w.kind} ${w.name} | ${w.load} | ${w.text} | ${Math.round(w.win * 100)}% | ${w.need50 ?? '—'} | ${w.need90 ?? '—'} | ${w.need50 ? armyValue(heroArmy(idx, w.need50)) : '—'} |`);
}
