// Наслідки бою для героя: авторитет, гроші, втрати армії. Без графіки — легко тестувати.
import { OPTIONS } from '../config.js';
import { armyLoadOf, armyValue } from '../enemies.js';

// Зміна авторитету. M — потрібний авторитет моїх військ у бою, E — ворожих (на початку бою).
// authority — авторитет героя перед боєм: утрата за один бій не більша за OPTIONS.battleAuthorityMaxLossPercent % від нього.
export function authorityDelta(result, M, E, authority = Infinity) {
  const k = OPTIONS.battleAuthorityCoef, mult = OPTIONS.battleAuthorityMaxMult;
  const r = M > 0 ? E / M : mult;
  if (result === 'win') return Math.max(1, Math.round(k * M * Math.min(r, mult)));
  const loss = Math.max(1, Math.round(k * M * Math.min(r > 0 ? 1 / r : mult, mult)));
  const full = result === 'retreat' ? 2 * loss : loss;
  const cap = Math.max(1, Math.floor(authority * OPTIONS.battleAuthorityMaxLossPercent / 100));
  return -Math.min(full, cap);
}

// Застосовує результат. mine — загони, що вийшли на поле [{troop,count}] (стан на початку),
// left — вони ж після бою; enemyStart / enemyLeft — ворог до і після.
// Повертає звіт для вікна результату.
export function applyOutcome(state, enemy, result, { mine, left, enemyStart, enemyLeft }) {
  const { army, hero, economy, map } = state;
  const M = armyLoadOf(mine), E = armyLoadOf(enemyStart);
  const delta = authorityDelta(result, M, E, hero.authority);
  const report = { result, delta, gold: 0, lost: [], authorityBefore: hero.authority };
  hero.authority = Math.max(0, hero.authority + delta);

  const lose = (u, n) => {
    if (n <= 0) return;
    report.lost.push({ troop: u.troop, count: n });
    u.count -= n;
  };
  const battleSquads = army.filter((u) => u.inBattle);
  if (result === 'win') {
    battleSquads.forEach((u) => lose(u, u.count - (left.find((s) => s.troop === u.troop)?.count ?? 0)));
    // Трофеї: 30% вартості ворога, але не менше за вартість власних загиблих військ.
    report.gold = Math.max(Math.round(armyValue(enemyStart) * OPTIONS.battleGoldPercent / 100), armyValue(report.lost));
    economy.gold += report.gold;
    map.enemies.splice(map.enemies.indexOf(enemy), 1);
  } else {
    if (result === 'lose') {
      battleSquads.forEach((u) => lose(u, u.count)); // армія, що була в бою, гине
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
    if (!enemy.army.length) map.enemies.splice(map.enemies.indexOf(enemy), 1);
  }
  for (let i = army.length - 1; i >= 0; i--) if (army[i].count <= 0) army.splice(i, 1);
  report.authorityAfter = hero.authority;
  return report;
}
