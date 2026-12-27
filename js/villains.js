// Лиходії та їхні замки. На кожному континенті — OPTIONS.castlesPerContinent замки, у кожному лиходій із військом.
// Контракт на лиходія береться в місті (один за раз); без контракту штурм заборонено; для штурму потрібна облогова зброя.
// Переможений лиходій дає гроші за контракт і частину старої карти (усі частини відкривають Темний континент — див. finale.js).
// Володар Темного замку (FINAL_VILLAIN) — окремо: контракт на нього не потрібен, частини карти не дає.
import { OPTIONS } from './config.js';
import { CONTINENTS, DARK_INDEX, continentOf } from './continents.js';
import { OVERLORD, troopWeight } from './troops.js';
import { armyOfLoad } from './enemies.js';
import { freeTiles } from './chests.js';
import { castleCovering } from './map.js';

// Імена власні. continent — індекс континенту, rank — 0…2 (чим більший, тим сильніший).
export const VILLAINS = [
  ['Отаман Різун', 'Відьмак Чорнобров', 'Пан Кривошия'],
  ['Болотяник Ряска', 'Пані Трясовиця', 'Мольфар Морок'],
  ['Хан Суховій', 'Курганний Князь', 'Степовий Упир'],
  ['Опришок Чорногор', 'Відьма Скелиця', 'Князь Камінь'],
  ['Пірат Солоний Вус', 'Морська Відьма Мара', 'Адмірал Глибина'],
].flatMap((names, continent) => names.map((name, rank) => ({ id: continent * 3 + rank, name, continent, rank })));
export const FINAL_VILLAIN = { id: VILLAINS.length, name: OVERLORD.name, continent: DARK_INDEX, rank: 0, final: true };
export const VILLAIN_BY_ID = Object.fromEntries([...VILLAINS, FINAL_VILLAIN].map((v) => [v.id, v]));
export const MAP_PIECES = VILLAINS.length;

const mult = (v) => CONTINENTS[v.continent].enemyMult;
// Сила гарнізону й нагорода за контракт.
export const villainLoad = (v) => Math.round(OPTIONS.villainLoad[v.rank] * mult(v));
export const villainReward = (v) => v.final ? OPTIONS.finalReward : Math.round(OPTIONS.villainReward[v.rank] * mult(v) / 100) * 100;

// Гарнізон замку: залежить лише від континенту й рангу лиходія (не від сили героя).
// П'ять загонів із військ континенту; найсильніший рівень, який дозволяє сила.
// Темний замок: сам володар і чотири загони охорони порівну.
const FINAL_GUARD = ['dragons', 'cyclopes', 'giants', 'trolls'];
function finalGarrison() {
  const load = OPTIONS.finalGuardLoad / FINAL_GUARD.length;
  return [{ troop: OVERLORD.id, count: 1 }, ...FINAL_GUARD.map((troop) => ({ troop, count: Math.round(load / troopWeight(troop)) }))];
}
export function garrisonOf(map, villainId, random = Math.random) {
  if (VILLAIN_BY_ID[villainId].final) return finalGarrison();
  return armyOfLoad(villainLoad(VILLAIN_BY_ID[villainId]), random, 6, 5, continentOf(map).troops);
}

export const castleAt = castleCovering; // замок — 3 клітинки в ряд, брама посередині

// Розставляє замки на континенті: 3 вільні клітинки рівнини в ряд, подалі від міст і героя, не впритул одне до одного.
// Під брамою (знизу) — прохідна клітинка, щоб до замку можна було підійти.
export function placeCastles(map, random = Math.random) {
  map.castles = [];
  const villains = Object.values(VILLAIN_BY_ID).filter((v) => v.continent === (map.index ?? 0));
  const far = (p, list, r) => list.every((o) => Math.max(Math.abs(o.x - p.x), Math.abs(o.y - p.y)) >= r);
  for (const v of villains) {
    const free = freeTiles(map, null);
    const key = new Set(free.filter((p) => map.tiles[p.y * map.width + p.x] === 'grass').map((p) => `${p.x},${p.y}`));
    const fits = (p) => key.has(`${p.x - 1},${p.y}`) && key.has(`${p.x},${p.y}`) && key.has(`${p.x + 1},${p.y}`)
      && key.has(`${p.x},${p.y + 1}`);
    const spots = free.filter((p) => fits(p) && far(p, map.cities, 5) && far(p, [map.start], 6) && far(p, map.castles, 7));
    let pool = spots.length ? spots : free.filter(fits);
    if (v.final) { // Темний замок — у найдальшій від старту чверті придатних місць
      const away = (p) => Math.hypot(p.x - map.start.x, p.y - map.start.y);
      pool = pool.sort((a, b) => away(b) - away(a)).slice(0, Math.ceil(pool.length / 4));
    }
    if (!pool.length) break;
    const p = pool[Math.floor(random() * pool.length)];
    map.castles.push({ x: p.x, y: p.y, villain: v.id, army: garrisonOf(map, v.id, random), captured: false });
  }
}

