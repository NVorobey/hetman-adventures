// Точка входу: збирає модулі разом і запускає ігровий цикл.
import { CONFIG, OPTIONS } from './config.js';
import { createClock, spendHours, weeksLeft, hoursToNextWeek, isTimeOver } from './time.js';
import { createRenderer } from './render.js';
import { createMapFromRows, terrainAt, cityAt, reveal } from './map.js';
import { TEST_MAP } from './maps/test-map.js';
import { createHero, tryMove, updateHero, isMoving, heroDrawPos } from './hero.js';
import { createCamera, updateCamera } from './camera.js';
import { createInput } from './input.js';
import { createUI } from './ui.js';
import { dwellingAt, discoverDwellings, troopName } from './dwellings.js';
import {
  SLOTS, saveToSlot, readSlot, deserialize, exportToFile, importFromFile, describeSave,
} from './save.js';

const canvas = document.getElementById('game');
const hud = document.getElementById('hud');
const clockEl = document.getElementById('clock');

// Увесь стан гри в одному об'єкті — його й зберігаємо (див. save.js).
const state = { map: null, hero: null, camera: createCamera(), clock: null };

// Для налагодження з консолі браузера: game.hero, game.map …
window.game = state;

const renderer = createRenderer(canvas);
const ui = createUI();
const input = createInput(canvas, document.getElementById('dpad'), {
  getTileSize: () => renderer.view.tile,
  // Герой завжди в центрі вікна огляду.
  getHeroScreenCenter: () => ({
    x: renderer.view.ox + renderer.view.size / 2,
    y: renderer.view.oy + renderer.view.size / 2,
  }),
});
input.onConfirm((code) => {
  if (ui.isOpen()) ui.close();
  else if (overviewOpen && code === 'Escape') toggleOverview(false);
  else if (code === 'Escape') openMenu();
});

// --- Огляд усієї карти (M або кнопка «Карта») ---
let overviewOpen = false;
const mapBtn = document.getElementById('map-btn');
function toggleOverview(open = !overviewOpen) {
  if (ui.isOpen()) return;
  overviewOpen = open;
  input.setEnabled(!open);
  mapBtn.classList.toggle('active', open);
  hud.hidden = open;
}
window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyM' && !e.repeat) { e.preventDefault(); toggleOverview(); }
});
mapBtn.addEventListener('click', () => toggleOverview());
canvas.addEventListener('pointerdown', () => { if (overviewOpen) toggleOverview(false); });

function enterCity(city) {
  input.setEnabled(false);
  ui.open(
    { heading: city.name, text: 'Тут згодом будуть найм військ, торгівля й контракти.' },
    () => input.setEnabled(true),
  );
}

function enterDwelling(d) {
  input.setEnabled(false);
  ui.open(
    { heading: 'Пірамідка', text: `Тут можна найняти: ${troopName(d)}. Сам найм з'явиться разом з армією та золотом.` },
    () => input.setEnabled(true),
  );
}

function update(dt) {
  const { hero } = state;
  if (updateHero(hero, dt)) {
    revealAroundHero();
    updateHud();
    autosaveSoon();
    const city = cityAt(state.map, hero.x, hero.y);
    const dwelling = dwellingAt(state.map, hero.x, hero.y);
    if (isTimeOver(state.clock)) gameOverByTime();
    else if (city) enterCity(city);
    else if (dwelling) enterDwelling(dwelling);
  }
  if (!isMoving(hero) && !ui.isOpen() && !overviewOpen && !isTimeOver(state.clock)) {
    const dir = input.takeDirection(CONFIG.comboDelay * 1000);
    if (dir) {
      const r = tryMove(hero, state.map, dir.dx, dir.dy);
      if (r.moved) spendTime(r.hours);
      else if (r.blocked) ui.toast(`Тут не пройти: ${r.blocked.name.toLowerCase()}`);
    }
  }
  updateCamera(state.camera, heroDrawPos(hero));
}

// --- Час ---
function spendTime(hours) {
  const before = weeksLeft(state.clock);
  spendHours(state.clock, hours);
  if (weeksLeft(state.clock) < before && !isTimeOver(state.clock)) {
    ui.toast(`Минув тиждень. Лишилось тижнів: ${weeksLeft(state.clock)}`);
  }
  updateClock();
}

function updateClock() {
  const c = state.clock;
  clockEl.innerHTML = '';
  const big = document.createElement('div');
  big.className = 'clock-weeks';
  big.textContent = `Тижнів: ${weeksLeft(c)}`;
  const small = document.createElement('div');
  small.className = 'clock-hours';
  small.textContent = `до кінця тижня: ${hoursToNextWeek(c)} год`;
  clockEl.append(big, small);
}

function gameOverByTime() {
  input.setEnabled(false);
  ui.open({ heading: 'Час вийшов', text: 'Тижні скінчилися. Гру завершено.' }, () => input.setEnabled(false));
}

// Відкриває туман у межах вікна огляду навколо героя.
// Тут же визначаємо тип війська в щойно знайдених пірамідках.
function revealAroundHero() {
  reveal(state.map, state.hero.x, state.hero.y, (CONFIG.viewTiles - 1) / 2);
  for (const d of discoverDwellings(state.map)) ui.toast(`Знайдено пірамідку: ${troopName(d)}`);
}

