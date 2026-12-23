// Ворожі загони на карті (поки нерухомі). Сила зростає з відстанню від старту героя.
import { OPTIONS } from './config.js';
import { TROOPS, TROOP_BY_ID, troopWeight } from './troops.js';
import { freeTiles, chestAt } from './chests.js';
import { CONTINENTS, continentOf } from './continents.js';
import { isPassable, terrainAt, cityAt, castleCovering, isTeleport } from './map.js';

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
  return army.map((u) => (TROOP_BY_ID[u.troop].single ? TROOP_BY_ID[u.troop].name : `${TROOP_BY_ID[u.troop].name} — ${sizeWord(u.count)}`)).join(', ');
}

// Найсильніший загін — для підпису на карті.
export function leaderOf(enemy) {
  return enemy.army.reduce((a, u) => (TROOP_BY_ID[u.troop].tier > TROOP_BY_ID[a.troop].tier ? u : a));
}

// Військо заданої сили (load — сума вага × кількість). Рівень військ — з тих, що дають хоча б ~4 солдати на загін.
// squads — скільки загонів (за замовчуванням випадково 1–3); allowed — лише ці війська (війська континенту).
export function armyOfLoad(load, random, maxTier = 6, squads = 1 + Math.floor(random() * 3), allowed = null) {
  const base = allowed ? TROOPS.filter((t) => allowed.includes(t.id)) : TROOPS;
  const fit = base.filter((t) => t.tier <= maxTier && troopWeight(t.id) * 4 * squads <= load);
  const top = fit.length ? Math.max(...fit.map((t) => t.tier)) : Math.min(...base.map((t) => t.tier));
  let pool = base.filter((t) => t.tier <= top && t.tier >= Math.max(1, top - 2));
  if (!pool.length) pool = base.filter((t) => t.tier <= top);
  const army = [];
  for (let i = 0; i < squads; i++) {
    const t = pool[Math.floor(random() * pool.length)];
    const count = Math.max(1, Math.floor(load / squads / troopWeight(t.id)));
    const same = army.find((u) => u.troop === t.id);
    if (same) same.count += count; else army.push({ troop: t.id, count });
  }
  return army;
}

// Військо ворога на карті: 4–5 різних загонів із військ континенту (від Миколи).
// Спершу — війська дозволеного рівня (вищі першими, у випадковому порядку), бракує — додаються найслабші з вищих рівнів.
export function mapArmyOfLoad(load, random, maxTier, allowed) {
  const n = OPTIONS.enemySquads[0] + Math.floor(random() * (OPTIONS.enemySquads[1] - OPTIONS.enemySquads[0] + 1));
  const base = TROOPS.filter((t) => allowed.includes(t.id));
  const ok = base.filter((t) => t.tier <= maxTier).map((t) => [t, t.tier + random()]).sort((a, b) => b[1] - a[1]).map(([t]) => t);
  const extra = base.filter((t) => t.tier > maxTier).sort((a, b) => a.tier - b.tier);
  const picked = [...ok, ...extra].slice(0, Math.min(n, base.length));
  return picked.map((t) => ({ troop: t.id, count: Math.max(1, Math.floor(load / picked.length / troopWeight(t.id))) }));
}

// Стартові вороги: сила й рівень військ — за відстанню від старту героя.
// На дальших континентах (cont.enemyMult) вороги сильніші.
function makeArmy(dist, random, cont = CONTINENTS[0]) {
  const maxTier = Math.min(6, 1 + Math.floor(dist / OPTIONS.enemyTierTiles) + Math.floor(cont.enemyMult / 2));
  const load = Math.round((OPTIONS.enemyBaseLoad + dist * OPTIONS.enemyLoadPerTile) * cont.enemyMult * OPTIONS.enemyMapMult * (0.7 + random() * 0.6));
  return mapArmyOfLoad(load, random, maxTier, cont.troops);
}

// Сила бойової частини армії героя (те, що вийде на поле).
export const playerPower = (army) => armyLoadOf(army.filter((u) => u.inBattle && u.count > 0));

// Новий ворожий загін у випадковому вільному місці (не ближче ніж за 4 клітинки від героя, не в пустелі).
// load задано — сила саме така; інакше — за відстанню від старту. Повертає ворога або null.
export function spawnEnemy(map, hero, random = Math.random, load = null) {
  const spots = freeTiles(map, hero).filter((p) => enemyCanStand(map, p.x, p.y)
    && Math.max(Math.abs(p.x - hero.x), Math.abs(p.y - hero.y)) >= 4);
  if (!spots.length) return null;
  const p = spots[Math.floor(random() * spots.length)];
  const dist = Math.hypot(p.x - map.start.x, p.y - map.start.y);
  const id = map.enemies.reduce((m, e) => Math.max(m, e.id + 1), 0);
  const army = load === null ? makeArmy(dist, random, continentOf(map)) : mapArmyOfLoad(Math.max(5, Math.round(load)), random, 6, continentOf(map).troops);
  const enemy = { id, x: p.x, y: p.y, army };
  map.enemies.push(enemy);
  return enemy;
}

