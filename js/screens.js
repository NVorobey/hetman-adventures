// Вміст вікон: найм у пірамідці та огляд армії. Повертають DOM-вузли для ui.open({ content }).
import { OPTIONS } from './config.js';
import { TROOP_BY_ID, troopWeight } from './troops.js';
import { hireLimit, battleCount, authorityCap, canGarrison } from './army.js';
import { upkeepLines, formatMoney } from './economy.js';
import { WORKERS } from './workers.js';
import { SPELL_BY_ID, citySpells, spellDescription, spellLimit, spellCount } from './spells.js';
import { spellIcon } from './art/spell-icons.js';
import { GOODS, buyPrice, sellPrice } from './trade.js';
import { troopPortrait } from './sprites.js';
import { troopKind } from './troop-view.js';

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
};

// Вікно найму. onHire(n) викликається після натискання «Найняти»; після цього вікно оновлюють заново.
// onDetails(n) — натиснули на зображення війська; n — обрана кількість, щоб повернути її як start.
export function buildHireView(state, dwelling, { onHire, onDetails, start = 1 }) {
  const t = TROOP_BY_ID[dwelling.troop];
  const lim = hireLimit(state, t.id, dwelling.stock);
  const root = el('div', 'hire');
  const upkeep = t.price * OPTIONS.upkeepPercent / 100;
  // Шапка: великий портрет війська і його назва.
  const top = el('div', 'troop-head');
  let n = Math.min(lim.max, start);
  const zoom = el('button', 'troop-zoom');
  zoom.title = 'Докладніше про військо';
  zoom.setAttribute('aria-label', `${t.name}: велике зображення й характеристики`);
  zoom.append(troopPortrait(t.id, 112, 'troop-portrait troop-portrait-big'), el('span', 'troop-zoom-mark', 'i'));
  zoom.addEventListener('click', () => onDetails(n));
  top.append(zoom);
  const title = el('div', 'troop-title');
  title.append(el('div', 'troop-name', t.name), el('div', 'hire-note', troopKind(t)));
  top.append(title);
  root.append(top);
  root.append(
    el('div', '', `Ціна: ${formatMoney(t.price)} · утримання: ${upkeep.toLocaleString('uk-UA')} на тиждень`),
    el('div', '', `Вага для авторитету: ${troopWeight(t.id)}`),
    el('div', '', `У пірамідці: ${formatMoney(dwelling.stock)}`),
    el('div', '', `Гроші: ${formatMoney(state.economy.gold)} · авторитет: ${formatMoney(state.hero.authority)}`),
    el('div', '', `Цього війська у вас: ${formatMoney(state.army.find((u) => u.troop === t.id)?.count ?? 0)} з ${formatMoney(authorityCap(state.hero, t.id))} можливих`),
    el('div', 'hire-total', `Авторитет дозволяє найняти: ${formatMoney(lim.limits.authority)}`),
    el('div', 'hire-note', `(грошей вистачає на ${formatMoney(lim.limits.gold)})`),
  );

  if (lim.max <= 0) {
    root.append(el('div', 'hire-note', `Найняти не можна: ${LIMIT_TEXT[lim.by]}.`));
    return root;
  }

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

// Огляд армії. onDismiss(troopId) — розпустити загін; onToggle(troopId) — бій ⇄ запас;
// onDetails(troopId) — натиснули на зображення або назву війська.
export function buildArmyView(state, onDismiss, onToggle, onDetails) {
  const root = el('div', 'hire');
  root.append(el('div', '', `Авторитет: ${formatMoney(state.hero.authority)} — це межа ваги для кожного загону окремо`));
  root.append(el('div', 'hire-note', 'Загін, більший за «Макс.», некерований: у бою ходить сам і може атакувати своїх.'));
  root.append(el('div', '', `У бою: ${battleCount(state.army)} з ${OPTIONS.battleSquads} загонів · у запасі: ${state.army.length - battleCount(state.army)}`));
  if (!state.army.length) {
    root.append(el('div', 'hire-note', 'Армії поки немає. Наймайте війська в цегляних пірамідках.'));
    return root;
  }
  const table = el('table', 'army-list');
  const head = el('tr');
  for (const h of ['Загін', 'К-сть', 'Макс.', 'Утрим.', 'Де', '']) head.append(el('th', '', h));
  table.append(head);
  // Спершу загони в бою, потім запас; у кожній групі — за спаданням сили (вага × кількість).
  const inBattle = (id) => state.army.find((u) => u.troop === id)?.inBattle ? 1 : 0;
  const power = (l) => troopWeight(l.troop) * l.count;
  const lines = upkeepLines(state.army).sort((a, b) => inBattle(b.troop) - inBattle(a.troop) || power(b) - power(a));
  for (const l of lines) {
    const tr = el('tr');
    const wild = l.count > authorityCap(state.hero, l.troop);
    const nameTd = el('td');
    const cell = el('button', 'troop-cell troop-zoom');
    cell.title = 'Докладніше про військо';
    cell.setAttribute('aria-label', `${l.name}: велике зображення й характеристики`);
    cell.append(troopPortrait(l.troop, 32), el('span', '', l.name));
    cell.addEventListener('click', () => onDetails(l.troop));
    nameTd.append(cell);
    if (wild) { nameTd.append(el('div', 'wild', 'некеровані')); nameTd.title = 'Авторитету не вистачає — у бою діють самі'; }
    tr.append(nameTd, el('td', '', formatMoney(l.count)),
      el('td', '', formatMoney(authorityCap(state.hero, l.troop))), el('td', '', formatMoney(l.total)));
    const squad = state.army.find((u) => u.troop === l.troop);
    const where = el('td');
    const tb = el('button', '', squad.inBattle ? 'У бою' : 'Запас');
    tb.title = squad.inBattle ? 'Перевести в запас' : 'Поставити в бій';
    tb.disabled = !squad.inBattle && battleCount(state.army) >= OPTIONS.battleSquads;
    tb.addEventListener('click', () => onToggle(l.troop));
    where.append(tb);
    tr.append(where);
    const td = el('td');
    // Розпуск — незворотний, тому потрібне друге натискання.
    const b = el('button', '', '✕');
    b.title = 'Розпустити загін';
    b.setAttribute('aria-label', 'Розпустити загін');
    b.addEventListener('click', () => {
      if (b.dataset.armed) onDismiss(l.troop);
      else { b.dataset.armed = '1'; b.textContent = 'Точно?'; }
    });
    td.append(b);
    tr.append(td);
    table.append(tr);
  }
  root.append(table, el('div', 'hire-note', `Натисніть на військо, щоб побачити його характеристики. «У бою» / «Запас» — змінити склад; ✕ — розпустити (двічі). Запас у бою викликати не можна.`),
    el('div', 'hire-total', `Утримання армії: ${formatMoney(lines.reduce((a, l) => a + l.total, 0))} на тиждень`));
  return root;
}

// Крамниця чар у місті — як найм робітників: кошик (− / +), гроші списуються лише після «Купити».
// Загальна кількість чар у героя обмежена магічною силою (spellLimit). onBuy(cart) — cart: { spellId: кількість }.
// onDetails(id, cart) — натиснули на значок чар (відкривається вікно купівлі цих чар з описом); start — кошик, щоб не губити вибір.
export function buildSpellShopView(state, city, onBuy, onDetails = null, start = null) {
  const root = el('div', 'hire');
  const goods = citySpells(city); // у місті лише кілька видів чар
  const gold = state.economy.gold, limit = spellLimit(state.hero), have = spellCount(state.spells);
  root.append(el('div', '', `Гроші: ${formatMoney(gold)} · Магічна сила: ${state.hero.magic}`));
  const cart = Object.fromEntries(goods.map((s) => [s.id, start?.[s.id] ?? 0]));
  const picked = () => goods.reduce((a, s) => a + cart[s.id], 0);
  if (picked() > limit - have) for (const s of goods) cart[s.id] = 0; // кошик більше не вміщується (щойно купили окремо)
  const cost = () => goods.reduce((a, s) => a + cart[s.id] * s.price, 0);
  const room = (s) => Math.min(limit - have - picked(), Math.floor((gold - cost()) / s.price));
  const limitEl = el('div', 'hire-note');
  const table = el('table', 'army-list spell-shop');
  const head = el('tr');
  for (const h of ['Чари', 'Ціна', 'У вас', 'Беремо']) head.append(el('th', '', h));
  table.append(head);
  const total = el('div', 'hire-total');
  const buy = el('button', 'btn btn-wide');
  const refresh = [];
  const update = () => {
    refresh.forEach((f) => f());
    const c = cost(), n = picked();
    limitEl.textContent = `Чар у вас: ${have + n} з ${limit} (ліміт = магічна сила${OPTIONS.spellLimitPerMagic !== 1 ? ` × ${OPTIONS.spellLimitPerMagic}` : ''}).`;
    total.textContent = n ? `Обрано: ${n} · разом ${formatMoney(c)} грошинок` : have >= limit ? 'Більше чар не вміститься — збільште магічну силу' : 'Оберіть чари (+ / −)';
    buy.textContent = n ? `Купити за ${formatMoney(c)}` : 'Купити';
    buy.disabled = !n;
  };
  for (const s of goods) {
    const tr = el('tr');
    const cell = el('td');
    const count = el('span', 'cart-count', '0');
    // «Макс» і точна кількість — у вікні цих чар (торкнутись значка); тут лише − / +, щоб таблиця вміщалась на телефоні.
    const minus = el('button', '', '−'), plus = el('button', '', '+');
    minus.addEventListener('click', () => { cart[s.id] = Math.max(0, cart[s.id] - 1); update(); });
    plus.addEventListener('click', () => { if (room(s) > 0) cart[s.id]++; update(); });
    refresh.push(() => { count.textContent = String(cart[s.id]); minus.disabled = !cart[s.id]; plus.disabled = room(s) < 1; });
    cell.append(minus, ' ', count, ' ', plus);
    const name = el('td', 'spell-name');
    const zoom = el('button', 'troop-zoom spell-zoom');
    zoom.title = 'Докладніше і купити';
    zoom.setAttribute('aria-label', `${s.name}: опис і купівля`);
    zoom.append(spellIcon(s.id, 38), el('span', 'troop-zoom-mark', 'i'));
    zoom.addEventListener('click', () => onDetails?.(s.id, { ...cart }));
    const label = el('div', '', s.name);
    label.append(el('div', 'spell-kind', s.type === 'battle' ? 'у бою' : 'на марші'));
    name.append(zoom, label);
    tr.append(name, el('td', '', formatMoney(s.price)), el('td', '', String(state.spells[s.id] ?? 0)), cell);
    table.append(tr);
  }
  buy.addEventListener('click', () => { if (cost() <= gold && picked() <= limit - have) onBuy({ ...cart }); });
  root.append(limitEl, table, total, buy, el('div', 'hire-note', 'Торкніться значка чар, щоб прочитати опис і купити одразу кілька.'));
  update();
  return root;
}

// Вікно купівлі одних чар — як найм війська: великий значок, опис, кількість (−10 −1 … +1 +10 «Макс») і «Купити».
// onBuy(n); inCart — скільки цих чар уже обрано в кошику крамниці (займають місце в ліміті).
export function buildSpellBuyView(state, id, { onBuy, inCart = 0, otherCart = 0 }) {
  const s = SPELL_BY_ID[id];
  const root = el('div', 'hire');
  const top = el('div', 'troop-head');
  top.append(spellIcon(id, 112, 'spell-icon spell-icon-big'));
  const title = el('div', 'troop-title');
  title.append(el('div', 'troop-name', s.name), el('div', 'hire-note', s.type === 'battle' ? 'бойові чари · застосовуються в бою' : 'чари на марші · застосовуються на карті'));
  top.append(title);
  root.append(top, el('div', 'spell-text', spellDescription(id, state.hero).replace(/^(На марші|У бою)\. /, '')));
  const limit = spellLimit(state.hero), have = spellCount(state.spells);
  const byLimit = Math.max(0, limit - have - otherCart), byGold = Math.floor(state.economy.gold / s.price);
  const max = Math.min(byLimit, byGold);
  root.append(
    el('div', '', `Ціна: ${formatMoney(s.price)} · гроші: ${formatMoney(state.economy.gold)}`),
    el('div', '', `Цих чар у вас: ${state.spells[id] ?? 0} · усіх чар: ${have} з ${limit} (ліміт = магічна сила ${state.hero.magic})`),
  );
  if (max <= 0) {
    root.append(el('div', 'hire-note', byLimit <= 0 ? 'Купити не можна: більше чар не вміститься — збільште магічну силу.' : 'Купити не можна: не вистачає грошей.'));
    return root;
  }
  let n = Math.max(1, Math.min(max, inCart || 1));
  const input = el('input');
  input.type = 'number'; input.min = '1'; input.max = String(max); input.inputMode = 'numeric';
  const total = el('div', 'hire-total');
  const btn = el('button', 'btn btn-wide');
  const set = (v) => {
    n = Math.max(1, Math.min(max, Math.floor(Number(v) || 1)));
    input.value = String(n);
    total.textContent = `Разом: ${formatMoney(n * s.price)} грошинок`;
    btn.textContent = `Купити ${n} за ${formatMoney(n * s.price)}`;
  };
  const step = (label, f) => { const b = el('button', '', label); b.addEventListener('click', () => set(f(n))); return b; };
  input.addEventListener('input', () => set(input.value));
  const row = el('div', 'hire-row');
  row.append(step('−10', (v) => v - 10), step('−1', (v) => v - 1), input, step('+1', (v) => v + 1), step('+10', (v) => v + 10), step('Макс', () => max));
  btn.addEventListener('click', () => onBuy(n));
  root.append(row, total, el('div', 'hire-note', `Максимум зараз: ${max} (${max === byLimit ? 'ліміт чар' : 'гроші'})`), btn);
  set(n);
  return root;
}

// Вікно міста: найм робітників. onHire(id, n).
// Найм робітників: спершу обираєте, скільки кого (кошик), і лише після «Купити» списуються гроші.
// onHire(cart) — cart: { workerId: кількість }.
export function buildCityView(state, city, onHire) {
  const root = el('div', 'hire');
  const gold = state.economy.gold;
  root.append(el('div', '', `Гроші: ${formatMoney(gold)}`));
  root.append(el('div', 'hire-note', 'Робітники: 1 робітник = 1 клітинка роботи (потім іде). Утримання не потрібне. Робота забирає день.'));
  const cart = Object.fromEntries(WORKERS.map((w) => [w.id, 0]));
  const cost = () => WORKERS.reduce((a, w) => a + cart[w.id] * w.price, 0);
  // Скільки ще можна додати цього типу: є в місті й вистачає грошей з урахуванням уже обраного.
  const room = (w) => Math.min(city.workers[w.id] - cart[w.id], Math.floor((gold - cost()) / w.price));
  const table = el('table', 'army-list');
  const head = el('tr');
  for (const h of ['Робітники', 'Ціна', 'У місті', 'У вас', 'Беремо']) head.append(el('th', '', h));
  table.append(head);
  const total = el('div', 'hire-total');
  const buy = el('button', 'btn btn-wide');
  const refresh = [];
  const update = () => {
    refresh.forEach((f) => f());
    const c = cost(), n = WORKERS.reduce((a, w) => a + cart[w.id], 0);
    total.textContent = n ? `Обрано: ${n} · разом ${formatMoney(c)} грошинок` : 'Оберіть робітників (+ / −)';
    buy.textContent = n ? `Купити за ${formatMoney(c)}` : 'Купити';
    buy.disabled = !n;
  };
  for (const w of WORKERS) {
    const tr = el('tr');
    const cell = el('td');
    const count = el('span', 'cart-count', '0');
    const minus = el('button', '', '−'), plus = el('button', '', '+'), all = el('button', '', 'Усі');
    minus.addEventListener('click', () => { cart[w.id] = Math.max(0, cart[w.id] - 1); update(); });
    plus.addEventListener('click', () => { if (room(w) > 0) cart[w.id]++; update(); });
    all.addEventListener('click', () => { cart[w.id] += Math.max(0, room(w)); update(); });
    refresh.push(() => { count.textContent = String(cart[w.id]); minus.disabled = !cart[w.id]; plus.disabled = all.disabled = room(w) < 1; });
    cell.append(minus, ' ', count, ' ', plus, ' ', all);
    tr.append(el('td', '', w.name), el('td', '', formatMoney(w.price)), el('td', '', String(city.workers[w.id])),
      el('td', '', String(state.workers[w.id])), cell);
    tr.firstChild.title = w.verb;
    table.append(tr);
  }
  buy.addEventListener('click', () => { if (cost() <= gold) onHire({ ...cart }); });
  root.append(table, total, buy);
  root.append(el('div', 'hire-note', WORKERS.map((w) => `${w.name} — ${w.verb}`).join(' · ')));
  root.append(el('div', 'hire-note', 'Будувати: кнопка «Будувати» або клавіша B, стоячи поруч із клітинкою.'));
  update();
  return root;
}

// Вікно будівництва: 3×3 напрямки навколо героя. onPick(dx, dy).
const ARROWS = { '-1,-1': '↖', '0,-1': '↑', '1,-1': '↗', '-1,0': '←', '1,0': '→', '-1,1': '↙', '0,1': '↓', '1,1': '↘' };
export function buildBuildView(state, jobAt, onPick) {
  const root = el('div', 'hire');
  root.append(el('div', '', 'У вас: ' + WORKERS.map((w) => `${w.name.toLowerCase()} ${state.workers[w.id]}`).join(', ')));
  const grid = el('div', 'build-grid');
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    if (!dx && !dy) { grid.append(el('div', 'build-hero', 'Герой')); continue; }
    const job = jobAt(state.hero.x + dx, state.hero.y + dy);
    const b = el('button', '', '');
    b.append(el('b', '', ARROWS[`${dx},${dy}`]), el('small', '', job.to ? job.worker.verb : job.reason));
    b.disabled = !job.to;
    b.addEventListener('click', () => onPick(dx, dy));
    grid.append(b);
  }
  root.append(grid);
  return root;
}

