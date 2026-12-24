// Поле бою: мальована трава (та сама, що на карті) з ледь помітною сіткою.
// Полотно готується по шматку за кадр і лишається до зміни розміру, тож бій відкривається без затримки.
import { paintTile, NEAR } from '../art/tile.js';
import { W, H } from './engine.js';

const SPAN = 2; // одна клітинка карти вкриває 2×2 клітинки поля
const GRASS = 'g'.repeat(NEAR.cols * NEAR.rows);

export function createField() {
  let canvas = null, key = '', left = [];

  function reset(size, dark) {
    canvas = document.createElement('canvas');
    canvas.width = size * W; canvas.height = size * H;
    const g = canvas.getContext('2d');
    g.fillStyle = dark ? '#4a4856' : '#668f3a';
    g.fillRect(0, 0, canvas.width, canvas.height);
    left = [];
    for (let y = 0; y < H / SPAN; y++) for (let x = 0; x < W / SPAN; x++) left.push([x, y]);
    left.forEach(([x, y]) => grid(g, size, x, y));
  }

  function grid(g, size, tx, ty) {
    for (let y = ty * SPAN; y < Math.min(H, (ty + 1) * SPAN); y++) for (let x = tx * SPAN; x < Math.min(W, (tx + 1) * SPAN); x++) {
      if ((x + y) % 2) { g.fillStyle = 'rgba(10,20,8,0.13)'; g.fillRect(x * size, y * size, size, size); }
      g.fillStyle = 'rgba(12,22,8,0.3)';
      if (x) g.fillRect(x * size, y * size, 1, size);
      if (y) g.fillRect(x * size, y * size, size, 1);
    }
  }

  return {
    draw(ctx, ox, oy, cell, dark) {
      const size = Math.max(8, Math.round(cell * Math.max(1, window.devicePixelRatio || 1)));
      if (key !== `${size}${dark}`) { key = `${size}${dark}`; reset(size, dark); }
      const next = left.shift();
      if (next) {
        const [x, y] = next, g = canvas.getContext('2d');
        g.drawImage(paintTile({ x: x + 40, y: y + 40, size: size * SPAN, near: GRASS, dark }), x * size * SPAN, y * size * SPAN);
        grid(g, size, x, y);
      }
      ctx.drawImage(canvas, ox, oy, cell * W, cell * H);
    },
  };
}
