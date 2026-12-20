// Торгівля: у кожному місті свої ціни на 7 товарів.
// Після кожної угоди ціна змінюється на 5–20% (купівля — вгору, продаж — вниз), стелі немає,
// знизу — minPricePercent від базової. Через 2–10 тижнів після першої угоди ціна скидається до базової.
// Герой продає дешевше, ніж купує (sellPercent), щоб не можна було заробити, купуючи й продаючи в одному місті.
import { OPTIONS } from './config.js';
import { HOURS_PER_WEEK } from './time.js';

export const GOODS = [
  { id: 'fruit', name: 'Фрукти', base: 20 },
  { id: 'sweets', name: 'Солодощі', base: 40 },
  { id: 'wine', name: 'Вино', base: 80 },
  { id: 'velvet', name: 'Оксамит', base: 150 },
  { id: 'jewels', name: 'Прикраси', base: 300 },
  { id: 'arms', name: 'Зброя', base: 500 },
  { id: 'pearls', name: 'Перли', base: 900 },
];
export const GOOD_BY_ID = Object.fromEntries(GOODS.map((g) => [g.id, g]));
export const emptyCargo = () => Object.fromEntries(GOODS.map((g) => [g.id, 0]));

const between = (random, [a, b]) => a + random() * (b - a);

// Базові ціни міст: загальна ціна товару × випадковий множник (у кожному місті свій).
export function initMarkets(map, random = Math.random) {
  for (const c of map.cities) {
    c.market = Object.fromEntries(GOODS.map((g) => {
      const base = Math.max(1, Math.round(g.base * between(random, OPTIONS.cityPriceSpread)));
      return [g.id, { base, price: base, resetAt: null }];
    }));
  }
}

export const minPrice = (item) => Math.max(1, Math.round(item.base * OPTIONS.minPricePercent / 100));
export const buyPrice = (item) => item.price;
export const sellPrice = (item) => Math.max(1, Math.floor(item.price * OPTIONS.sellPercent / 100));

// Після угоди: ціна змінюється на 5–20% і (якщо ще не заплановано) призначається скидання через 2–10 тижнів.
function afterDeal(item, up, hoursLeft, random) {
  const k = between(random, OPTIONS.priceChangePercent) / 100;
  item.price = Math.max(minPrice(item), Math.round(item.price * (up ? 1 + k : 1 - k)));
  if (item.resetAt === null) {
    const weeks = Math.round(between(random, OPTIONS.priceResetWeeks));
    item.resetAt = hoursLeft - weeks * HOURS_PER_WEEK;
  }
}

// Купівля n одиниць за поточною ціною. Повертає { n, cost, before, after } (n = 0 — не вистачає грошей).
export function buy(state, city, id, n, random = Math.random) {
  const item = city.market[id];
  const before = buyPrice(item);
  n = Math.min(n, Math.floor(state.economy.gold / before));
  if (n <= 0) return { n: 0 };
  state.economy.gold -= n * before;
  state.cargo[id] += n;
  afterDeal(item, true, state.clock.hoursLeft, random);
  return { n, cost: n * before, before, after: buyPrice(item) };
}

export function sell(state, city, id, n, random = Math.random) {
  const item = city.market[id];
  const before = sellPrice(item);
  n = Math.min(n, state.cargo[id]);
  if (n <= 0) return { n: 0 };
  state.economy.gold += n * before;
  state.cargo[id] -= n;
  afterDeal(item, false, state.clock.hoursLeft, random);
  return { n, cost: n * before, before, after: sellPrice(item) };
}

// Час іде: ціни, яким настав строк, повертаються до базових.
export function tickMarkets(map, hoursLeft) {
  for (const c of map.cities) {
    for (const item of Object.values(c.market)) {
      if (item.resetAt !== null && hoursLeft <= item.resetAt) { item.price = item.base; item.resetAt = null; }
    }
  }
}
