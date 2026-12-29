// Скрині зі скарбами. Кілька є на старті, нові з'являються час від часу
// на випадковій вільній прохідній клітинці. Вміст визначається при відкритті.
import { OPTIONS } from './config.js';
import { isBridge } from './terrain.js';
import { isPassable, cityAt, castleCovering, isTeleport } from './map.js';
import { randomMarchSpell, spellLimit, spellCount } from './spells.js';
import { continentOf } from './continents.js';
import { authorityCap } from './army.js';
import { upkeepLines } from './economy.js';

const rnd = (a, b, random) => a + Math.floor(random() * (b - a + 1));
// Округлення до кратного step (щоб суми були «круглі»).
const roundTo = (n, step) => Math.max(step, Math.round(n / step) * step);

export function chestAt(map, x, y) {
  return map.chests.find((c) => c.x === x && c.y === y) ?? null;
}

// Вільна клітинка: прохідна, не місто, не пірамідка, не скриня, не ворог, не поруч з героєм.
export function freeTiles(map, hero) {
  const out = [];
  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) {
      if (!isPassable(map, x, y)) continue;
      if (isBridge(map.tiles[y * map.width + x])) continue;
      if (cityAt(map, x, y) || chestAt(map, x, y)) continue;
      if (map.dwellings.some((d) => d.x === x && d.y === y)) continue;
      if (map.enemies?.some((e) => e.x === x && e.y === y)) continue;
      if (map.wizards?.some((e) => e.x === x && e.y === y)) continue;
      if (map.scrolls?.some((e) => e.x === x && e.y === y)) continue;
      if (castleCovering(map, x, y) || isTeleport(map, x, y)) continue;
      if (hero && Math.abs(hero.x - x) <= 1 && Math.abs(hero.y - y) <= 1) continue;
      out.push({ x, y });
    }
  }
  return out;
}

export function spawnChest(map, hero, random = Math.random) {
  if (map.chests.length >= OPTIONS.maxChests) return null;
  const free = freeTiles(map, hero);
  if (!free.length) return null;
  const spot = free[Math.floor(random() * free.length)];
  map.chests.push(spot);
  return spot;
}

// Коли (у годинах, що лишились) з'явиться наступна скриня.
export function scheduleNextChest(map, hoursLeft, random = Math.random) {
  map.nextChestAt = hoursLeft - rnd(OPTIONS.chestEveryHours[0], OPTIONS.chestEveryHours[1], random);
}

// Розставляє стартові скрині й призначає час наступної.
export function initChests(map, hero, hoursLeft, random = Math.random) {
  map.chests = [];
  for (let i = 0; i < OPTIONS.startChests; i++) spawnChest(map, hero, random);
  scheduleNextChest(map, hoursLeft, random);
}

// Викликати після кожної витрати часу. Повертає кількість нових скринь.
export function tickChests(map, hero, hoursLeft, random = Math.random) {
  let n = 0;
  while (hoursLeft <= map.nextChestAt) {
    if (spawnChest(map, hero, random)) n++;
    map.nextChestAt -= rnd(OPTIONS.chestEveryHours[0], OPTIONS.chestEveryHours[1], random);
  }
  return n;
}

// Вибір за вагами: { gold: 60, salary: 20, … } → 'gold' | 'salary' | …
function pickWeighted(weights, random) {
  const entries = Object.entries(weights).filter(([, w]) => w > 0);
  let r = random() * entries.reduce((a, [, w]) => a + w, 0);
  for (const [k, w] of entries) { if ((r -= w) < 0) return k; }
  return entries[entries.length - 1][0];
}

// Скільки авторитету ще можуть дати скрині цього континенту (map.chestAuthority — скільки вже дали).
export function chestAuthorityLeft(map) {
  const limits = OPTIONS.chestAuthorityLimit;
  return Math.max(0, (limits[map.index ?? 0] ?? limits[limits.length - 1]) - (map.chestAuthority ?? 0));
}

// Шанси вмісту скрині (у %, разом 100) — залежать від стану героя в момент відкриття:
// є загони понад авторитет (вийшли з-під контролю) — авторитет ×chestAuthorityWildMult;
// тижневе утримання армії ≥ зарплати — підвищення зарплати ×chestSalaryUpkeepMult;
// скрині континенту вже віддали весь авторитет (authorityLeft = 0) — авторитету немає. Гроші — решта.
export function chestWeights(economy, hero, army = [], authorityLeft = Infinity) {
  const w = { ...OPTIONS.chestWeights };
  if (army.some((u) => u.count > authorityCap(hero, u.troop))) w.authority *= OPTIONS.chestAuthorityWildMult;
  if (authorityLeft <= 0) w.authority = 0;
  const upkeep = upkeepLines(army).reduce((a, l) => a + l.total, 0);
  if (upkeep > 0 && upkeep >= economy.salary) w.salary *= OPTIONS.chestSalaryUpkeepMult;
  w.gold = Math.max(0, 100 - w.salary - w.authority - w.spell);
  return w;
}

// Відкриває скриню: прибирає з карти, вміст вирішується саме зараз. Повертає опис знахідки.
export function openChest(map, chest, economy, hero, random = Math.random, spells = null, army = []) {
  map.chests = map.chests.filter((c) => c !== chest);
  const authorityLeft = chestAuthorityLeft(map);
  const kind = pickWeighted(chestWeights(economy, hero, army, authorityLeft), random);
  // Чари, лише якщо є місце (ліміт від магічної сили); інакше в скрині гроші.
  if (kind === 'spell' && spells && spellCount(spells) < spellLimit(hero)) {
    const sp = randomMarchSpell(random);
    spells[sp.id] = (spells[sp.id] ?? 0) + 1;
    return { kind, spell: sp, total: spells[sp.id] };
  }
  // Чим дальший континент, тим більше скарбів: гроші й авторитет × сила континенту (×1 … ×8), зарплата — фіксована за континентом.
  const mult = continentOf(map).enemyMult;
  if (kind === 'salary') {
    const add = OPTIONS.chestSalaryByContinent[map.index ?? 0] ?? OPTIONS.chestSalaryByContinent[0]; // фіксовано за континентом
    economy.salary += add;
    return { kind, amount: add, total: economy.salary };
  }
  if (kind === 'authority') {
    const add = Math.min(authorityLeft, Math.round(rnd(OPTIONS.chestAuthority[0], OPTIONS.chestAuthority[1], random) * mult));
    map.chestAuthority = (map.chestAuthority ?? 0) + add;
    hero.authority += add;
    return { kind, amount: add, total: hero.authority };
  }
  const gold = roundTo(rnd(OPTIONS.chestGold[0], OPTIONS.chestGold[1], random) * mult, 50);
  economy.gold += gold;
  return { kind: 'gold', amount: gold, total: economy.gold };
}
