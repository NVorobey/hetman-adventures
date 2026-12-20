// Вміст вікон: найм у пірамідці та огляд армії. Повертають DOM-вузли для ui.open({ content }).
import { OPTIONS } from './config.js';
import { TROOP_BY_ID, troopWeight } from './troops.js';
import { armyLoad, hireLimit } from './army.js';
import { upkeepLines, formatMoney } from './economy.js';

const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
};

const LIMIT_TEXT = {
  stock: 'стільки є в пірамідці',
  gold: 'більше не вистачає грошей',
  authority: 'більше не дозволяє авторитет',
  slots: `в армії вже ${OPTIONS.maxSquads} загонів`,
};

// Вікно найму. onHire(n) викликається після натискання «Найняти»; після цього вікно оновлюють заново.
export function buildHireView(state, dwelling, onHire) {
  const t = TROOP_BY_ID[dwelling.troop];
  const lim = hireLimit(state, t.id, dwelling.stock);
  const root = el('div', 'hire');
  const upkeep = t.price * OPTIONS.upkeepPercent / 100;
  root.append(
    el('div', '', `Військо: ${t.name} (рівень ${t.tier})`),
    el('div', '', `Ціна: ${formatMoney(t.price)} · утримання: ${upkeep.toLocaleString('uk-UA')} на тиждень`),
    el('div', '', `Вага для авторитету: ${troopWeight(t.id)}`),
    el('div', '', `У пірамідці: ${formatMoney(dwelling.stock)}`),
    el('div', '', `Гроші: ${formatMoney(state.economy.gold)} · авторитет: ${formatMoney(armyLoad(state.army))} з ${formatMoney(state.hero.authority)}`),
  );

  if (lim.max <= 0) {
    root.append(el('div', 'hire-note', `Найняти не можна: ${LIMIT_TEXT[lim.by]}.`));
    return root;
  }

  let n = Math.min(lim.max, 1);
  const input = el('input');
  input.type = 'number'; input.min = '1'; input.max = String(lim.max); input.inputMode = 'numeric';
  const total = el('div', 'hire-total');
  const hireBtn = el('button', 'btn btn-wide');
  const set = (v) => {
    n = Math.max(1, Math.min(lim.max, Math.floor(Number(v) || 1)));
    input.value = String(n);
    total.textContent = `Разом: ${formatMoney(n * t.price)} грошинок`;
    hireBtn.textContent = `Найняти ${formatMoney(n)}`;
  };
  const step = (label, f) => { const b = el('button', '', label); b.addEventListener('click', () => set(f(n))); return b; };
  input.addEventListener('input', () => set(input.value));
  const row = el('div', 'hire-row');
  row.append(step('−10', (v) => v - 10), step('−1', (v) => v - 1), input, step('+1', (v) => v + 1),
    step('+10', (v) => v + 10), step('Макс', () => lim.max));
  hireBtn.addEventListener('click', () => onHire(n));
  root.append(row, total, el('div', 'hire-note', `Максимум зараз: ${formatMoney(lim.max)} (${LIMIT_TEXT[lim.by]})`), hireBtn);
  set(n);
  return root;
}

// Огляд армії. onDismiss(troopId) — розпустити загін.
export function buildArmyView(state, onDismiss) {
  const root = el('div', 'hire');
  const load = armyLoad(state.army);
  root.append(el('div', '', `Авторитет: використано ${formatMoney(load)} з ${formatMoney(state.hero.authority)}`));
  root.append(el('div', '', `Загонів: ${state.army.length} з ${OPTIONS.maxSquads}`));
  if (!state.army.length) {
    root.append(el('div', 'hire-note', 'Армії поки немає. Наймайте війська в цегляних пірамідках.'));
    return root;
  }
  const table = el('table', 'army-list');
  const head = el('tr');
  for (const h of ['Загін', 'К-сть', 'Вага', 'Утрим./тиж', '']) head.append(el('th', '', h));
  table.append(head);
  const lines = upkeepLines(state.army);
  for (const l of lines) {
    const tr = el('tr');
    tr.append(el('td', '', l.name), el('td', '', formatMoney(l.count)),
      el('td', '', formatMoney(troopWeight(l.troop) * l.count)), el('td', '', formatMoney(l.total)));
    const td = el('td');
    // Розпуск — незворотний, тому потрібне друге натискання.
    const b = el('button', '', 'Розпустити');
    b.addEventListener('click', () => {
      if (b.dataset.armed) onDismiss(l.troop);
      else { b.dataset.armed = '1'; b.textContent = 'Точно?'; }
    });
    td.append(b);
    tr.append(td);
    table.append(tr);
  }
  root.append(table, el('div', 'hire-total', `Утримання армії: ${formatMoney(lines.reduce((a, l) => a + l.total, 0))} на тиждень`));
  return root;
}
