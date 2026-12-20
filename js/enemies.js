// Ворожі загони на карті (поки нерухомі). Сила зростає з відстанню від старту героя.
import { OPTIONS } from './config.js';
import { TROOPS, TROOP_BY_ID, troopWeight } from './troops.js';
import { freeTiles } from './chests.js';

export function enemyAt(map, x, y) {
  return map.enemies.find((e) => e.x === x && e.y === y) ?? null;
}

export function armyLoadOf(army) {
  return army.reduce((a, u) => a + troopWeight(u.troop) * u.count, 0);
}

export function armyValue(army) {
  return army.reduce((a, u) => a + (TROOP_BY_ID[u.troop]?.price ?? 0) * u.count, 0);
}

// Приблизна кількість словами (як в оригіналі — точно не видно).
export function sizeWord(n) {
  if (n < 10) return 'жменька';
  if (n < 50) return 'загін';
  if (n < 100) return 'зграя';
  if (n < 500) return 'орда';
  return 'легіон';
}

export function describeArmy(army) {
  return army.map((u) => `${TROOP_BY_ID[u.troop].name} — ${sizeWord(u.count)}`).join(', ');
}

// Найсильніший загін — для підпису на карті.
export function leaderOf(enemy) {
  return enemy.army.reduce((a, u) => (TROOP_BY_ID[u.troop].tier > TROOP_BY_ID[a.troop].tier ? u : a));
}

function makeArmy(dist, random) {
  const maxTier = Math.min(6, 1 + Math.floor(dist / 7));
  const pool = TROOPS.filter((t) => t.tier <= maxTier && t.tier >= Math.max(1, maxTier - 2));
  const load = Math.round((OPTIONS.enemyBaseLoad + dist * OPTIONS.enemyLoadPerTile) * (0.7 + random() * 0.6));
  const squads = 1 + Math.floor(random() * 3);
  const army = [];
  for (let i = 0; i < squads; i++) {
    const t = pool[Math.floor(random() * pool.length)];
    const count = Math.max(1, Math.floor(load / squads / troopWeight(t.id)));
    const same = army.find((u) => u.troop === t.id);
    if (same) same.count += count; else army.push({ troop: t.id, count });
  }
  return army;
}

// Розставляє ворогів (не ближче ніж за 4 клітинки від героя).
export function placeEnemies(map, hero, random = Math.random) {
  map.enemies = [];
  const spots = freeTiles(map, hero).filter((p) => Math.max(Math.abs(p.x - hero.x), Math.abs(p.y - hero.y)) >= 4);
  for (let i = 0; i < OPTIONS.startEnemies && spots.length; i++) {
    const p = spots.splice(Math.floor(random() * spots.length), 1)[0];
    const dist = Math.hypot(p.x - map.start.x, p.y - map.start.y);
    map.enemies.push({ id: i, x: p.x, y: p.y, army: makeArmy(dist, random) });
  }
}
