// Точка входу: збирає модулі разом і запускає ігровий цикл.
import { CONFIG } from './config.js';
import { createRenderer } from './render.js';
import { createMapFromRows, terrainAt, cityAt } from './map.js';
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
  tileSize: CONFIG.tileSize,
  getHeroScreenCenter() {
    const p = heroDrawPos(state.hero);
    return {
      x: (p.x + 0.5) * CONFIG.tileSize - state.camera.x,
      y: (p.y + 0.5) * CONFIG.tileSize - state.camera.y,
    };
  },
});
input.onConfirm(() => { if (ui.isOpen()) ui.close(); });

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
    updateHud();
    const city = cityAt(state.map, hero.x, hero.y);
    if (city) enterCity(city);
  }
  if (!isMoving(hero) && !ui.isOpen()) {
    const dir = input.takeDirection(CONFIG.comboDelay * 1000);
    if (dir) {
      const r = tryMove(hero, state.map, dir.dx, dir.dy);
      if (!r.moved && r.blocked) ui.toast(`Тут не пройти: ${r.blocked.name.toLowerCase()}`);
    }
  }
  updateCamera(state.camera, renderer.view, state.map, heroDrawPos(hero), CONFIG.tileSize, dt);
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
  renderer.render(state, now / 1000);
  requestAnimationFrame(frame);
}

updateHud();
requestAnimationFrame(frame);
