// Наслідки бою для героя: авторитет, гроші, втрати армії. Без графіки — легко тестувати.
import { OPTIONS } from '../config.js';
import { TROOP_BY_ID } from '../troops.js';
import { armyLoadOf, armyValue } from '../enemies.js';

// Зміна авторитету. M — потрібний авторитет моїх військ у бою, E — ворожих (на початку бою), r = E / M.
// authority — авторитет героя перед боєм.
// Перемога: + коеф × M × r (r не більше ×3) — чим сильніший ворог, тим більше.
//   Але не більше battleAuthorityMaxWin (500) за одну перемогу.
// Поразка: − authority × battleLossPercent % ÷ r — чим сильніший ворог, тим менше втрачаєте
//   (рівний ворог — 5%, удвічі сильніший — 2,5%, учетверо — 1,25%); відступ — удвічі більше.
//   Але не більше battleAuthorityMaxLossPercent % (10%) авторитету за бій. Мінімум ±1.
export function authorityDelta(result, M, E, authority) {
  const mult = OPTIONS.battleAuthorityMaxMult;
  const r = M > 0 ? E / M : mult;
  if (result === 'win') {
    const gain = Math.round(OPTIONS.battleAuthorityCoef * M * Math.min(r, mult));
    return Math.max(1, Math.min(gain, OPTIONS.battleAuthorityMaxWin));
  }
  const pct = (OPTIONS.battleLossPercent / Math.max(r, 1e-9)) * (result === 'retreat' ? 2 : 1);
  const loss = authority * Math.min(pct, OPTIONS.battleAuthorityMaxLossPercent) / 100;
  return -Math.max(1, Math.round(loss));
}

// Застосовує результат. mine — загони, що вийшли на поле [{troop,count}] (стан на початку),
// left — вони ж після бою; enemyStart / enemyLeft — ворог до і після.
// Повертає звіт для вікна результату.
export function applyOutcome(state, enemy, result, { mine, left, enemyStart, enemyLeft }) {
  const { army, hero, economy, map } = state;
  const M = armyLoadOf(mine), E = armyLoadOf(enemyStart);
  const delta = authorityDelta(result, M, E, hero.authority);
  const report = { result, delta, gold: 0, lost: [], gained: [], authorityBefore: hero.authority };
  hero.authority = Math.max(0, hero.authority + delta);

  const lose = (u, n) => {
    if (n < 0) { report.gained.push({ troop: u.troop, count: -n }); u.count -= n; return; } // регенерація: загін виріс у бою
    if (n === 0) return;
    report.lost.push({ troop: u.troop, count: n });
    u.count -= n;
  };
  const battleSquads = army.filter((u) => u.inBattle);
  if (result === 'win') {
    battleSquads.forEach((u) => lose(u, u.count - (left.find((s) => s.troop === u.troop)?.count ?? 0)));
    // Трофеї: 30% вартості ворога, але не менше за вартість власних загиблих військ.
    report.gold = Math.max(Math.round(armyValue(enemyStart) * OPTIONS.battleGoldPercent / 100), armyValue(report.lost));
    economy.gold += report.gold;
    if (map.enemies.includes(enemy)) map.enemies.splice(map.enemies.indexOf(enemy), 1);
  } else {
    if (result === 'lose') {
      battleSquads.forEach((u) => { if (!TROOP_BY_ID[u.troop].invulnerable) lose(u, u.count); }); // армія, що була в бою, гине
    } else {
      // Відступ: половина живих на полі й половина запасу.
      const share = OPTIONS.retreatLossShare;
      battleSquads.forEach((u) => {
        const alive = left.find((s) => s.troop === u.troop)?.count ?? 0;
        lose(u, u.count - alive + Math.floor(alive * share));
      });
      army.filter((u) => !u.inBattle).forEach((u) => lose(u, Math.floor(u.count * share)));
    }
    enemy.army = enemyLeft.filter((s) => s.count > 0);
    if (!enemy.army.length && map.enemies.includes(enemy)) map.enemies.splice(map.enemies.indexOf(enemy), 1);
  }
  for (let i = army.length - 1; i >= 0; i--) if (army[i].count <= 0) army.splice(i, 1);
  report.authorityAfter = hero.authority;
  return report;
}
