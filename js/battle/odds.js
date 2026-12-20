// Оцінка шансів на перемогу: N пробних боїв, у яких за обидві сторони грає комп'ютер.
// Це лише прикидка (гравець зазвичай грає краще за комп'ютер).
import { createBattle, aiAct } from './engine.js';

export function estimateOdds(mine, enemy, enemyAttacks = false, runs = 200, random = Math.random) {
  let wins = 0;
  for (let i = 0; i < runs; i++) {
    const b = enemyAttacks ? createBattle(enemy, mine, 'B', random) : createBattle(mine, enemy, 'A', random);
    for (let n = 0; !b.over && n < 2000; n++) aiAct(b);
    if (b.over && b.over.winner === b.playerSide) wins++;
  }
  return wins / runs;
}

// Словами (точні числа ворога герой не знає, тож і шанс — приблизний).
export function oddsWord(p) {
  if (p >= 0.95) return 'перемога майже напевно';
  if (p >= 0.75) return 'великі';
  if (p >= 0.5) return 'кращі за ворожі';
  if (p >= 0.25) return 'гірші за ворожі';
  if (p >= 0.05) return 'малі';
  return 'майже жодних';
}