// На карті завжди OPTIONS.startEnemies ворогів. Замість переможеного з'являється новий.
// Сила ворога визначається лише в момент появи і далі не змінюється:
//  • якщо на карті менше ніж OPTIONS.strongerEnemies ворогів, сильніших за бойову армію героя, —
//    новий буде сильнішим: сила героя × 1,2…1,6;
//  • інакше — (сила армії героя + сила переможеного) ÷ 2 × 0,9…1,4 (або за відстанню, якщо переможеного немає).
// Повертає кількість нових.
export function refillEnemies(map, hero, army, defeatedLoad = null, random = Math.random) {
  const P = playerPower(army);
  let n = 0;
  while (map.enemies.length < OPTIONS.startEnemies) {
    const stronger = map.enemies.filter((e) => armyLoadOf(e.army) > P).length;
    let load = null;
    if (P > 0 && stronger < OPTIONS.strongerEnemies) load = Math.ceil(P * (1.2 + random() * 0.4));
    else if (defeatedLoad !== null) load = (P + defeatedLoad) / 2 * (0.9 + random() * 0.5);
    if (!spawnEnemy(map, hero, random, load)) break;
    n++;
  }
  return n;
}

// Розставляє ворогів на новій карті.
export function placeEnemies(map, hero, army = [], random = Math.random) {
  map.enemies = [];
  refillEnemies(map, hero, army, null, random);
}

// --- Переслідування ---
// Ворог не ходить по пустелі (піску), не заходить у міста, пірамідки й на скрині.
// (Коли з'являться кораблі — не нападає на героя, що пливе.)
export function enemyCanStand(map, x, y) {
  if (!isPassable(map, x, y)) return false;
  if (terrainAt(map, x, y).slow) return false;
  if (cityAt(map, x, y) || chestAt(map, x, y)) return false;
  if (map.dwellings.some((d) => d.x === x && d.y === y)) return false;
  if (map.wizards?.some((w) => w.x === x && w.y === y)) return false;
  if (map.scrolls?.some((w) => w.x === x && w.y === y)) return false;
  if (castleCovering(map, x, y) || isTeleport(map, x, y)) return false;
  return true;
}

// Чи може ворог дістати героя на його клітинці (у місті чи в пустелі герой у безпеці).
export function heroReachable(map, hero) {
  return enemyCanStand(map, hero.x, hero.y) && !hero.onShip;
}

// Герой відмовився битися. Відмови рахуються в героя: після OPTIONS.enemyRefusalsToChase відмов підряд
// наступний ворог, від якого герой відступить, починає переслідування (лічильник скидається).
// Повертає true, якщо цей ворог щойно почав переслідувати.
export function refuseBattle(hero, enemy) {
  if (enemy.frozen > 0) return false; // завмерлий («Струнко») ворог не ображається й не женеться
  if ((hero.refusals ?? 0) >= OPTIONS.enemyRefusalsToChase) {
    hero.refusals = 0;
    enemy.chasing = true;
    enemy.chaseTurns = 0;
    return true;
  }
  hero.refusals = (hero.refusals ?? 0) + 1;
  return false;
}

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

// Наступний крок до героя (пошук шляху в ширину). null — шляху немає.
function stepToward(map, enemy, hero) {
  const W = map.width, idx = (x, y) => y * W + x;
  const from = new Int32Array(W * map.height).fill(-1);
  const start = idx(enemy.x, enemy.y);
  from[start] = start;
  const q = [start];
  for (let qi = 0; qi < q.length; qi++) {
    const c = q[qi], cx = c % W, cy = (c - cx) / W;
    for (const [dx, dy] of DIRS) {
      const nx = cx + dx, ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= map.height) continue;
      const n = idx(nx, ny);
      if (from[n] !== -1) continue;
      const isHero = nx === hero.x && ny === hero.y;
      if (!isHero && (!enemyCanStand(map, nx, ny) || enemyAt(map, nx, ny))) continue;
      from[n] = c;
      if (isHero) { // розмотуємо шлях до першого кроку
        let s = n;
        while (from[s] !== start) s = from[s];
        return { x: s % W, y: (s - (s % W)) / W };
      }
      q.push(n);
    }
  }
  return null;
}

// Ворожі переслідувачі роблять крок до героя (викликається за кожну дію героя).
// Нападає лише той, хто вже стояв поруч, коли герой закінчив дію (герой не відійшов або сам підійшов);
// хто лише щойно підтягнувся впритул — нападе наступного разу, якщо герой не втече.
// Тож від переслідувача з такою ж швидкістю можна відірватися, якщо йти геть.
// Повертає { attacker, gaveUp }: attacker — ворог, що дістав героя, gaveUp — ті, хто відстав.
export function moveChasers(map, hero) {
  const res = { attacker: null, gaveUp: [] };
  const near = (e) => Math.max(Math.abs(e.x - hero.x), Math.abs(e.y - hero.y)) <= 1;
  const reachable = heroReachable(map, hero);
  for (const e of map.enemies) {
    if (e.frozen > 0) { e.frozen--; continue; } // завмерлі («Струнко») стоять
    if (!e.chasing) continue;
    if (reachable) {
      if (near(e)) { if (!res.attacker) res.attacker = e; continue; }
      for (let i = 0; i < OPTIONS.enemyChaseSteps && !near(e); i++) {
        const s = stepToward(map, e, hero);
        if (!s || (s.x === hero.x && s.y === hero.y)) break;
        e.x = s.x; e.y = s.y;
      }
    }
    // Не наздогнав за OPTIONS.enemyChaseLimit кроків героя — відстає.
    e.chaseTurns = (e.chaseTurns ?? 0) + 1;
    if (e.chaseTurns >= OPTIONS.enemyChaseLimit) { e.chasing = false; e.chaseTurns = 0; res.gaveUp.push(e); }
  }
  return res;
}
