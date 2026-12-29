// Чари героя. Два типи: на марші (по карті) і в бою (battle/spells.js). Чари купуються в містах і одноразові.
// Сила чар може залежати від магічної сили героя (hero.magic).
import { OPTIONS } from './config.js';

const dist = (e, hero) => Math.max(Math.abs(e.x - hero.x), Math.abs(e.y - hero.y));

export const SPELLS = [
  { id: 'hurricane', name: 'Ураган', type: 'march', price: 500,
    text: 'зносить ворожі загони з сусідніх клітинок (замість них десь з\'являються нові)' },
  { id: 'attention', name: 'Струнко', type: 'march', price: 300,
    text: 'вороги в радіусі 2 завмирають і припиняють переслідування' },
  // Переходи — див. gates.js.
  { id: 'towngate', name: 'Перехід до міста', type: 'march', price: 500,
    text: 'переносить героя в будь-яке місто, яке він уже бачив, навіть на іншому континенті' },
  { id: 'castlegate', name: 'Перехід до замку', type: 'march', price: 1000,
    text: 'переносить героя до будь-якого замку, який він уже бачив, навіть на іншому континенті' },
  // Підмога — див. reinforce.js.
  { id: 'troops', name: 'Дати військо', type: 'march', price: 500,
    text: 'до героя приєднується загін на ваш вибір; що більша магічна сила, то більший загін і ширший вибір' },
  // Бойові чари (див. battle/spells.js і docs/battle.md). target: enemy — ворожий загін, own — свій, cell — вільна клітинка.
  { id: 'lightning', name: 'Блискавка', type: 'battle', price: 600, target: 'enemy',
    text: 'б\'є один ворожий загін; шкода — магічна сила × 20' },
  { id: 'fireball', name: 'Вогняна куля', type: 'battle', price: 900, target: 'enemy',
    text: 'вибух по ворожому загону та сусідніх ворогах; шкода кожному — магічна сила × 12' },
  { id: 'ice', name: 'Крижані кайдани', type: 'battle', price: 500, target: 'enemy',
    text: 'ворожий загін пропускає свій наступний хід і не відповідає на удари' },
  { id: 'stoneskin', name: 'Кам\'яна шкіра', type: 'battle', price: 700, target: 'own',
    text: 'свій загін не отримує шкоди до свого наступного ходу' },
  { id: 'livewater', name: 'Жива вода', type: 'battle', price: 800, target: 'own',
    text: 'лікує свій загін і повертає загиблих (не більше, ніж було на початку бою); магічна сила × 25 здоров\'я' },
  { id: 'clone', name: 'Розмноження', type: 'battle', price: 1000, target: 'own',
    text: 'свій загін зростає на магічна сила ÷ 255, щонайменше на 10% (подвоюється лише при магії 255)' },
  { id: 'leap', name: 'Перенесення', type: 'battle', price: 400, target: 'own',
    text: 'переносить свій загін у будь-яку вільну клітинку; хід загону не забирає' },
];
export const SPELL_BY_ID = Object.fromEntries(SPELLS.map((s) => [s.id, s]));
export const emptySpells = () => Object.fromEntries(SPELLS.map((s) => [s.id, 0]));

// Крамниця чар: у кожному місті продають лише citySpellKinds випадкових видів; їх визначають, коли створюється місто.
// city.spells — список id.
export function initCitySpells(map, random = Math.random) {
  for (const c of map.cities) {
    const pool = SPELLS.map((s) => s.id);
    c.spells = [];
    while (pool.length && c.spells.length < OPTIONS.citySpellKinds) {
      c.spells.push(...pool.splice(Math.floor(random() * pool.length), 1));
    }
  }
}
// Чари, які продають у місті (у порядку загального списку).
export const citySpells = (city) => SPELLS.filter((s) => city.spells.includes(s.id));

// Ураган завжди діє на сусідні клітинки.
export const hurricaneRadius = () => 1;

// Ураган: прибирає ворогів у радіусі. Повертає знесених ворогів (порожній список — нікого поруч).
export function castHurricane(state) {
  const { map, hero } = state;
  const r = hurricaneRadius(hero);
  const blown = map.enemies.filter((e) => dist(e, hero) <= r);
  map.enemies = map.enemies.filter((e) => !blown.includes(e));
  state.spells.hurricane--;
  return blown;
}

// Радіус дії чар (для перевірки «чи є кого зачарувати»).
export const spellRadius = (id) => (id === 'hurricane' ? hurricaneRadius() : OPTIONS.attentionRadius);
export const enemiesInRadius = (state, id) => state.map.enemies.filter((e) => dist(e, state.hero) <= spellRadius(id));

// «Струнко»: скільки дій героя вороги стоять завмерлі (залежить від магічної сили).
export const attentionTurns = (hero) => OPTIONS.attentionTurns + Math.floor(hero.magic / OPTIONS.attentionMagicPerTurn);

