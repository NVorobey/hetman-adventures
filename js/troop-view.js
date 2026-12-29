// Вікно «про військо»: велике зображення й пояснені характеристики. Повертає DOM-вузол для ui.open({ content }).
// Числа беремо з js/troops.js, js/config.js і правил бою (js/battle/engine.js) — окремо їх тут не дублюємо.
import { OPTIONS } from './config.js';
import { CONTINENTS } from './continents.js';
import { ARTILLERIST, troopWeight, dwellingMax } from './troops.js';
import { formatMoney } from './economy.js';
import { bigTroopPortrait } from './sprites.js';

const range = ([a, b]) => (a === b ? `${a}` : `${a}–${b}`);
const percent = (share) => `${Math.round(share * 100)}%`;
const decimal = (n) => n.toLocaleString('uk-UA', { maximumFractionDigits: 2 });
// Українська множина: plural(3, 'клітинка', 'клітинки', 'клітинок') → «клітинки».
const plural = (n, one, few, many) => {
  const d = n % 10, h = n % 100;
  return d === 1 && h !== 11 ? one : d >= 2 && d <= 4 && (h < 12 || h > 14) ? few : many;
};

export function troopKind(t) {
  return [`рівень ${t.tier}`, t.shots && (t.mortar ? 'стріляє з міномета' : t.thrower ? 'кидає каміння' : 'стріляє'), t.fly && 'літає', t.regen && 'поповнюється в бою', t.invulnerable && 'невразливий']
    .filter(Boolean).join(' · ');
}

// Характеристики одного воїна по розділах: [{ title, rows: [[назва, значення, пояснення]] }].
export function troopFacts(t) {
  const attack = t.exact ? ['Точна шкода', '', 'захист ворога її не зменшує'] : ['Атака', String(t.att), 'кожне очко понад захист ворога додає 10% шкоди'];
  const fight = [
    ...(t.invulnerable ? [
      ['Невразливий', '', 'ні удари, ні постріли, ні чари на нього не діють; якщо решта війська полягла, б\u2019ється сам'], attack,
    ] : [
      ['Здоров\u2019я', formatMoney(t.hp), 'скільки шкоди витримує один воїн'], attack,
      ['Захист', String(t.def), 'кожне очко понад атаку ворога зменшує його шкоду на 10%'],
    ]),
    ...(t.riposte ? [['Дає здачі', '', 'відповідає на кожен удар упритул, скільки б ворогів не било']] : []),
    ['Шкода врукопаш', range(t.dmg), t.mortar ? 'б\u2019є гранатометом, як булавою, коли ворог підійшов упритул' : t.shots && !t.thrower ? 'стрільці б\u2019ють зблизька лише на половину цієї шкоди' : 'за один удар одного воїна'],
  ];
  if (t.shots) {
    fight.push(['Шкода пострілу', range(t.shot), 'на будь-якій відстані; якщо ворог стоїть поруч, стріляти не можна'],
      ...(t.splash ? [['Вибух поруч', String(t.splash), 'кожному загонові на сусідніх із ціллю клітинках, і своїм теж']] : []),
      ['Постріли', t.shots === Infinity ? '∞' : String(t.shots), t.shots === Infinity ? 'без обмежень' : 'запас на один бій']);
  }
  fight.push(t.fly
    ? ['Швидкість', String(t.speed), 'перелітає в будь-яку вільну клітинку повз перешкоди; '
      + (t.speed > 1 ? 'може одразу атакувати' : 'ударити може лише з місця або перелетівши на сусідню клітинку')]
    : ['Швидкість', `${t.speed} ${plural(t.speed, 'клітинка', 'клітинки', 'клітинок')}`, 'за хід']);
  if (t.regen) {
    fight.push(['Регенерація', percent(OPTIONS.regenShare), 'від здоров\u2019я вбитих стає новими воїнами, якщо загін врукопаш знищив ворожий загін або без втрат убив '
      + `щонайменше ${percent(OPTIONS.regenSignificant)} його воїнів; разом не більше ніж ×${OPTIONS.regenCap} від початкової кількості`]);
  }
  if (t.id === ARTILLERIST.id) return [
    { title: 'У бою', rows: fight },
    { title: 'Служба', rows: [
      ['Утримання', '0', 'служить без платні'],
      ['Авторитет', '', 'слухається героя за будь-якого авторитету'],
      ['Де трапляється', '', 'він такий один'],
    ] },
  ];
  return [
    { title: 'У бою', rows: fight },
    { title: 'Найм і утримання', rows: [
      ['Ціна', formatMoney(t.price), 'за одного воїна'],
      ['Утримання', decimal(t.price * OPTIONS.upkeepPercent / 100), 'за одного воїна на тиждень'],
      ['Вага', String(troopWeight(t.id)), 'скільки авторитету займає один воїн'],
      ['Повна пірамідка', formatMoney(dwellingMax(t.id)), 'найбільший запас воїнів'],
      ['Де трапляються', '', CONTINENTS.filter((c) => c.troops.includes(t.id)).map((c) => c.name).join(', ')],
    ] },
  ];
}

const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
};

export function buildTroopView(t) {
  const root = el('div', 'troop-view');
  root.append(bigTroopPortrait(t.id, 320), el('div', 'troop-kind', troopKind(t)));
  for (const { title, rows } of troopFacts(t)) {
    const list = el('dl', 'troop-facts');
    for (const [name, value, note] of rows) {
      const row = el('div');
      row.append(el('dt', '', name));
      if (value) row.append(el('dd', 'troop-value', value));
      row.append(el('dd', 'troop-fact-note', note));
      list.append(row);
    }
    root.append(el('h3', '', title), list);
  }
  return root;
}