function updateHud() {
  const { hero } = state;
  const t = terrainAt(state.map, hero.x, hero.y);
  const city = cityAt(state.map, hero.x, hero.y);
  const d = dwellingAt(state.map, hero.x, hero.y);
  const place = city ? city.name : d ? `Пірамідка (${troopName(d)})` : t?.name ?? '';
  hud.textContent = `${state.map.name} · (${hero.x}, ${hero.y}) · ${place}`;
}

// --- Нова гра, збереження, завантаження ---
function newGame() {
  const map = createMapFromRows(TEST_MAP);
  state.map = map;
  state.hero = createHero(map.start.x, map.start.y);
  state.clock = createClock(OPTIONS.totalWeeks);
  afterStateChange();
}

function loadData(data) {
  const parts = deserialize(data); // кидає помилку, якщо дані зіпсовані
  // Старі збереження тестової карти (до пірамідок) — додаємо пірамідки з її поточної версії.
  if (parts.map.dwellings.length === 0 && parts.map.name === TEST_MAP.name) {
    parts.map.dwellings = createMapFromRows(TEST_MAP).dwellings;
  }
  state.map = parts.map;
  state.hero = createHero(parts.hero.x, parts.hero.y);
  state.clock = parts.clock;
  afterStateChange();
}

function afterStateChange() {
  if (overviewOpen) toggleOverview(false);
  input.setEnabled(!isTimeOver(state.clock));
  revealAroundHero();
  updateHud();
  updateClock();
}

// Автозбереження: не частіше ніж раз на 2 секунди, а також коли вкладку ховають/закривають.
let autosaveTimer = 0;
function autosaveSoon() {
  if (autosaveTimer) return;
  autosaveTimer = setTimeout(() => { autosaveTimer = 0; saveToSlot(SLOTS.auto, state); }, 2000);
}
function autosaveNow() {
  clearTimeout(autosaveTimer); autosaveTimer = 0;
  if (state.map) saveToSlot(SLOTS.auto, state);
}
window.addEventListener('pagehide', autosaveNow);
document.addEventListener('visibilitychange', () => { if (document.hidden) autosaveNow(); });

const describe = (slot) => describeSave(readSlot(slot), weeksLeft);
const resumeInput = () => input.setEnabled(!isTimeOver(state.clock));

function openMenu() {
  if (ui.isOpen()) return;
  if (overviewOpen) toggleOverview(false);
  input.setEnabled(false);
  const manual = readSlot(SLOTS.manual), auto = readSlot(SLOTS.auto);
  const tryLoad = (data, okText) => {
    ui.replaceClose();
    try { loadData(data); ui.toast(okText); } catch (e) { ui.toast(`Помилка: ${e.message}`); resumeInput(); }
  };
  ui.open({
    heading: 'Меню',
    closeLabel: 'Повернутися до гри',
    buttons: [
      { label: 'Зберегти гру', note: `зараз: ${describe(SLOTS.manual)}`, onClick() {
        ui.replaceClose();
        ui.toast(saveToSlot(SLOTS.manual, state) ? 'Гру збережено' : 'Не вдалося зберегти');
        resumeInput();
      } },
      { label: 'Завантажити збереження', note: describe(SLOTS.manual), disabled: !manual,
        onClick: () => tryLoad(manual, 'Збереження завантажено') },
      { label: 'Завантажити автозбереження', note: describe(SLOTS.auto), disabled: !auto,
        onClick: () => tryLoad(auto, 'Автозбереження завантажено') },
      { label: 'Нова гра', onClick: confirmNewGame },
      { label: 'Зберегти у файл', note: 'щоб перенести на інший пристрій', onClick() {
        ui.replaceClose(); exportToFile(state); resumeInput();
      } },
      { label: 'Завантажити з файлу', onClick() {
        ui.replaceClose(); resumeInput();
        importFromFile()
          .then((data) => { loadData(data); ui.toast('Гру завантажено з файлу'); })
          .catch((e) => ui.toast(`Помилка: ${e.message}`));
      } },
    ],
  }, resumeInput);
}

function confirmNewGame() {
  ui.replaceClose();
  ui.open({
    heading: 'Почати нову гру?',
    text: 'Поточний прогрес, якщо його не збережено, буде втрачено (автозбереження перезапишеться).',
    closeLabel: 'Скасувати',
    buttons: [{ label: 'Так, нова гра', onClick() { ui.replaceClose(); newGame(); autosaveNow(); ui.toast('Нова гра'); } }],
  }, resumeInput);
}

document.getElementById('menu-btn').addEventListener('click', openMenu);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  update(dt);
  if (overviewOpen) renderer.renderOverview(state, now / 1000);
  else renderer.render(state, now / 1000);
  requestAnimationFrame(frame);
}

// Старт: продовжуємо з автозбереження, якщо воно є.
const autoData = readSlot(SLOTS.auto);
let resumed = false;
if (autoData) {
  try { loadData(autoData); resumed = true; } catch (e) { console.warn('Автозбереження пошкоджене', e); }
}
if (!resumed) newGame();
else ui.toast('Продовжуємо гру (автозбереження)');
requestAnimationFrame(frame);
