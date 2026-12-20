// Точка входу: збирає модулі разом і запускає ігровий цикл.
import { CONFIG } from './config.js';
import { createRenderer } from './render.js';
import { createMapFromRows, terrainAt, cityAt, reveal } from './map.js';
import { TEST_MAP } from './maps/test-map.js';
import { createHero, tryMove, updateHero, isMoving, heroDrawPos } from './hero.js';
import { createCamera, updateCamera } from './camera.js';
import { createInput } from './input.js';
import { createUI } from './ui.js';

const canvas = document.getElementById('game');
const hud = document.getElementById('hud');

const map = createMapFromRows(TEST_MAP);

// Увесь стан гри в одному об'єкті — так його буде легко зберігати (крок 5).
const state = {
  map,
  hero: createHero(map.start.x, map.start.y),
  camera: createCamera(),
};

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

function update(dt) {
  const { hero } = state;
  if (updateHero(hero, dt)) {
    revealAroundHero();
    updateHud();
    const city = cityAt(state.map, hero.x, hero.y);
    if (city) enterCity(city);
  }
  if (!isMoving(hero) && !ui.isOpen() && !overviewOpen) {
    const dir = input.takeDirection(CONFIG.comboDelay * 1000);
    if (dir) {
      const r = tryMove(hero, state.map, dir.dx, dir.dy);
      if (!r.moved && r.blocked) ui.toast(`Тут не пройти: ${r.blocked.name.toLowerCase()}`);
    }
  }
  updateCamera(state.camera, heroDrawPos(hero));
}

// Відкриває туман у межах вікна огляду навколо героя.
function revealAroundHero() {
  reveal(state.map, state.hero.x, state.hero.y, (CONFIG.viewTiles - 1) / 2);
}

function updateHud() {
  const { hero } = state;
  const t = terrainAt(state.map, hero.x, hero.y);
  const city = cityAt(state.map, hero.x, hero.y);
  hud.textContent = `${state.map.name} · (${hero.x}, ${hero.y}) · ${city ? city.name : t?.name ?? ''}`;
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  update(dt);
  if (overviewOpen) renderer.renderOverview(state, now / 1000);
  else renderer.render(state, now / 1000);
  requestAnimationFrame(frame);
}

revealAroundHero();
updateHud();
requestAnimationFrame(frame);
