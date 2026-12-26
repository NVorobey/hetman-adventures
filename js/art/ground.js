// Місцевість на екрані: кеш мальованих клітинок, рухома вода під ними.
// Клітинки малюють фонові потоки (worker.js, до трьох одразу); якщо браузер цього не вміє — головний потік, по одній за кадр.
import { CONFIG } from '../config.js';
import { paintTile, CELL, NEAR } from './tile.js';
import { paintWater, WATER_SPAN } from './water.js';

const MAX_SIZE = 256;   // найбільша клітинка в пікселях
const CACHE_LIMIT = 260; // клітинок у пам'яті (≈ 65 МБ за найбільшого розміру)
const AHEAD = 3;        // на скільки клітинок за краєм вікна готуємо наперед
const PER_WORKER = 2;   // завдань у потоку водночас: більше — нові (ближчі) чекали б за старими
const FLAT = { g: '#658f38', d: '#d0ab6d', F: '#2c4a26', M: '#7d7066', h: '#9a6a3c', v: '#9a6a3c', H: '#9a6a3c', V: '#9a6a3c', a: '#9a6a3c', b: '#9a6a3c', A: '#9a6a3c', B: '#9a6a3c' };
const FLAT_DARK = { g: '#5b5a66', d: '#8a7a78', F: '#33323f', M: '#7d7690', h: '#6d6070', v: '#6d6070', H: '#6d6070', V: '#6d6070', a: '#6d6070', b: '#6d6070', A: '#6d6070', B: '#6d6070' };

