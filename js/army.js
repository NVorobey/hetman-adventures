// Армія героя: загони [{ troop, count, inBattle }] — кількість типів не обмежена.
// На поле бою виходять до OPTIONS.battleSquads загонів (inBattle = true), решта — запас.
// Ліміт за авторитетом — для кожного виду військ окремо: вага × кількість загону ≤ авторитет героя.
import { OPTIONS } from './config.js';
import { TROOP_BY_ID, troopWeight } from './troops.js';

export function armyLoad(army) {
  return army.reduce((a, u) => a + troopWeight(u.troop) * u.count, 0);
}

// Скільки солдатів цього виду може бути в загоні за поточного авторитету.
export function authorityCap(hero, troopId) {
  const cap = Math.floor(hero.authority / troopWeight(troopId));
  return TROOP_BY_ID[troopId]?.single ? Math.max(1, cap) : cap; // воїн-одинак слухається героя за будь-якого авторитету
}

// Скільки солдатів цього типу можна найняти зараз і що саме обмежує.
export function hireLimit({ army, economy, hero }, troopId, stock) {
  const t = TROOP_BY_ID[troopId];
  const limits = {
    stock,
    gold: Math.floor(economy.gold / t.price),
    authority: Math.max(0, authorityCap(hero, troopId) - (army.find((u) => u.troop === troopId)?.count ?? 0)),
  };
  const max = Math.max(0, Math.min(...Object.values(limits)));
  const by = Object.entries(limits).find(([, v]) => v === max)?.[0] ?? null;
  return { max, by, limits };
}

// Додає солдатів до загону (або створює новий) і повертає загін.
// Новий загін іде в бойовий склад, якщо там є місце, інакше — у запас.
export function addTroops(army, troop, count) {
  let squad = army.find((u) => u.troop === troop);
  if (squad) squad.count += count;
  else army.push(squad = { troop, count, inBattle: battleCount(army) < OPTIONS.battleSquads });
  return squad;
}

// Наймає n солдатів (n уже перевірено через hireLimit). Повертає вартість.
export function hire({ army, economy }, dwelling, n) {
  const t = TROOP_BY_ID[dwelling.troop];
  const cost = t.price * n;
  economy.gold -= cost;
  dwelling.stock -= n;
  addTroops(army, t.id, n);
  return cost;
}

export function dismiss(army, troopId) {
  const i = army.findIndex((u) => u.troop === troopId);
  if (i >= 0) army.splice(i, 1);
}

export function battleCount(army) {
  return army.filter((u) => u.inBattle).length;
}

// Перемикає загін між боєм і запасом. Повертає false, якщо бойовий склад уже повний.
export function toggleBattle(army, troopId) {
  const u = army.find((x) => x.troop === troopId);
  if (!u) return false;
  if (!u.inBattle && battleCount(army) >= OPTIONS.battleSquads) return false;
  u.inBattle = !u.inBattle;
  return true;
}

// Якщо в бою вільне місце (загін пішов/розпущено) — підтягуємо загони із запасу.
export function fillBattle(army) {
  for (const u of army) if (!u.inBattle && battleCount(army) < OPTIONS.battleSquads) u.inBattle = true;
}

// Гарнізон захопленого замку: castle.army = [{ troop, count }], до OPTIONS.garrisonSquads загонів.
// Загін переходить цілим; однакові війська зливаються. Утримання за гарнізон не платиться.
export function canGarrison(castle, troopId) {
  return castle.army.some((u) => u.troop === troopId) || castle.army.length < OPTIONS.garrisonSquads;
}

export function leaveInCastle(army, castle, troopId) {
  const i = army.findIndex((u) => u.troop === troopId);
  if (i < 0 || !canGarrison(castle, troopId)) return false;
  const [u] = army.splice(i, 1);
  const g = castle.army.find((x) => x.troop === troopId);
  if (g) g.count += u.count; else castle.army.push({ troop: troopId, count: u.count });
  fillBattle(army);
  return true;
}

export function takeFromCastle(army, castle, troopId) {
  const i = castle.army.findIndex((u) => u.troop === troopId);
  if (i < 0) return false;
  const [g] = castle.army.splice(i, 1);
  addTroops(army, troopId, g.count);
  return true;
}