// Ринок міста. onDeal('buy' | 'sell', id, n).
export function buildMarketView(state, city, onDeal) {
  const root = el('div', 'hire');
  root.append(el('div', '', `Гроші: ${formatMoney(state.economy.gold)}`));
  root.append(el('div', 'hire-note', `Кожна угода змінює ціну на 5–20% і забирає годину. Продаєте за ${OPTIONS.sellPercent}% ціни.`));
  for (const g of GOODS) {
    const item = city.market[g.id];
    const have = state.cargo[g.id];
    const row = el('div', 'market-row');
    const trend = item.price > item.base ? ' ▲' : item.price < item.base ? ' ▼' : '';
    row.append(el('div', 'market-name', g.name),
      el('div', 'market-info', `купити ${formatMoney(buyPrice(item))}${trend} · продати ${formatMoney(sellPrice(item))} · у вас ${formatMoney(have)}`));
    const btns = el('div', 'market-btns');
    const maxBuy = Math.floor(state.economy.gold / buyPrice(item));
    for (const [label, kind, n, ok] of [
      ['+1', 'buy', 1, maxBuy >= 1], ['+10', 'buy', 10, maxBuy >= 10], ['Купити макс', 'buy', maxBuy, maxBuy >= 1],
      ['−1', 'sell', 1, have >= 1], ['Продати все', 'sell', have, have >= 1],
    ]) {
      const b = el('button', kind === 'sell' ? 'sell' : '', label);
      b.disabled = !ok;
      b.addEventListener('click', () => onDeal(kind, g.id, n));
      btns.append(b);
    }
    row.append(btns);
    root.append(row);
  }
  return root;
}

