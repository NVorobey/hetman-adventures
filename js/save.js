// Збереження й відновлення гри в localStorage браузера (окремо на кожному пристрої)
// та експорт/імпорт у файл (щоб перенести гру між пристроями).
//
// Формат має номер версії. Коли додамо ресурси, війська тощо — підвищимо версію
// і допишемо міграцію старих збережень у migrate().
import { TERRAIN, TERRAIN_BY_CHAR, LEGACY_CHARS } from './terrain.js';
import { initCityWorkers, emptyWorkers } from './workers.js';
import { initMarkets, emptyCargo } from './trade.js';
import { emptySpells, initCitySpells } from './spells.js';
import { OPTIONS } from './config.js';
import { dwellingMax } from './troops.js';

export const SAVE_VERSION = 25; // 25: види чар у містах; 24: вороги на карті ×4; 23: вороги ×1,5 і 4–5 загонів; 16–17: слабші й численніші вороги на карті; 18: сильніші гарнізони замків; 19–21: нова місцевість континентів; 22: фінал
const KEY_PREFIX = 'kb2r.save.';
export const SLOTS = { auto: 'auto', manual: 'manual' };

// id місцевості → символ (для компактного запису карти).
const CHAR_BY_TERRAIN = Object.fromEntries(
  Object.entries(TERRAIN_BY_CHAR).map(([ch, t]) => [t.id, ch]),
);

function serializeMap(map) {
  return {
    index: map.index ?? 0,
    name: map.name,
    width: map.width,
    height: map.height,
    tiles: map.tiles.map((id) => CHAR_BY_TERRAIN[id]).join(''),
    explored: Array.from(map.explored).join(''),
    cities: map.cities.map((c) => ({
      ...c, coast: c.coast && { ...c.coast }, workers: { ...c.workers }, spells: [...c.spells],
      market: Object.fromEntries(Object.entries(c.market).map(([k, v]) => [k, { ...v }])),
    })),
    dwellings: map.dwellings.map((d) => ({ ...d })),
    chests: map.chests.map((c) => ({ x: c.x, y: c.y })),
    nextChestAt: map.nextChestAt,
    chestAuthority: map.chestAuthority ?? 0,
    wizards: [], // чарівники в збереження не потрапляють (від Миколи): після завантаження їх немає
    nextWizardAt: map.nextWizardAt,
    enemies: map.enemies.map((e) => ({
      id: e.id, x: e.x, y: e.y, army: e.army.map((u) => ({ ...u })),
      chasing: !!e.chasing, chaseTurns: e.chaseTurns ?? 0, frozen: e.frozen ?? 0,
    })),
    start: { ...map.start },
    castles: map.castles.map((c) => ({ ...c, army: c.army.map((u) => ({ ...u })) })),
    teleports: map.teleports.map((t) => ({ ...t })),
  };
}

export function serialize(state) {
  const { hero, clock } = state;
  return {
    version: SAVE_VERSION,
    savedAt: new Date().toISOString(),
    world: { current: state.world.current, continents: state.world.continents.map(serializeMap) },
    hero: { x: hero.x, y: hero.y, authority: hero.authority, refusals: hero.refusals ?? 0, onShip: !!hero.onShip, magic: hero.magic, maps: [...hero.maps], pieces: [...hero.pieces] },
    clock: { hoursLeft: clock.hoursLeft },
    economy: { gold: state.economy.gold, salary: state.economy.salary },
    army: state.army.map((u) => ({ troop: u.troop, count: u.count, inBattle: !!u.inBattle })),
    workers: { ...state.workers },
    ship: state.ship ? { x: state.ship.x, y: state.ship.y, continent: state.ship.continent ?? 0 } : null,
    cargo: { ...state.cargo },
    spells: { ...state.spells },
    contract: state.contract, // id лиходія або null
    siege: !!state.siege,     // є облогова зброя
    victory: state.victory ? { ...state.victory } : null, // підсумок перемоги (finale.js) або null
  };
}

