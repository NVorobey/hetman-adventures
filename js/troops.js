// Типи військ. Назви — власні, робочі.
// price — ціна найму одного солдата (грошинки). Утримання за тиждень = OPTIONS.upkeepPercent % від ціни.
// Значення попередні, для балансу.
// Скільки солдатів уміщує пірамідка — див. DWELLING_MAX_BY_TIER (від 10000 найслабших до 100 найсильніших).
// Бойові характеристики (на одного солдата): hp — здоров'я, dmg — шкода врукопаш [мін, макс],
// att / def — атака й захист, speed — клітинок за хід (для літаючих — дальність польоту),
// fly — літають; regen — загін поповнюється, коли знищує ворожий загін або б'є без втрат (див. battle/engine.js);
// magicImmune — шкода від чар не діє; shots / shot — кількість пострілів за бій і шкода пострілу [мін, макс].
export const TROOPS = [
  { id: 'peasants',    name: 'Селяни',        tier: 1, price: 3 ,   hp: 1,   dmg: [1, 1],   att: 1,  def: 1,  speed: 1 },
  { id: 'slingers',    name: 'Пращники',      tier: 1, price: 4 ,   hp: 1,   dmg: [1, 1],   att: 1,  def: 1,  speed: 2, shots: 6, shot: [1, 2] },
  { id: 'militia',     name: 'Ополченці',     tier: 1, price: 5 ,   hp: 2,   dmg: [1, 2],   att: 2,  def: 2,  speed: 2 },
  { id: 'archers',     name: 'Лучники',       tier: 2, price: 12,   hp: 3,   dmg: [1, 2],   att: 2,  def: 1,  speed: 2, shots: 12, shot: [2, 3] },
  { id: 'cossacks',    name: 'Козаки',        tier: 2, price: 15,   hp: 6,   dmg: [2, 4],   att: 4,  def: 2,  speed: 3 },
  { id: 'dwarves',     name: 'Гноми',         tier: 2, price: 13,   hp: 8,   dmg: [2, 3],   att: 3,  def: 5,  speed: 1 },
  { id: 'druzhyna',    name: 'Дружинники',    tier: 2, price: 14,   hp: 7,   dmg: [2, 3],   att: 3,  def: 4,  speed: 2 },
  { id: 'lisovyky',    name: 'Лісовики',      tier: 2, price: 13,   hp: 9,   dmg: [2, 3],   att: 3,  def: 4,  speed: 2 },
  { id: 'elves',       name: 'Ельфи',         tier: 3, price: 17,   hp: 8,   dmg: [2, 3],   att: 4,  def: 3,  speed: 3, shots: 16, shot: [3, 4] },
  { id: 'mavkas',      name: 'Мавки',         tier: 3, price: 42 ,  hp: 10,  dmg: [2, 4],   att: 4,  def: 3,  speed: 5, fly: true },
  { id: 'wolfmen',     name: 'Вовкулаки',     tier: 3, price: 50 ,  hp: 15,  dmg: [3, 5],   att: 5,  def: 3,  speed: 3 },
  { id: 'drowners',    name: 'Потопельники',  tier: 3, price: 45 ,  hp: 14,  dmg: [3, 4],   att: 4,  def: 4,  speed: 2, regen: true }, // поповнюються, коли б'ють ворога
  { id: 'haidamaky',   name: 'Гайдамаки',     tier: 3, price: 48 ,  hp: 12,  dmg: [3, 5],   att: 6,  def: 2,  speed: 4 },
  { id: 'horsearchers',name: 'Кінні стрільці',tier: 3, price: 55 ,  hp: 10,  dmg: [2, 3],   att: 4,  def: 3,  speed: 4, shots: 10, shot: [3, 5] },
  { id: 'opryshky',    name: 'Опришки',       tier: 3, price: 46 ,  hp: 13,  dmg: [3, 5],   att: 5,  def: 3,  speed: 3 },
  { id: 'knights',     name: 'Лицарі',        tier: 4, price: 117,  hp: 30,  dmg: [5, 8],   att: 6,  def: 7,  speed: 2 },
  { id: 'chuhaisters', name: 'Чугайстри',     tier: 4, price: 150,  hp: 40,  dmg: [6, 10],  att: 7,  def: 5,  speed: 2 }, // лісовий дух з гуцульських легенд
  { id: 'centaurs',    name: 'Кентаври',      tier: 4, price: 133,  hp: 25,  dmg: [4, 6],   att: 5,  def: 4,  speed: 4, shots: 10, shot: [4, 6] },
  { id: 'trolls',      name: 'Тролі',         tier: 4, price: 167 , hp: 50,  dmg: [6, 12],  att: 7,  def: 5,  speed: 1 },
  { id: 'eagles',      name: 'Гірські орли',  tier: 4, price: 140,  hp: 28,  dmg: [5, 8],   att: 6,  def: 4,  speed: 6, fly: true },
  { id: 'blacksea',    name: 'Чорноморці',    tier: 4, price: 125,  hp: 28,  dmg: [4, 7],   att: 6,  def: 5,  speed: 3, shots: 8, shot: [5, 7] },
  { id: 'upyri',       name: 'Упирі',         tier: 4, price: 160,  hp: 45,  dmg: [6, 10],  att: 7,  def: 5,  speed: 2, regen: true }, // поповнюються, коли б'ють ворога
  { id: 'giants',      name: 'Велетні',       tier: 5, price: 417 , hp: 80,  dmg: [10, 20], att: 9,  def: 6,  speed: 2, shots: 8, shot: [10, 18], thrower: true }, // кидають каміння; врукопаш б'ють на повну силу
  { id: 'cyclopes',    name: 'Циклопи',       tier: 5, price: 500 , hp: 100, dmg: [12, 20], att: 9,  def: 10, speed: 2 },
  { id: 'griffins',    name: 'Грифони',       tier: 5, price: 450,  hp: 85,  dmg: [10, 16], att: 9,  def: 7,  speed: 5, fly: true },
  { id: 'mary',        name: 'Мари',          tier: 5, price: 470,  hp: 70,  dmg: [10, 18], att: 9,  def: 6,  speed: 5, fly: true },
  { id: 'dragons',     name: 'Змії-горинищі', tier: 6, price: 1000, hp: 200, dmg: [25, 50], att: 12, def: 9,  speed: 1, fly: true, magicImmune: true }, // шкідливі чари не діють (крига діє)
];

