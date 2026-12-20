// Точка входу: збирає модулі разом і запускає ігровий цикл.
import { CONFIG } from './config.js';
import { createRenderer } from './render.js';
import { createMapFromRows, terrainAt } from './map.js';
import { TEST_MAP } from './maps/test-map.js';
import { createHero } from './hero.js';
import { createCamera, updateCamera } from './camera.js';
import { createInput } from './input.js';

const canvas = document.getElementById('game');
const hud = document.getElementById('hud');

const map = createMapFromRows(TEST_MAP);

// Увесь стан гри в одному об'єкті — так його буде легко зберігати (крок 5).
const state = {
  map,
  hero: createHero(map.start.x, map.start.y),
  camera: createCamera(),
};

const renderer = createRenderer(canvas);
const input = createInput(canvas);

function update(dt) {
  const dir = input.takeDirection();
  if (dir) {
    // Рух героя з'явиться на кроці 3.
  }
  updateCamera(state.camera, renderer.view, state.map, state.hero, CONFIG.tileSize, dt);
}

function updateHud() {
  const { hero } = state;
  const t = terrainAt(state.map, hero.x, hero.y);
  hud.textContent = `${state.map.name} · (${hero.x}, ${hero.y}) · ${t?.name ?? ''}`;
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