// Захоплений замок: гарнізон. Ліворуч — ваша армія (кнопка «Лишити»), праворуч — гарнізон («Забрати»).
// onMove(troopId, 'leave' | 'take').
export function buildGarrisonView(state, castle, onMove) {
  const root = el('div', 'hire');
  root.append(el('div', 'hire-note', `У замку можна лишити до ${OPTIONS.garrisonSquads} загонів. Гарнізону утримання не платять; загін переходить цілим.`));
  const section = (title, list, label, dir, can) => {
    root.append(el('div', 'hire-total', title));
    if (!list.length) { root.append(el('div', 'hire-note', 'Порожньо.')); return; }
    const table = el('table', 'army-list');
    for (const u of [...list].sort((a, b) => troopWeight(b.troop) * b.count - troopWeight(a.troop) * a.count)) {
      const tr = el('tr');
      const nameTd = el('td');
      const cell = el('div', 'troop-cell');
      cell.append(troopPortrait(u.troop, 32), el('span', '', TROOP_BY_ID[u.troop].name));
      nameTd.append(cell);
      const td = el('td');
      const b = el('button', '', label);
      b.disabled = !can(u);
      b.addEventListener('click', () => onMove(u.troop, dir));
      td.append(b);
      tr.append(nameTd, el('td', '', formatMoney(u.count)), td);
      table.append(tr);
    }
    root.append(table);
  };
  section(`Гарнізон: ${castle.army.length} з ${OPTIONS.garrisonSquads} загонів`, castle.army, 'Забрати', 'take', () => true);
  section('Ваша армія', state.army, 'Лишити', 'leave', (u) => canGarrison(castle, u.troop));
  return root;
}