// Перевіряє й перетворює збереження назад у частини стану. Кидає помилку, якщо дані зіпсовані.
export function deserialize(data) {
  data = migrate(data);
  if (!data.world?.continents?.length) throw new Error('Пошкоджені дані карти');
  const continents = data.world.continents.map(deserializeMap);
  return {
    world: { current: data.world.current, continents },
    hero: { x: data.hero.x, y: data.hero.y, authority: data.hero.authority, refusals: data.hero.refusals ?? 0, onShip: !!data.hero.onShip, magic: data.hero.magic, maps: [...(data.hero.maps ?? [0])], pieces: [...(data.hero.pieces ?? [])] },
    ship: data.ship ? { x: data.ship.x, y: data.ship.y, continent: data.ship.continent ?? 0 } : null,
    cargo: { ...emptyCargo(), ...data.cargo },
    spells: { ...emptySpells(), ...data.spells },
    contract: data.contract ?? null,
    siege: !!data.siege,
    victory: data.victory ?? null,
    clock: { hoursLeft: data.clock.hoursLeft },
    economy: { gold: data.economy.gold, salary: data.economy.salary },
    army: data.army.map((u) => ({ troop: u.troop, count: u.count, inBattle: !!u.inBattle })),
    workers: { ...emptyWorkers(), ...data.workers },
    regarrison: !!data.regarrison, // старе збереження: гарнізони замків набрати заново
    regenUnseen: !!data.regenUnseen, // старе збереження: континенти, яких герой не знає, — з новою місцевістю
  };
}

function deserializeMap(m) {
  if (!m || m.tiles.length !== m.width * m.height || m.explored.length !== m.width * m.height) {
    throw new Error('Пошкоджені дані карти');
  }
  const tiles = Array.from(m.tiles, (ch) => {
    const t = TERRAIN_BY_CHAR[LEGACY_CHARS[ch] ?? ch];
    if (!t) throw new Error(`Невідомий тип місцевості «${ch}»`);
    return t.id;
  });
  return {
    index: m.index ?? 0, name: m.name, width: m.width, height: m.height, tiles,
    explored: Uint8Array.from(m.explored, (ch) => (ch === '1' ? 1 : 0)),
    cities: m.cities.map((c) => ({
      ...c, coast: c.coast && { ...c.coast }, workers: { ...c.workers }, spells: [...c.spells],
      market: Object.fromEntries(Object.entries(c.market).map(([k, v]) => [k, { ...v }])),
    })),
    dwellings: (m.dwellings ?? []).map((d) => ({ ...d })),
    chests: m.chests.map((c) => ({ x: c.x, y: c.y })),
    nextChestAt: m.nextChestAt,
    chestAuthority: m.chestAuthority ?? 0, // старі збереження: відлік починається з нуля
    wizards: m.wizards.map((w) => ({ ...w })),
    nextWizardAt: m.nextWizardAt,
    enemies: m.enemies === null ? null : m.enemies.map((e) => ({
      id: e.id, x: e.x, y: e.y, army: e.army.map((u) => ({ ...u })),
      chasing: !!e.chasing, chaseTurns: e.chaseTurns ?? 0, frozen: e.frozen ?? 0, // з'явилось у v8 пізніше — за замовчуванням false
    })),
    start: { ...m.start },
    castles: m.castles ? m.castles.map((c) => ({ ...c, army: c.army.map((u) => ({ ...u })) })) : null, // null — main.js розставить
    teleports: m.teleports ? m.teleports.map((t) => ({ ...t })) : null, // null — main.js розставить (до телепортів)
  };
}