// «Струнко»: вороги в радіусі завмирають (не переслідують і не нападають) на attentionTurns дій.
export function castAttention(state) {
  const frozen = enemiesInRadius(state, 'attention');
  const turns = attentionTurns(state.hero);
  // +1: сама дія чар теж забирає годину (і один «тік» заморожування).
  for (const e of frozen) { e.chasing = false; e.chaseTurns = 0; e.frozen = turns + 1; }
  state.spells.attention--;
  return frozen;
}

// Повний опис чар для гравця з поточними числами (залежать від магічної сили героя).
export function spellDescription(id, hero) {
  const m = hero.magic;
  return ({
    hurricane: 'На марші. Зносить усі ворожі загони з сусідніх клітинок; замість них десь на континенті з\'являються нові. Нагород не дає. Якщо поруч нікого, чари не витрачаються.',
    attention: `На марші. Вороги в радіусі ${OPTIONS.attentionRadius} завмирають на ${attentionTurns(hero)} дій героя: не переслідують і не нападають (битися з ними можна). Якщо поруч нікого, чари не витрачаються.`,
    towngate: 'На марші. Миттєво переносить героя з військом у місто на ваш вибір. Можна обрати будь-яке місто, яке ви вже бачили, навіть на іншому континенті. Корабель лишається там, де стояв.',
    castlegate: 'На марші. Миттєво переносить героя з військом до брами замку на ваш вибір — свого чи ворожого. Можна обрати будь-який замок, який ви вже бачили, навіть на іншому континенті. Корабель лишається там, де стояв.',
    troops: `На марші. До героя приєднується загін на ваш вибір вартістю до ${m * OPTIONS.spellTroopsGoldPerMagic} грошинок (магія × ${OPTIONS.spellTroopsGoldPerMagic}), але не більше, ніж дозволяє авторитет. Магія ${OPTIONS.startMagic} дає вибір із військ першого континенту, кожні +${OPTIONS.spellTroopsMagicStep} магії додають війська наступного.`,
    lightning: `У бою. Удар блискавки по одному ворожому загону: ${m * OPTIONS.spellLightningPerMagic} шкоди (магія × ${OPTIONS.spellLightningPerMagic}). На зміїв-горинищ не діє.`,
    fireball: `У бою. Вибух уражає ворожий загін і всіх ворогів поруч із ним: ${m * OPTIONS.spellFireballPerMagic} шкоди кожному (магія × ${OPTIONS.spellFireballPerMagic}). Своїх не зачіпає. На зміїв-горинищ не діє.`,
    ice: 'У бою. Ворожий загін пропускає свій наступний хід і до того не відповідає на удари. Діє на всіх, навіть на зміїв-горинищ.',
    stoneskin: 'У бою. Свій загін не отримує жодної шкоди до свого наступного ходу. Найкраще — перед ударом сильного ворога.',
    livewater: `У бою. Свій загін відновлює ${m * OPTIONS.spellHealPerMagic} здоров'я (магія × ${OPTIONS.spellHealPerMagic}); загиблі повертаються, але не більше, ніж було на початку бою.`,
    clone: `У бою. Свій загін зростає на ${Math.max(OPTIONS.spellCloneMinPercent, Math.floor(Math.min(m, OPTIONS.maxMagic) / OPTIONS.maxMagic * 100))}% (магія ÷ ${OPTIONS.maxMagic}, але щонайменше ${OPTIONS.spellCloneMinPercent}%; подвоюється лише при магії ${OPTIONS.maxMagic}), округлення вниз. Нові воїни лишаються в армії після бою. Обережно: якщо воїнів стане більше, ніж дозволяє авторитет, загін вийде з-під контролю.`,
    leap: 'У бою. Свій загін миттєво переноситься в будь-яку вільну клітинку поля; хід загону не забирає, тож після перенесення він може бити.',
  })[id] ?? SPELL_BY_ID[id]?.text ?? '';
}

// Випадкові чари на марші (знахідка у скрині).
export function randomMarchSpell(random = Math.random) {
  const list = SPELLS.filter((s) => s.type === 'march');
  return list[Math.floor(random() * list.length)];
}

// Ліміт чар: усього (усіх видів разом) герой може мати магічна сила × spellLimitPerMagic.
export const spellLimit = (hero) => Math.floor(hero.magic * OPTIONS.spellLimitPerMagic);
export const spellCount = (spells) => Object.values(spells).reduce((a, n) => a + (n || 0), 0);
export const spellRoom = (state) => Math.max(0, spellLimit(state.hero) - spellCount(state.spells));

// Купівля кількох чар одного виду; повертає, скільки куплено (обмежують гроші й ліміт).
export function buySpell(state, id, n = 1) {
  const s = SPELL_BY_ID[id];
  const k = Math.max(0, Math.min(n, spellRoom(state), Math.floor(state.economy.gold / s.price)));
  state.economy.gold -= k * s.price;
  state.spells[id] = (state.spells[id] ?? 0) + k;
  return k;
}
