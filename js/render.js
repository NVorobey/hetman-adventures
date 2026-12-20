// Шар малювання. Логіка гри нічого не знає про canvas —
// згодом прості фігури тут можна буде замінити на якісні спрайти.
import { CONFIG } from './config.js';
import { TERRAIN } from './terrain.js';
import { heroDrawPos } from './hero.js';

// Стабільне «випадкове» число для клітинки, щоб візерунок не мерехтів.
function hash(x, y) {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = (h ^ (h >>> 13)) * 1274126177;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

function shade(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  const f = (c) => Math.max(0, Math.min(255, Math.round(c + amount)));
  return `rgb(${f(n >> 16)}, ${f((n >> 8) & 255)}, ${f(n & 255)})`;
}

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

  function drawTile(terrainId, x, y, px, py, s, time) {
    const t = TERRAIN[terrainId];
    const r = hash(x, y);
    ctx.fillStyle = shade(t.color, (r - 0.5) * 14);
    ctx.fillRect(px, py, s, s);

    switch (terrainId) {
      case 'grass':
        if (r > 0.6) {
          ctx.fillStyle = shade(t.color, 22);
          ctx.fillRect(px + s * r * 0.7, py + s * 0.3, 2, 4);
          ctx.fillRect(px + s * 0.25, py + s * (0.4 + r * 0.4), 2, 4);
        }
        break;
      case 'sand':
        ctx.fillStyle = shade(t.color, -25);
        ctx.fillRect(px + s * 0.3, py + s * r * 0.8, 2, 2);
        ctx.fillRect(px + s * (0.5 + r * 0.3), py + s * 0.6, 2, 2);
        break;
      case 'water': {
        ctx.strokeStyle = 'rgba(255,255,255,0.18)';
        ctx.lineWidth = 2;
        const off = Math.sin(time * 1.5 + x * 0.7 + y * 0.4) * s * 0.08;
        ctx.beginPath();
        ctx.moveTo(px + s * 0.2 + off, py + s * (0.3 + r * 0.4));
        ctx.lineTo(px + s * 0.45 + off, py + s * (0.3 + r * 0.4));
        ctx.stroke();
        break;
      }
      case 'forest':
        for (const [fx, fy] of [[0.3, 0.38], [0.7, 0.42], [0.5, 0.72]]) {
          const cx = px + s * fx, cy = py + s * fy;
          ctx.fillStyle = '#5a3d22';
          ctx.fillRect(cx - 1.5, cy + s * 0.08, 3, s * 0.12);
          ctx.fillStyle = shade('#2d6329', (r - 0.5) * 20);
          ctx.beginPath();
          ctx.moveTo(cx, cy - s * 0.2);
          ctx.lineTo(cx - s * 0.15, cy + s * 0.1);
          ctx.lineTo(cx + s * 0.15, cy + s * 0.1);
          ctx.fill();
        }
        break;
      case 'mountain':
        ctx.fillStyle = '#6c665d';
        ctx.beginPath();
        ctx.moveTo(px + s * 0.08, py + s * 0.88);
        ctx.lineTo(px + s * 0.45, py + s * 0.18);
        ctx.lineTo(px + s * 0.82, py + s * 0.88);
        ctx.fill();
        ctx.fillStyle = '#eeeae2';
        ctx.beginPath();
        ctx.moveTo(px + s * 0.33, py + s * 0.4);
        ctx.lineTo(px + s * 0.45, py + s * 0.18);
        ctx.lineTo(px + s * 0.57, py + s * 0.4);
        ctx.fill();
        break;
    }
  }

  // Дерев'яний причал у бік води.
  function drawPier(px, py, s, { dx, dy }) {
    ctx.fillStyle = '#8a6239';
    const cx = px + s / 2, cy = py + s / 2;
    if (dx) ctx.fillRect(dx > 0 ? cx : cx - s * 0.95, cy + s * 0.2, s * 0.95, s * 0.14);
    else ctx.fillRect(cx - s * 0.07, dy > 0 ? cy : cy - s * 0.95, s * 0.14, s * 0.95);
  }

  function drawCity(px, py, s) {
    const wall = '#c9b48a', dark = '#7a6847', roof = '#a8322d';
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(px + s * 0.12, py + s * 0.82, s * 0.8, s * 0.08);
    ctx.fillStyle = wall;
    ctx.fillRect(px + s * 0.15, py + s * 0.45, s * 0.7, s * 0.4);
    ctx.fillRect(px + s * 0.12, py + s * 0.3, s * 0.18, s * 0.55);
    ctx.fillRect(px + s * 0.7, py + s * 0.3, s * 0.18, s * 0.55);
    ctx.fillStyle = roof;
    for (const tx of [0.12, 0.7]) {
      ctx.beginPath();
      ctx.moveTo(px + s * (tx - 0.02), py + s * 0.3);
      ctx.lineTo(px + s * (tx + 0.09), py + s * 0.12);
      ctx.lineTo(px + s * (tx + 0.2), py + s * 0.3);
      ctx.fill();
    }
    ctx.fillStyle = dark;
    ctx.fillRect(px + s * 0.42, py + s * 0.6, s * 0.16, s * 0.25);
  }

  function drawHero(px, py, s, time) {
    const bob = Math.sin(time * 3) * s * 0.03;
    px = Math.round(px); py = Math.round(py);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(px + s / 2, py + s * 0.85, s * 0.25, s * 0.08, 0, 0, Math.PI * 2);
    ctx.fill();
    // древко й прапор
    ctx.fillStyle = '#3b2a1a';
    ctx.fillRect(px + s * 0.66, py + s * 0.12 + bob, 2, s * 0.5);
    ctx.fillStyle = '#f2c230';
    ctx.fillRect(px + s * 0.67, py + s * 0.12 + bob, s * 0.2, s * 0.12);
    // фігура героя
    ctx.fillStyle = '#2a4fa8';
    ctx.beginPath();
    ctx.arc(px + s / 2, py + s * 0.55 + bob, s * 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#f2c230';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#f0d2b0';
    ctx.beginPath();
    ctx.arc(px + s / 2, py + s * 0.32 + bob, s * 0.11, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawLabel(text, cx, y) {
    ctx.font = '600 12px system-ui, sans-serif';
    const w = ctx.measureText(text).width + 8;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(cx - w / 2, y, w, 16);
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, cx, y + 8);
  }

  function render(state, time) {
    const { map, hero, camera } = state;
    const s = CONFIG.tileSize;
    ctx.fillStyle = CONFIG.background;
    ctx.fillRect(0, 0, view.width, view.height);

    // Цілі пікселі, щоб між плитками не було щілин.
    const camX = Math.round(camera.x), camY = Math.round(camera.y);
    const x0 = Math.max(0, Math.floor(camX / s)), y0 = Math.max(0, Math.floor(camY / s));
    const x1 = Math.min(map.width - 1, Math.floor((camX + view.width) / s));
    const y1 = Math.min(map.height - 1, Math.floor((camY + view.height) / s));

    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        drawTile(map.tiles[y * map.width + x], x, y, x * s - camX, y * s - camY, s, time);
      }
    }
    for (const c of map.cities) {
      if (c.x < x0 - 1 || c.x > x1 + 1 || c.y < y0 - 1 || c.y > y1 + 1) continue;
      if (c.coast) drawPier(c.x * s - camX, c.y * s - camY, s, c.coast);
      drawCity(c.x * s - camX, c.y * s - camY, s);
      drawLabel(c.name, (c.x + 0.5) * s - camX, (c.y + 1) * s - camY + 2);
    }
    const hp = heroDrawPos(hero);
    drawHero(hp.x * s - camX, hp.y * s - camY, s, time);
  }

  resize();
  window.addEventListener('resize', resize);

  return { ctx, view, render, resize };
}
