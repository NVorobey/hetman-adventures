// Точка входу: збирає модулі разом і запускає ігровий цикл.
import { createRenderer } from './render.js';
import { createMap } from './map.js';
import { createHero } from './hero.js';
import { createInput } from './input.js';

const canvas = document.getElementById('game');

const state = {
  map: createMap(),
  hero: createHero(),
};

const renderer = createRenderer(canvas);
const input = createInput(canvas);

function update() {
  const dir = input.takeDirection();
  if (dir) {
    // Рух героя з'явиться на кроці 3.
  }
}

function frame() {
  update();
  renderer.render(state);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