// Збереження, де замок займав 1 клітинку: якщо бічні клітинки не рівнина — переставляємо замки
// (стан лиходіїв — гарнізон, полон — зберігається).
export function fixCastleFootprint(map, random = Math.random) {
  const grass = (x, y) => map.tiles[y * map.width + x] === 'grass';
  if (!map.castles?.some((c) => !grass(c.x - 1, c.y) || !grass(c.x + 1, c.y))) return;
  const old = Object.fromEntries(map.castles.map((c) => [c.villain, c]));
  map.castles = [];
  placeCastles(map, random);
  for (const c of map.castles) if (old[c.villain]) { c.army = old[c.villain].army; c.captured = old[c.villain].captured; }
}

// Замок лиходія (на будь-якому континенті світу).
export function castleOf(world, villainId) {
  for (const [i, m] of world.continents.entries()) {
    const c = m.castles?.find((k) => k.villain === villainId);
    if (c) return { continent: i, castle: c };
  }
  return null;
}

// Чи бачив герой хоч одну з 3 клітинок замку (вона вже не в тумані).
export function castleSeen(map, castle) {
  return [-1, 0, 1].some((d) => map.explored[castle.y * map.width + castle.x + d]);
}

// Контракти, які пропонує місто: ще не переможені лиходії цього континенту.
export function offeredContracts(state) {
  return (state.map.castles ?? []).filter((c) => !c.captured).map((c) => VILLAIN_BY_ID[c.villain]).filter((v) => !v.final);
}

// Порожні захоплені замки (без гарнізону) через випадкові OPTIONS.castleEmptyWeeks тижнів займають розбійники:
// castle.occupied = true, castle.army — їхнє військо: усі 5 загонів (5 найсильніших військ континенту),
// сила — удвічі більша за попередніх власників (перші — удвічі сильніші за гарнізон лиходія).
// castle.occupyAt — коли (у годинах, що лишились) прийдуть розбійники; castle.lastLoad — сила попередніх.
// Повертає [{ map, castle }] щойно зайнятих.
export function occupantArmy(map, load) {
  // 5 найсильніших військ континенту (на континенті їх 7).
  const troops = [...continentOf(map).troops].sort((a, b) => troopWeight(b) - troopWeight(a)).slice(0, OPTIONS.battleSquads);
  return troops.map((troop) => ({ troop, count: Math.max(1, Math.round(load / troops.length / troopWeight(troop))) }));
}

export function tickCastles(world, hoursLeft, random = Math.random) {
  const taken = [];
  const [lo, hi] = OPTIONS.castleEmptyWeeks;
  for (const map of world.continents) {
    for (const c of map.castles ?? []) {
      if (!c.captured || c.occupied || VILLAIN_BY_ID[c.villain].final) continue;
      if (c.army.length) { c.occupyAt = null; continue; }
      if (c.occupyAt == null) { c.occupyAt = hoursLeft - Math.round((lo + random() * (hi - lo)) * 168); continue; }
      if (hoursLeft <= c.occupyAt) {
        const base = villainLoad(VILLAIN_BY_ID[c.villain]);
        const load = Math.min((c.lastLoad ?? base) * OPTIONS.occupantMult, base * OPTIONS.occupantMaxMult);
        c.occupied = true;
        c.occupyAt = null;
        c.lastLoad = load;
        c.army = occupantArmy(map, load);
        taken.push({ map, castle: c });
      }
    }
  }
  return taken;
}
