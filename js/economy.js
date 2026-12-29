// Гроші героя: тижнева зарплата та утримання військ.
import { OPTIONS } from './config.js';
import { TROOP_BY_ID } from './troops.js';

export function createEconomy() {
  return { gold: OPTIONS.startGold, salary: OPTIONS.baseSalary };
}

// Армія: [{ troop: id, count }]. Утримання загону = upkeepPercent % від вартості найму всіх його солдатів
// (округлення вгору, щоб невеликий загін не був безкоштовним).
export function upkeepLines(army) {
  return army
    .filter((u) => u.count > 0)
    .map((u) => {
      const t = TROOP_BY_ID[u.troop];
      const price = t?.price ?? 0;
      const value = price * u.count;
      return {
        troop: u.troop, name: t?.name ?? u.troop, count: u.count, price, value,
        total: t?.free ? 0 : Math.ceil(value * OPTIONS.upkeepPercent / 100),
      };
    });
}

// Кінець тижня: нараховує зарплату, по черзі платить кожному загону.
// Загін, якому не вистачило грошей на повне утримання, іде з армії (гроші за нього не списуються).
// Змінює economy і army. Повертає звіт.
export function settleWeek(economy, army) {
  const before = economy.gold;
  const income = economy.salary;
  let gold = before + income;
  const lines = upkeepLines(army);
  const left = [];
  for (const l of lines) {
    if (l.total <= gold) { gold -= l.total; l.paid = true; } else { l.paid = false; left.push(l); }
  }
  const leftIds = new Set(left.map((l) => l.troop));
  for (let i = army.length - 1; i >= 0; i--) if (leftIds.has(army[i].troop)) army.splice(i, 1);
  economy.gold = gold;
  const paid = lines.filter((l) => l.paid).reduce((a, l) => a + l.total, 0);
  return { before, income, lines, paid, left, after: gold };
}

export function formatMoney(n) {
  return n.toLocaleString('uk-UA');
}