export function createGround() {
  const cache = new Map();  // ключ → зображення (порядок — від найдавніше вживаного)
  const latest = new Map(); // «x,y» → останній готовий ключ: показуємо його, доки малюється новий
  const flying = new Map(); // ключ → завдання, що зараз у потоці
  let queue = [], workers = [];

  function startWorkers() {
    if (typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined') return;
    const count = Math.max(1, Math.min(3, (navigator.hardwareConcurrency || 2) - 1));
    try {
      for (let n = 0; n < count; n++) {
        const w = { thread: new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }), jobs: 0 };
        w.thread.onmessage = ({ data }) => {
          const job = flying.get(data.key);
          w.jobs--;
          flying.delete(data.key);
          if (job) store(job, data.images);
          pump();
        };
        w.thread.onerror = (e) => { // не запустився — далі малює головний потік
          e.preventDefault?.();
          workers.forEach((o) => o.thread.terminate());
          workers = []; flying.clear();
        };
        workers.push(w);
      }
    } catch { workers = []; }
  }

  function store(job, images) {
    cache.set(job.key, images);
    if (job.kind === 'tile') latest.set(job.place, job.key);
    for (const [key, old] of cache) {
      if (cache.size <= CACHE_LIMIT) break;
      cache.delete(key);
      old.forEach((i) => i.close?.());
    }
  }

  function pump() {
    while (queue.length) {
      const w = workers.reduce((a, o) => (!a || o.jobs < a.jobs ? o : a), null);
      if (!w || w.jobs >= PER_WORKER) return;
      const job = queue.shift();
      w.jobs++;
      flying.set(job.key, job);
      w.thread.postMessage(job);
    }
  }

  function pumpHere() { // без фонового потоку: одне завдання за кадр
    const job = queue.shift();
    if (!job) return;
    if (job.kind === 'water') { const w = paintWater(job); store(job, [w.base, w.crest]); } else store(job, [paintTile(job)]);
  }

  function use(key) {
    const hit = cache.get(key);
    if (hit) { cache.delete(key); cache.set(key, hit); } // щойно вжите — у кінець черги на видалення
    return hit;
  }

  const code = (map, x, y) => (x >= 0 && y >= 0 && x < map.width && y < map.height ? CELL[map.tiles[y * map.width + x]] : 'W'); // за краєм — море

  function tileJob(map, x, y, size, dark) {
    let near = '';
    for (let r = 0; r < NEAR.rows; r++) for (let c = 0; c < NEAR.cols; c++) near += code(map, x - NEAR.left + c, y - NEAR.top + r);
    const place = `${dark ? 'd' : ''}${size}:${x},${y}`;
    // Сусіди — частина ключа: змінилася місцевість (міст, канал, вирубка) — клітинка перемалюється сама.
    return { kind: 'tile', key: `${place}:${near}`, place, x, y, size, near, dark };
  }
  const openSea = (near) => !/[^W]/.test(near);

  // Малює місцевість. sx, sy — екранні координати клітинки; tile — її розмір; dpr — щільність пікселів.
  function draw(ctx, { map, dark, camera, sx, sy, tile, dpr, time }) {
    const n = CONFIG.viewTiles, size = Math.min(MAX_SIZE, Math.max(64, Math.round(tile * dpr)));
    const x0 = Math.floor(camera.x), y0 = Math.floor(camera.y), x1 = Math.ceil(camera.x + n) - 1, y1 = Math.ceil(camera.y + n) - 1;
    const wanted = [];
    const visible = [];
    for (let y = y0 - AHEAD; y <= y1 + AHEAD; y++) for (let x = x0 - AHEAD; x <= x1 + AHEAD; x++) {
      const job = tileJob(map, x, y, size, dark), seen = x >= x0 && x <= x1 && y >= y0 && y <= y1;
      if (seen) visible.push(job);
      if (openSea(job.near) || cache.has(job.key) || flying.has(job.key)) continue;
      job.rank = Math.hypot(x + 0.5 - camera.x - n / 2, y + 0.5 - camera.y - n / 2) + (seen ? 0 : 100);
      wanted.push(job);
    }
    wanted.sort((a, b) => a.rank - b.rank);
    const wsize = size * WATER_SPAN, wkey = `water${dark ? 'd' : ''}${wsize}`;
    const water = use(wkey);
    if (!water && !flying.has(wkey)) wanted.unshift({ kind: 'water', key: wkey, size: wsize, dark });
    queue = wanted;
    if (workers.length) pump(); else pumpHere();

    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'medium';
    if (visible.some((j) => j.near.includes('W') || /[hvab]/.test(j.near))) {
      ctx.fillStyle = dark ? '#262a48' : '#235c86';
      ctx.fillRect(sx(x0), sy(y0), sx(x1 + 1) - sx(x0), sy(y1 + 1) - sy(y0));
      if (water) {
        drift(ctx, water[0], time * 0.035, time * 0.02 + Math.sin(time * 0.6) * 0.02);
        drift(ctx, water[1], -time * 0.05, time * 0.012 - Math.sin(time * 0.8) * 0.03);
      }
    }
    for (const job of visible) {
      if (openSea(job.near)) continue;
      const px = sx(job.x), py = sy(job.y), w = sx(job.x + 1) - px, h = sy(job.y + 1) - py;
      const image = use(job.key) ?? use(latest.get(job.place));
      if (image) { ctx.drawImage(image[0], px, py, w, h); continue; }
      const flat = (dark ? FLAT_DARK : FLAT)[code(map, job.x, job.y)]; // ще не намальовано — рівний колір
      if (flat) { ctx.fillStyle = flat; ctx.fillRect(px, py, w, h); }
    }
    ctx.restore();

    function drift(g, image, dx, dy) {
      const mod = (v) => ((v % WATER_SPAN) + WATER_SPAN) % WATER_SPAN;
      const ox = mod(dx), oy = mod(dy), at = (v) => Math.floor(v / WATER_SPAN) * WATER_SPAN;
      const px = (v) => sx(0) + Math.round(v * tile * dpr) / dpr, py = (v) => sy(0) + Math.round(v * tile * dpr) / dpr;
      for (let y = at(y0 - oy); y + oy < y1 + 1; y += WATER_SPAN) for (let x = at(x0 - ox); x + ox < x1 + 1; x += WATER_SPAN) {
        g.drawImage(image, px(x + ox), py(y + oy), px(x + ox + WATER_SPAN) - px(x + ox), py(y + oy + WATER_SPAN) - py(y + oy));
      }
    }
  }

  startWorkers();
  return { draw };
}