function migrate(data) {
  if (!data || typeof data !== 'object') throw new Error('Це не файл збереження');
  if (data.version > SAVE_VERSION) throw new Error('Збереження з новішої версії гри');
  if (data.version === 1) { data.map.dwellings = []; data.version = 2; } // старі карти без пірамідок
  if (data.version === 2) { // до появи грошей
    data.economy = { gold: OPTIONS.startGold, salary: OPTIONS.baseSalary };
    data.army = [];
    data.version = 3;
  }
  if (data.version === 3) { // до появи скринь: main.js розставить стартові (nextChestAt === null)
    data.map.chests = [];
    data.map.nextChestAt = null;
    data.version = 4;
  }
  if (data.version === 4) { data.hero.authority = OPTIONS.startAuthority; data.version = 5; } // до авторитету
  if (data.version === 5) { // до запасу в пірамідках: знайдені — повні
    for (const d of data.map.dwellings) d.stock = d.troop ? dwellingMax(d.troop) : 0;
    data.version = 6;
  }
  if (data.version === 6) { // до поділу на бій/запас: перші 5 — у бою
    data.army.forEach((u, i) => { u.inBattle = i < 5; });
    data.version = 7;
  }
  if (data.version === 7) { data.map.enemies = null; data.version = 8; } // main.js розставить ворогів
  if (data.version === 8) { // до робітників: міста отримують стартовий запас
    initCityWorkers(data.map);
    data.workers = emptyWorkers();
    data.version = 9;
  }
  if (data.version === 9) { data.ship = null; data.version = 10; } // до кораблів
  if (data.version === 10) { initMarkets(data.map); data.cargo = emptyCargo(); data.version = 11; } // до торгівлі
  if (data.version === 11) { // до магії й чарівників
    data.hero.magic = OPTIONS.startMagic;
    data.map.wizards = [];
    data.map.nextWizardAt = null;
    data.version = 12;
  }
  if (data.version === 12) { data.spells = emptySpells(); data.version = 13; } // до чар
  if (data.version === 13) { // до континентів: стара карта стає першим, решту main.js згенерує
    data.world = { current: 0, continents: [data.map] };
    delete data.map;
    data.hero.maps = [0];
    data.version = 14;
  }
  if (data.version === 14) { data.contract = null; data.siege = false; data.hero.pieces = []; data.version = 15; } // до замків
  if (data.version === 15) { // вороги стали слабшими: main.js розставить їх заново за новими правилами
    for (const m of data.world.continents) m.enemies = null;
    data.version = 16;
  }
  if (data.version === 16) { for (const m of data.world.continents) m.enemies = null; data.version = 17; } // ще слабші, у 1,5 раза більше
  if (data.version === 17) { data.regarrison = true; data.version = 18; } // main.js набере гарнізони замків заново
  if (data.version === 18) { data.regenUnseen = true; data.version = 19; } // main.js перегенерує ще не відомі континенти
  if (data.version === 19) { data.regenUnseen = true; data.version = 20; } // більше суходолу, ліс і гори плямами
  if (data.version === 20) { data.regenUnseen = true; data.version = 21; } // ще більше суходолу, без суцільних масивів
  if (data.version === 21) { data.victory = null; data.version = 22; } // до фіналу; Темний континент догенерує completeWorld
  if (data.version === 22) { for (const m of data.world.continents) m.enemies = null; data.version = 23; } // вороги ×1,5, по 4–5 загонів
  if (data.version === 23) { for (const m of data.world.continents) m.enemies = null; data.version = 24; } // вороги на карті ×4 (баланс)
  if (data.version === 24) { for (const m of data.world.continents) initCitySpells(m); data.version = 25; } // до обмеження видів чар у місті
  if (data.version !== SAVE_VERSION) throw new Error(`Непідтримувана версія збереження: ${data.version}`);
  return data;
}

// --- localStorage ---
export function saveToSlot(slot, state) {
  try {
    localStorage.setItem(KEY_PREFIX + slot, JSON.stringify(serialize(state)));
    return true;
  } catch (e) {
    console.warn('Не вдалося зберегти', e);
    return false;
  }
}

export function readSlot(slot) {
  try {
    const raw = localStorage.getItem(KEY_PREFIX + slot);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function clearSlot(slot) {
  try { localStorage.removeItem(KEY_PREFIX + slot); } catch { /* немає доступу */ }
}

// --- файл ---
export function exportToFile(state) {
  const data = serialize(state);
  const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `hetman-adventures-${data.savedAt.slice(0, 16).replace(/[:T]/g, '-')}.json`;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export function importFromFile() {
  return new Promise((resolve, reject) => {
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = '.json,application/json';
    inp.addEventListener('change', async () => {
      const file = inp.files?.[0];
      if (!file) return reject(new Error('Файл не вибрано'));
      try { resolve(JSON.parse(await file.text())); } catch { reject(new Error('Не вдалося прочитати файл')); }
    });
    inp.click();
  });
}

// Короткий опис збереження для меню.
export function describeSave(data, weeksLeftFn) {
  if (!data) return 'порожньо';
  const d = new Date(data.savedAt);
  const when = isNaN(d) ? '' : d.toLocaleString('uk-UA', { dateStyle: 'short', timeStyle: 'short' });
  const weeks = data.clock ? `, тижнів: ${weeksLeftFn(data.clock)}` : '';
  const gold = data.economy ? `, гроші: ${data.economy.gold}` : '';
  // (авторитет у підписі не показуємо, щоб рядок був коротким)
  return `${when}${weeks}${gold}`;
}