// Володар Темного замку: один боєць, що вартий цілого війська. Не наймається й не трапляється на карті, тому не в TROOPS.
// single — один воїн: у бою показуємо здоров'я замість кількості; weight — власна вага замість ваги за рівнем.
export const OVERLORD = { id: 'overlord', name: 'Темний Гетьман', tier: 6, price: 400000, weight: 12000, single: true,
  hp: 60000, dmg: [5000, 8000], att: 12, def: 10, speed: 3, shots: 6, shot: [3500, 6000], thrower: true };

// Суперюніт із пасхалки (portal.js): приєднується сам, у пірамідках і серед ворогів не трапляється, тому не в TROOPS.
// invulnerable — ні удари, ні постріли, ні чари (ворожі й свої) на нього не діють; у бою його здоров'я не витрачається.
// mortar — стріляє з міномета: міна летить високою дугою й вибухає, а впритул б'є гранатометом, як булавою.
// exact — шкода точна: атака й захист її не змінюють, і врукопаш вона не ділиться навпіл. shots: Infinity — мін без обмежень.
// splash — стільки шкоди дістає кожен загін (і свій) на сусідніх із ціллю клітинках.
// riposte — б'є у відповідь на кожен удар, а не раз між ходами.
// free — утримання не потребує.
export const ARTILLERIST = { id: 'artillerist', name: 'Рудий Артилерист', tier: 6, price: 2800, weight: 840, single: true,
  invulnerable: true, mortar: true, exact: true, riposte: true, free: true, hp: 1, dmg: [3000, 3000], att: 12, def: 10, speed: 2, shots: Infinity, shot: [6000, 6000], splash: 2000 };

export const TROOP_BY_ID = Object.fromEntries([...TROOPS, OVERLORD, ARTILLERIST].map((t) => [t.id, t]));

// Максимальний запас солдатів у пірамідці за рівнем війська (попередньо; згодом змінимо для цікавості).
export const DWELLING_MAX_BY_TIER = { 1: 10000, 2: 4000, 3: 1600, 4: 630, 5: 250, 6: 100 };

export function dwellingMax(troopId) {
  return DWELLING_MAX_BY_TIER[TROOP_BY_ID[troopId]?.tier] ?? 0;
}

// «Вага» солдата для ліміту авторитету: сума (вага × кількість) по всій армії ≤ авторитет.
export const WEIGHT_BY_TIER = { 1: 1, 2: 2, 3: 4, 4: 8, 5: 15, 6: 30 };

export function troopWeight(troopId) {
  const t = TROOP_BY_ID[troopId];
  return t?.weight ?? WEIGHT_BY_TIER[t?.tier] ?? 1;
}
