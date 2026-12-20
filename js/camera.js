// Камера: герой завжди в центрі вікна огляду CONFIG.viewTiles × CONFIG.viewTiles.
// Координати камери — у клітинках (лівий верхній кут видимої області, може бути дробовим).
import { CONFIG } from './config.js';

export function createCamera() {
  return { x: 0, y: 0 };
}

export function updateCamera(camera, focus) {
  const half = (CONFIG.viewTiles - 1) / 2;
  camera.x = focus.x - half;
  camera.y = focus.y - half;
}
