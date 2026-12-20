// Гроші героя: тижнева зарплата та утримання військ.
import { OPTIONS } from './config.js';
import { TROOP_BY_ID } from './troops.js';

export function createEconomy() {
  return { gold: OPTIONS.startGold, salary: OPTIONS.baseSalary };
}

// Армія: [{ troop: id, count }]. Утримання по кожному загону.
export function upkeepLines(army) {
  return army
    .filter((u) => u.count > 0)
    .map((u) => {
      const t = TROOP_BY_ID[u.troop];
      const per = t?.upkeep ?? 0;
      return { troop: u.troop, name: t?.name ?? u.troop, count: u.count, per, total: per * u.count };
    });
}

// Кінець тижня: нараховує зарплату, списує утримання. Повертає звіт.
export function settleWeek(economy, army) {
  const lines = upkeepLines(army);
  const upkeep = lines.reduce((a, l) => a + l.total, 0);
  const before = economy.gold;
  const income = economy.salary;
  const available = before + income;
  const paid = Math.min(upkeep, available); // у мінус не йдемо
  economy.gold = available - paid;
  return { before, income, lines, upkeep, paid, unpaid: upkeep - paid, after: economy.gold };
}

export function formatMoney(n) {
  return n.toLocaleString('uk-UA');
}
