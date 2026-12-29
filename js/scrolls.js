// Сувої: рідкісні знахідки на карті. Не зберігаються у збереженні (після завантаження розкладаються заново)
// і не показуються на огляді карти — їх можна побачити лише поруч із героєм. Читаються одразу при підборі.
import { OPTIONS } from './config.js';
import { freeTiles } from './chests.js';
import { CONTINENTS } from './continents.js';

const nextUnknown = (state) => {
  const i = CONTINENTS.findIndex((c, k) => !c.dark && !state.hero.maps.includes(k));
  return i < 0 ? null : i;
};

const rnd = (a, b, random) => a + Math.floor(random() * (b - a + 1));

export function scrollAt(map, x, y) {
  return map.scrolls?.find((s) => s.x === x && s.y === y) ?? null;
}

function spawnScroll(map, hero, random) {
  if (map.scrolls.length >= OPTIONS.maxScrolls) return null;
  const free = freeTiles(map, hero);
  if (!free.length) return null;
  const spot = free[Math.floor(random() * free.length)];
  map.scrolls.push(spot);
  return spot;
}

const nextDelay = (random) => rnd(OPTIONS.scrollEveryHours[0], OPTIONS.scrollEveryHours[1], random);

// Нова гра або завантаження: сувоїв ще немає, перший з'явиться згодом.
export function initScrolls(map, hoursLeft, random = Math.random) {
  map.scrolls = [];
  map.nextScrollAt = hoursLeft - nextDelay(random);
}

// Викликати після кожної витрати часу.
export function tickScrolls(map, hero, hoursLeft, random = Math.random) {
  while (hoursLeft <= map.nextScrollAt) {
    spawnScroll(map, hero, random);
    map.nextScrollAt -= nextDelay(random);
  }
}

// Що може бути в сувої. available — чи можливий цей вміст зараз; apply — застосовує й повертає текст.
export const SCROLL_CONTENTS = [
  {
    id: 'authority',
    available: () => true,
    apply(state) {
      const max = OPTIONS.scrollAuthorityMax[state.map.index ?? 0] ?? Infinity; // межа на один сувій за континентом
      const add = Math.min(max, Math.max(1, Math.round(state.hero.authority * OPTIONS.scrollAuthorityPercent / 100)));
      state.hero.authority += add;
      return `Гонець приніс звістку: ваш авторитет у військах зростає! Авторитет +${add} (тепер ${state.hero.authority}).`;
    },
  },
  {
    // Карта наступного (ще не відомого) континенту — тепер туди можна плисти кораблем.
    id: 'continentMap',
    available: (state) => nextUnknown(state) !== null,
    apply(state) {
      const i = nextUnknown(state);
      state.hero.maps.push(i);
      return `У сувої — карта континенту «${CONTINENTS[i].name}»! Тепер туди можна відплисти кораблем із міста біля моря.`;
    },
  },
];

// Герой підібрав сувій: прибираємо з карти, застосовуємо випадковий доступний вміст. Повертає текст.
export function readScroll(state, scroll, random = Math.random) {
  state.map.scrolls = state.map.scrolls.filter((s) => s !== scroll);
  const list = SCROLL_CONTENTS.filter((c) => c.available(state));
  return list[Math.floor(random() * list.length)].apply(state);
}
