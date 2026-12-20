// Шар малювання. Логіка гри нічого не знає про canvas —
// згодом тут можна буде замінити прості плитки на якісні спрайти.
import { CONFIG } from './config.js';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { width: 0, height: 0, dpr: 1 };

  function resize() {
    view.dpr = Math.max(1, window.devicePixelRatio || 1);
    view.width = canvas.clientWidth;
    view.height = canvas.clientHeight;
    canvas.width = Math.round(view.width * view.dpr);
    canvas.height = Math.round(view.height * view.dpr);
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    ctx.imageSmoothingEnabled = false;
  }

  function clear() {
    ctx.fillStyle = CONFIG.background;
    ctx.fillRect(0, 0, view.width, view.height);
  }

  // Тимчасова сітка, поки немає карти (крок 2).
  function drawGrid() {
    const s = CONFIG.tileSize;
    ctx.strokeStyle = CONFIG.gridColor;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0.5; x < view.width; x += s) { ctx.moveTo(x, 0); ctx.lineTo(x, view.height); }
    for (let y = 0.5; y < view.height; y += s) { ctx.moveTo(0, y); ctx.lineTo(view.width, y); }
    ctx.stroke();
  }

  function render(/* state */) {
    clear();
    drawGrid();
  }

  resize();
  window.addEventListener('resize', resize);

  return { ctx, view, render, resize };
}
