// Армія героя: до OPTIONS.maxSquads загонів [{ troop, count }].
// Ліміт за авторитетом: сума (вага × кількість) по ВСІХ загонах ≤ авторитет героя.
import { OPTIONS } from './config.js';
import { TROOP_BY_ID, troopWeight } from './troops.js';

export function armyLoad(army) {
  return army.reduce((a, u) => a + troopWeight(u.troop) * u.count, 0);
}

// Скільки солдатів цього типу можна найняти зараз і що саме обмежує.
export function hireLimit({ army, economy, hero }, troopId, stock) {
  const t = TROOP_BY_ID[troopId];
  const hasSquad = army.some((u) => u.troop === troopId);
  const limits = {
    stock,
    gold: Math.floor(economy.gold / t.price),
    authority: Math.floor(Math.max(0, hero.authority - armyLoad(army)) / troopWeight(troopId)),
    slots: hasSquad || army.length < OPTIONS.maxSquads ? Infinity : 0,
  };
  const max = Math.max(0, Math.min(...Object.values(limits)));
  const by = Object.entries(limits).find(([, v]) => v === max)?.[0] ?? null;
  return { max, by, limits };
}

// Наймає n солдатів (n уже перевірено через hireLimit). Повертає вартість.
export function hire({ army, economy }, dwelling, n) {
  const t = TROOP_BY_ID[dwelling.troop];
  const cost = t.price * n;
  economy.gold -= cost;
  dwelling.stock -= n;
  const squad = army.find((u) => u.troop === t.id);
  if (squad) squad.count += n; else army.push({ troop: t.id, count: n });
  return cost;
}

export function dismiss(army, troopId) {
  const i = army.findIndex((u) => u.troop === troopId);
  if (i >= 0) army.splice(i, 1);
}
