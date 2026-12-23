// Шар малювання. Логіка гри нічого не знає про canvas —
// згодом прості фігури тут можна буде замінити на якісні спрайти.
import { CONFIG } from './config.js';
import { TERRAIN } from './terrain.js';
import { heroDrawPos } from './hero.js';
import { TROOP_BY_ID } from './troops.js';
import { leaderOf, sizeWord } from './enemies.js';
import { VILLAIN_BY_ID } from './villains.js';
import { continentOf } from './continents.js';
import { PAIR_COLORS } from './teleports.js';
import { drawSprite } from './sprites.js';

// Герой-вершник: піксель-арт 128×128, 256 кольорів (assets/hero.png). Поки не завантажився — простий малюнок.
const heroImg = new Image();
heroImg.src = 'assets/hero.png';
// Ворожий загін на карті — завжди один і той самий воїн (не залежить від складу війська).
// Атлас місцевості 128×128 (assets/terrain.png): рядок — тип, стовпчик — варіант (у воді — кадр хвиль).
const terrainImg = new Image();
terrainImg.src = 'assets/terrain.png';
const ATLAS_ROW = { grass: 0, desert: 1, water: 2, forest: 3, mountain: 4 };
// Темний континент: той самий атлас, знебарвлений і затемнений (готуємо один раз).
const DARK_TINT = '#6f6690';
let darkAtlas = null;
function terrainAtlas(dark) {
  if (!dark || !terrainImg.complete || !terrainImg.naturalWidth) return terrainImg;
  if (!darkAtlas) {
    darkAtlas = document.createElement('canvas');
    darkAtlas.width = terrainImg.naturalWidth; darkAtlas.height = terrainImg.naturalHeight;
    const g = darkAtlas.getContext('2d');
    g.drawImage(terrainImg, 0, 0);
    g.globalAlpha = 0.65; g.globalCompositeOperation = 'color'; g.fillStyle = DARK_TINT;
    g.fillRect(0, 0, darkAtlas.width, darkAtlas.height);
    g.globalAlpha = 1; g.globalCompositeOperation = 'multiply'; g.fillStyle = '#a096bb';
    g.fillRect(0, 0, darkAtlas.width, darkAtlas.height);
    g.globalCompositeOperation = 'destination-in'; // прозорі клітинки лишаються прозорими
    g.drawImage(terrainImg, 0, 0);
  }
  return darkAtlas;
}
const DARK_COLORS = { grass: '#5b5a66', desert: '#8a7a78', forest: '#33323f', mountain: '#7d7690', water: '#262a48' };
const overviewColor = (id, dark) => (dark && DARK_COLORS[id]) || TERRAIN[id].color;
const enemyImg = new Image();
enemyImg.src = 'assets/enemy.png';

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
  // tile — розмір клітинки на екрані; ox, oy, size — квадратне вікно огляду.
  const view = { width: 0, height: 0, dpr: 1, tile: 48, ox: 0, oy: 0, size: 0 };

  function resize() {
    view.dpr = Math.max(1, window.devicePixelRatio || 1);
    view.width = canvas.clientWidth;
    view.height = canvas.clientHeight;
    canvas.width = Math.round(view.width * view.dpr);
    canvas.height = Math.round(view.height * view.dpr);
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    ctx.imageSmoothingEnabled = false;
    // Вікно огляду: рівно viewTiles × viewTiles клітинок, вписане в екран.
    // У портретному режимі (телефон) не ховаємо карту під кнопками вгорі й хрестиком унизу.
    let top = 0, bottom = view.height;
    if (view.height > view.width) {
      const bar = document.querySelector('.top-right')?.getBoundingClientRect();
      const pad = document.getElementById('dpad');
      const padRect = pad && pad.offsetParent ? pad.getBoundingClientRect() : null;
      if (bar) top = Math.ceil(bar.bottom) + 6;
      if (padRect) bottom = Math.floor(padRect.top) - 6;
      if (bottom - top < view.width * 0.75) { top = 0; bottom = view.height; } // місця замало — як раніше
    }
    const avail = bottom - top;
    view.tile = Math.floor(Math.min(view.width, avail) / CONFIG.viewTiles);
    view.size = view.tile * CONFIG.viewTiles;
    view.ox = Math.floor((view.width - view.size) / 2);
    view.oy = top + Math.floor((avail - view.size) / 2);
  }

  // Малює щось, намальоване в базовому розмірі artSize, у клітинці розміру view.tile.
  function scaled(px, py, fn) {
    const k = view.tile / CONFIG.artSize;
    ctx.save();
    ctx.translate(px, py);
    ctx.scale(k, k);
    fn(CONFIG.artSize);
    ctx.restore();
  }

  // Маска сторін клітинки, де сусід іншого типу: 1 верх, 2 право, 4 низ, 8 ліво (для лісу й гір).
  function edgeMask(map, x, y, id) {
    const same = (a, b) => a >= 0 && b >= 0 && a < map.width && b < map.height && map.tiles[b * map.width + a] === id;
    return (same(x, y - 1) ? 0 : 1) | (same(x + 1, y) ? 0 : 2) | (same(x, y + 1) ? 0 : 4) | (same(x - 1, y) ? 0 : 8);
  }

  function drawTile(terrainId, x, y, px, py, s, time, edges = 0, atlas = terrainImg) {
    const t = TERRAIN[terrainId];
    const r = hash(x, y);
    if (terrainImg.complete && terrainImg.naturalWidth) {
      const A = 128, wave = Math.floor(time * 2) % 3; // хвилі — однаковий кадр для всієї води (без швів)
      const cell = (row, col) => ctx.drawImage(atlas, col * A, row * A, A, A, px, py, s + 0.5, s + 0.5);
      ctx.imageSmoothingEnabled = false;
      if (terrainId === 'bridge') { cell(2, wave); cell(5, 0); return; }
      if (terrainId === 'sandBridge') { cell(1, Math.floor(r * 3)); cell(5, 1); return; }
      if (terrainId === 'bridgeV' || terrainId === 'sandBridgeV') { // настил вздовж: той самий малюнок, повернутий на 90°
        const water = terrainId === 'bridgeV';
        if (water) cell(2, wave); else cell(1, Math.floor(r * 3));
        ctx.save(); ctx.translate(px + s / 2, py + s / 2); ctx.rotate(Math.PI / 2);
        ctx.drawImage(atlas, (water ? 0 : 1) * A, 5 * A, A, A, -s / 2 - 0.25, -s / 2 - 0.25, s + 0.5, s + 0.5);
        ctx.restore(); return;
      }
      if (terrainId === 'forest' && edges) { cell(5 + edges, Math.floor(r * 3)); return; } // рядки 6..20 атласу: краї лісу
      if (terrainId === 'mountain') { cell(21 + edges, edges === 15 ? Math.floor(r * 3) : ((x - y) % 3 + 3) % 3); return; } // рядки 21..36: скелі (варіант за (x−y) mod 3 — без швів), 36 — окрема гора
      if (terrainId in ATLAS_ROW) { cell(ATLAS_ROW[terrainId], terrainId === 'water' ? wave : Math.floor(r * 3)); return; }
    }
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
      case 'desert':
        // Дюни — дві хвилясті лінії.
        ctx.strokeStyle = shade(t.color, -30);
        ctx.lineWidth = 2;
        for (const fy of [0.35 + r * 0.1, 0.7 - r * 0.1]) {
          ctx.beginPath();
          ctx.moveTo(px + s * 0.12, py + s * fy);
          ctx.quadraticCurveTo(px + s * 0.35, py + s * (fy - 0.12), px + s * 0.55, py + s * fy);
          ctx.quadraticCurveTo(px + s * 0.72, py + s * (fy + 0.1), px + s * 0.88, py + s * fy);
          ctx.stroke();
        }
        break;
      case 'bridge':
      case 'sandBridge':
      case 'bridgeV':
      case 'sandBridgeV':
        // Міст: вода (або пісок) під ним і дерев'яний настил з поручнями.
        ctx.fillStyle = terrainId === 'bridge' || terrainId === 'bridgeV' ? TERRAIN.water.color : TERRAIN.desert.color;
        ctx.fillRect(px, py, s, s);
        ctx.fillStyle = '#9a6a3c';
        ctx.fillRect(px, py + s * 0.25, s, s * 0.5);
        ctx.fillStyle = '#6e4a28';
        for (let i = 0; i < 6; i++) ctx.fillRect(px + i * s / 6, py + s * 0.25, 1.5, s * 0.5);
        ctx.fillRect(px, py + s * 0.22, s, s * 0.06);
        ctx.fillRect(px, py + s * 0.72, s, s * 0.06);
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
    if (dx && dy) { // причал навскіс — до діагональної клітинки води
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(Math.atan2(dy, dx));
      ctx.fillRect(0, -s * 0.07, s * 1.3, s * 0.14); ctx.restore();
    } else if (dx) ctx.fillRect(dx > 0 ? cx : cx - s * 0.95, cy + s * 0.2, s * 0.95, s * 0.14);
    else ctx.fillRect(cx - s * 0.07, dy > 0 ? cy : cy - s * 0.95, s * 0.14, s * 0.95);
  }

  // Цегляна пірамідка найму військ.
  function drawPyramid(px, py, s) {
    const steps = 4, base = s * 0.8, stepH = s * 0.15;
    const left = px + (s - base) / 2, bottom = py + s * 0.86;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(left - 2, bottom - 1, base + 4, s * 0.06);
    for (let i = 0; i < steps; i++) {
      const w = base * (1 - i / steps * 0.85), x = px + (s - w) / 2, y = bottom - (i + 1) * stepH;
      ctx.fillStyle = i % 2 ? '#b5523a' : '#a4462f';
      ctx.fillRect(x, y, w, stepH);
      // шви між цеглинами
      ctx.fillStyle = 'rgba(60,20,10,0.55)';
      ctx.fillRect(x, y, w, 1);
      const brick = s * 0.12;
      for (let bx = x + (i % 2 ? brick / 2 : brick); bx < x + w - 1; bx += brick) ctx.fillRect(bx, y, 1, stepH);
    }
    // вхід
    ctx.fillStyle = '#2a1a12';
    ctx.fillRect(px + s * 0.44, bottom - stepH * 1.6, s * 0.12, stepH * 1.6);
    // схрещені мечі над входом
    ctx.strokeStyle = '#e8e4d8';
    ctx.lineWidth = 2;
    const cx = px + s / 2, cy = bottom - stepH * 2.6, r = s * 0.07;
    ctx.beginPath();
    ctx.moveTo(cx - r, cy - r); ctx.lineTo(cx + r, cy + r);
    ctx.moveTo(cx + r, cy - r); ctx.lineTo(cx - r, cy + r);
    ctx.stroke();
  }

  // Пірамідка-телепорт: кам'яна, з руною кольору пари, що пульсує.
  function drawTeleport(px, py, s, color, time) {
    const steps = 4, base = s * 0.8, stepH = s * 0.15;
    const bottom = py + s * 0.86;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(px + (s - base) / 2 - 2, bottom - 1, base + 4, s * 0.06);
    for (let i = 0; i < steps; i++) {
      const w = base * (1 - i / steps * 0.85), x = px + (s - w) / 2, y = bottom - (i + 1) * stepH;
      ctx.fillStyle = i % 2 ? '#8d929c' : '#7b808a';
      ctx.fillRect(x, y, w, stepH);
      ctx.fillStyle = 'rgba(30,30,40,0.5)';
      ctx.fillRect(x, y, w, 1);
    }
    const a = 0.55 + 0.45 * Math.sin(time * 4 + px * 0.1);
    const cx = px + s / 2, cy = bottom - stepH * 1.9, r = s * 0.11;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(cx, cy, r * 1.5, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
    ctx.beginPath(); // руна-ромб
    ctx.moveTo(cx, cy - r); ctx.lineTo(cx + r * 0.7, cy); ctx.lineTo(cx, cy + r); ctx.lineTo(cx - r * 0.7, cy); ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }

  // Скриня зі скарбом.
  function drawChest(px, py, s, time) {
    const x = px + s * 0.25, y = py + s * 0.42, w = s * 0.5, h = s * 0.34;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(x - 1, y + h - 1, w + 3, s * 0.05);
    ctx.fillStyle = '#7a4a22';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#93592a';
    ctx.fillRect(x, y - s * 0.08, w, s * 0.12); // кришка
    ctx.fillStyle = '#e6b93a';
    ctx.fillRect(x, y + s * 0.03, w, s * 0.04); // окуття
    ctx.fillRect(x + w * 0.12, y - s * 0.08, s * 0.04, h + s * 0.08);
    ctx.fillRect(x + w * 0.88 - s * 0.04, y - s * 0.08, s * 0.04, h + s * 0.08);
    ctx.fillRect(x + w / 2 - s * 0.04, y + s * 0.02, s * 0.08, s * 0.1); // замок
    // відблиск
    const a = (Math.sin(time * 3 + px) + 1) / 2;
    ctx.fillStyle = `rgba(255,240,170,${0.25 + a * 0.5})`;
    ctx.fillRect(x + w * 0.7, y - s * 0.12, 3, 3);
  }

  // Сувій: згорнутий пергамент із червоною стрічкою.
  function drawScroll(px, py, s, time) {
    const cx = px + s / 2, cy = py + s * 0.6 + Math.sin(time * 2 + px) * s * 0.015;
    const w = s * 0.42, h = s * 0.13;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(cx, py + s * 0.76, w * 0.55, s * 0.04, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#efe0b4';
    ctx.fillRect(cx - w / 2, cy - h / 2, w, h);
    ctx.fillStyle = '#d6c08a';
    ctx.beginPath(); ctx.ellipse(cx - w / 2, cy, h * 0.35, h / 2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(cx + w / 2, cy, h * 0.35, h / 2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#b3261e';
    ctx.fillRect(cx - s * 0.03, cy - h / 2, s * 0.06, h);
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

  // Замок лиходія на 3 клітинки (px, py — ліва клітинка, s — розмір однієї): стіна з вежами по краях,
  // висока вежа з брамою посередині; прапор — чорний (лиходій) або жовтий (замок узято).
  // final — Темний замок: чорний камінь і вікна, що світяться фіолетовим, доки там володар.
  function drawCastle(px, py, s, captured, final = false, time = 0) {
    const stone = final ? '#2c2538' : '#5f5a66', light = final ? '#463c58' : '#77717f', W = s * 3;
    const dark = final && !captured ? `rgb(${150 + Math.round(50 * Math.sin(time * 3))}, 60, 240)` : '#2f2b35';
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.fillRect(px + s * 0.1, py + s * 0.86, W - s * 0.2, s * 0.08);
    // стіна
    ctx.fillStyle = stone;
    ctx.fillRect(px + s * 0.25, py + s * 0.45, W - s * 0.5, s * 0.42);
    ctx.fillStyle = light;
    for (let x = px + s * 0.3; x < px + W - s * 0.35; x += s * 0.22) ctx.fillRect(x, py + s * 0.38, s * 0.12, s * 0.08);
    // бічні вежі
    for (const tx of [0.05, 2.45]) {
      ctx.fillStyle = stone;
      ctx.fillRect(px + s * tx, py + s * 0.28, s * 0.5, s * 0.6);
      ctx.fillStyle = light;
      for (let k = 0; k < 3; k++) ctx.fillRect(px + s * (tx + k * 0.19), py + s * 0.2, s * 0.12, s * 0.09);
      ctx.fillStyle = dark;
      ctx.fillRect(px + s * (tx + 0.2), py + s * 0.45, s * 0.1, s * 0.14);
    }
    // центральна вежа з брамою
    ctx.fillStyle = stone;
    ctx.fillRect(px + s * 1.15, py + s * 0.12, s * 0.7, s * 0.76);
    ctx.fillStyle = light;
    for (let k = 0; k < 4; k++) ctx.fillRect(px + s * (1.15 + k * 0.19), py + s * 0.04, s * 0.12, s * 0.09);
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.moveTo(px + s * 1.32, py + s * 0.88); ctx.lineTo(px + s * 1.32, py + s * 0.6);
    ctx.quadraticCurveTo(px + s * 1.5, py + s * 0.42, px + s * 1.68, py + s * 0.6);
    ctx.lineTo(px + s * 1.68, py + s * 0.88); ctx.closePath(); ctx.fill();
    ctx.fillRect(px + s * 1.45, py + s * 0.24, s * 0.1, s * 0.12);
    // прапор
    ctx.fillStyle = '#2b1d12';
    ctx.fillRect(px + s * 1.49, py - s * 0.22, 2, s * 0.28);
    ctx.fillStyle = captured ? '#f2c230' : '#141018';
    ctx.fillRect(px + s * 1.5 + 2, py - s * 0.21, s * 0.24, s * 0.13);
    if (!captured) { ctx.fillStyle = '#b3261e'; ctx.fillRect(px + s * 1.58, py - s * 0.17, s * 0.06, s * 0.05); }
  }

  function drawHero(px, py, s, time) {
    const bob = Math.sin(time * 3) * s * 0.03;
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

  // Корабель: дерев'яний корпус, щогла й вітрило. Погойдується на хвилях.
  function drawShip(px, py, s, time) {
    const rock = Math.sin(time * 2) * s * 0.025;
    ctx.fillStyle = '#6e4a28';
    ctx.beginPath();
    ctx.moveTo(px + s * 0.1, py + s * 0.62 + rock);
    ctx.lineTo(px + s * 0.9, py + s * 0.62 - rock);
    ctx.lineTo(px + s * 0.76, py + s * 0.84);
    ctx.lineTo(px + s * 0.24, py + s * 0.84);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#9a6a3c';
    ctx.fillRect(px + s * 0.14, py + s * 0.6, s * 0.72, s * 0.05);
    ctx.fillStyle = '#3b2a1a';
    ctx.fillRect(px + s * 0.49, py + s * 0.12, 2, s * 0.5);
    ctx.fillStyle = '#f4ead2';
    ctx.beginPath();
    ctx.moveTo(px + s * 0.52, py + s * 0.15);
    ctx.lineTo(px + s * 0.8, py + s * 0.52);
    ctx.lineTo(px + s * 0.52, py + s * 0.55);
    ctx.closePath();
    ctx.fill();
  }

  // Чарівник: мантія й гостра шапка, посох із сяйвом. Добрий — синьо-білий, злий — чорно-фіолетовий.
  function drawWizard(px, py, s, time, kind) {
    const good = kind === 'good';
    const glow = (Math.sin(time * 4) + 1) / 2;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath(); ctx.ellipse(px + s / 2, py + s * 0.86, s * 0.22, s * 0.07, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = good ? '#3d6fd1' : '#2b1838'; // мантія
    ctx.beginPath(); ctx.moveTo(px + s * 0.5, py + s * 0.3); ctx.lineTo(px + s * 0.72, py + s * 0.85); ctx.lineTo(px + s * 0.28, py + s * 0.85); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f0d2b0';
    ctx.beginPath(); ctx.arc(px + s * 0.5, py + s * 0.3, s * 0.08, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = good ? '#e8eefc' : '#5a2a78'; // шапка
    ctx.beginPath(); ctx.moveTo(px + s * 0.38, py + s * 0.26); ctx.lineTo(px + s * 0.62, py + s * 0.26); ctx.lineTo(px + s * 0.53, py + s * 0.04); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#6e4a28'; // посох
    ctx.fillRect(px + s * 0.74, py + s * 0.25, 2, s * 0.6);
    ctx.fillStyle = good ? `rgba(255,240,150,${0.5 + glow * 0.5})` : `rgba(200,60,255,${0.5 + glow * 0.5})`;
    ctx.beginPath(); ctx.arc(px + s * 0.75, py + s * 0.23, s * (0.05 + glow * 0.03), 0, Math.PI * 2); ctx.fill();
  }

  // Ворожий загін: червоний воїн зі списом і чорно-червоним прапорцем.
  // Ворожий загін на карті: один воїн (assets/enemy.png), обличчям до героя (faceRight — герой праворуч).
  function drawEnemy(px, py, s, time, chasing, faceRight) {
    if (chasing) { // переслідувач — червоне пульсуюче коло
      ctx.strokeStyle = `rgba(255,60,40,${0.5 + 0.4 * Math.sin(time * 6)})`;
      ctx.lineWidth = Math.max(2, s * 0.05);
      ctx.beginPath();
      ctx.arc(px + s / 2, py + s * 0.5, s * 0.42, 0, Math.PI * 2);
      ctx.stroke();
    }
    const bob = Math.round(Math.sin(time * 2.2 + px) * s * 0.015);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(px + s / 2, py + s * 0.9, s * 0.26, s * 0.07, 0, 0, Math.PI * 2);
    ctx.fill();
    if (!enemyImg.complete || !enemyImg.naturalWidth) return;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    if (faceRight) { ctx.translate(px + s, py); ctx.scale(-1, 1); ctx.drawImage(enemyImg, 0, bob - s * 0.02, s, s); }
    else ctx.drawImage(enemyImg, px, py + bob - s * 0.02, s, s);
    ctx.restore();
  }

  const labelHeight = () => Math.max(16, Math.round(view.tile * 0.2));
  function drawLabel(text, cx, y) {
    const h = labelHeight();
    ctx.font = `600 ${Math.round(h * 0.72)}px system-ui, sans-serif`;
    const w = ctx.measureText(text).width + h * 0.6;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(cx - w / 2, y, w, h);
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, cx, y + h / 2 + 1);
  }

  function render(state, time) {
    const { map, hero, camera } = state;
    const atlas = terrainAtlas(continentOf(map).dark);
    const t = view.tile;
    ctx.fillStyle = CONFIG.background;
    ctx.fillRect(0, 0, view.width, view.height);

    ctx.save();
    ctx.beginPath();
    ctx.rect(view.ox, view.oy, view.size, view.size);
    ctx.clip();

    // Екранна позиція клітинки (цілі пікселі, щоб між плитками не було щілин).
    const sx = (x) => Math.round(view.ox + (x - camera.x) * t);
    const sy = (y) => Math.round(view.oy + (y - camera.y) * t);
    const x0 = Math.floor(camera.x), y0 = Math.floor(camera.y);
    const x1 = Math.ceil(camera.x + CONFIG.viewTiles), y1 = Math.ceil(camera.y + CONFIG.viewTiles);

    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        // За межами карти — море.
        const inside = x >= 0 && y >= 0 && x < map.width && y < map.height;
        const id = inside ? map.tiles[y * map.width + x] : 'water';
        const px = sx(x), py = sy(y);
        // Сусідні клітинки стикуються без щілин навіть при дробовому масштабі.
        const w = sx(x + 1) - px, h = sy(y + 1) - py;
        ctx.save();
        ctx.beginPath(); ctx.rect(px, py, w, h); ctx.clip();
        // Краї лісу й гір: з боків, де сусід іншого типу, ялинки й вершини стоять цілими на траві.
        const edges = id === 'forest' || id === 'mountain' ? edgeMask(map, x, y, id) : 0;
        scaled(px, py, (s) => drawTile(id, x, y, 0, 0, s, time, edges, atlas));
        ctx.restore();
      }
    }
    for (const c of map.cities) {
      if (c.x < x0 - 1 || c.x > x1 + 1 || c.y < y0 - 1 || c.y > y1 + 1) continue;
      scaled(sx(c.x), sy(c.y), (s) => {
        if (c.coast) drawPier(0, 0, s, c.coast);
        drawCity(0, 0, s);
      });
    }
    for (const d of map.dwellings) {
      if (d.x < x0 - 1 || d.x > x1 + 1 || d.y < y0 - 1 || d.y > y1 + 1) continue;
      scaled(sx(d.x), sy(d.y), (s) => drawPyramid(0, 0, s));
    }
    for (const t of map.teleports ?? []) {
      if (t.x < x0 - 1 || t.x > x1 + 1 || t.y < y0 - 1 || t.y > y1 + 1) continue;
      scaled(sx(t.x), sy(t.y), (s) => drawTeleport(0, 0, s, PAIR_COLORS[t.pair % PAIR_COLORS.length], time));
    }
    for (const c of map.chests) {
      if (c.x < x0 - 1 || c.x > x1 + 1 || c.y < y0 - 1 || c.y > y1 + 1) continue;
      scaled(sx(c.x), sy(c.y), (s) => drawChest(0, 0, s, time));
    }
    for (const c of map.castles ?? []) { // 3 клітинки: c.x − 1 … c.x + 1
      if (c.x < x0 - 2 || c.x > x1 + 2 || c.y < y0 - 1 || c.y > y1 + 1) continue;
      scaled(sx(c.x - 1), sy(c.y), (s) => drawCastle(0, 0, s, c.captured && !(c.occupied), VILLAIN_BY_ID[c.villain].final, time));
    }
    for (const c of map.scrolls ?? []) { // на огляді карти сувоїв не видно — лише тут
      if (c.x < x0 - 1 || c.x > x1 + 1 || c.y < y0 - 1 || c.y > y1 + 1) continue;
      scaled(sx(c.x), sy(c.y), (s) => drawScroll(0, 0, s, time));
    }
    const near = (o) => o.x >= x0 - 1 && o.x <= x1 + 1 && o.y >= y0 - 1 && o.y <= y1 + 1;
    for (const e of map.enemies) {
      if (near(e)) scaled(sx(e.x), sy(e.y), (s) => drawEnemy(0, 0, s, time, e.chasing, hero.x > e.x));
    }
    for (const w of map.wizards) {
      if (near(w)) scaled(sx(w.x), sy(w.y), (s) => drawWizard(0, 0, s, time, w.kind));
    }
    const ship = state.ship && (state.ship.continent ?? 0) === (state.world?.current ?? 0) ? state.ship : null;
    if (ship && !hero.onShip && near(ship)) scaled(sx(ship.x), sy(ship.y), (s) => drawShip(0, 0, s, time));
    const hp = heroDrawPos(hero);
    scaled(sx(hp.x), sy(hp.y), (s) => {
      if (hero.onShip) { // герой на кораблі: менша фігура на палубі
        drawShip(0, 0, s, time);
        ctx.save(); ctx.translate(s * 0.12, s * 0.02); ctx.scale(0.6, 0.6);
        drawHero(0, 0, s, time);
        ctx.restore();
      } else if (heroImg.complete && heroImg.naturalWidth) {
        const bob = Math.round(Math.sin(time * 3) * s * 0.012);
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.beginPath(); ctx.ellipse(s / 2, s * 0.9, s * 0.34, s * 0.07, 0, 0, Math.PI * 2); ctx.fill();
        ctx.imageSmoothingEnabled = false;
        if (hero.facing === -1) { ctx.translate(s, 0); ctx.scale(-1, 1); } // обличчям ліворуч
        ctx.drawImage(heroImg, 0, bob - s * 0.02, s, s);
      } else drawHero(0, 0, s, time);
    });
    // Підписи поверх усього, щоб герой їх не закривав.
    for (const c of map.cities) {
      if (c.x < x0 - 1 || c.x > x1 + 1 || c.y < y0 - 1 || c.y > y1 + 1) continue;
      drawLabel(c.name, sx(c.x) + t / 2, sy(c.y + 1) - Math.round(t * 0.02) - labelHeight());
    }
    for (const c of map.castles ?? []) {
      if (c.x < x0 - 2 || c.x > x1 + 2 || c.y < y0 - 1 || c.y > y1 + 1) continue;
      const v = VILLAIN_BY_ID[c.villain];
      drawLabel(v.final ? (c.captured ? 'Темний замок (узято)' : `Темний замок: ${v.name}`) : c.captured ? (c.occupied ? 'Замок: розбійники' : 'Замок (узято)') : `${state.contract === c.villain ? '📜 ' : ''}${v.name}`, sx(c.x) + t / 2, sy(c.y + 1) - Math.round(t * 0.02) - labelHeight());
    }
    for (const e of map.enemies) {
      if (!near(e)) continue;
      const l = leaderOf(e);
      drawLabel(`${e.frozen > 0 ? '❄ ' : e.chasing ? '⚔ ' : ''}${TROOP_BY_ID[l.troop].name}: ${sizeWord(l.count)}`, sx(e.x) + t / 2, sy(e.y + 1) - Math.round(t * 0.02) - labelHeight());
    }
    ctx.restore();

    // Рамка вікна огляду.
    ctx.strokeStyle = '#c9a84a';
    ctx.lineWidth = 2;
    ctx.strokeRect(view.ox - 1, view.oy - 1, view.size + 2, view.size + 2);
  }

  // Огляд усієї карти в зменшеному вигляді (клавіша M).
  function renderOverview(state, time) {
    const { map, hero } = state;
    const dark = continentOf(map).dark;
    ctx.fillStyle = CONFIG.background;
    ctx.fillRect(0, 0, view.width, view.height);

    const pad = 8, titleH = 28;
    // Кнопки вгорі праворуч і хрестик унизу не мають накривати назву й карту:
    // якщо вони заходять на смугу карти, огляд уміщуємо між ними.
    const rectOf = (el) => (el && el.offsetParent ? el.getBoundingClientRect() : null);
    const bar = rectOf(document.querySelector('.top-right')), dpad = rectOf(document.getElementById('dpad'));
    const layout = (top, bottom) => {
      // Клітинка може бути дробовою — карта заповнює всю ширину екрана.
      const cell = Math.max(1, Math.min((view.width - pad * 2) / map.width,
        (bottom - top - pad * 2 - titleH * 2) / map.height));
      const w = Math.round(cell * map.width), h = Math.round(cell * map.height);
      return { cell, w, h, ox: Math.floor((view.width - w) / 2), oy: top + Math.floor((bottom - top - h) / 2) };
    };
    let L = layout(0, view.height);
    const hits = (r) => r && r.left < L.ox + L.w && r.right > L.ox;
    const top = hits(bar) ? Math.ceil(bar.bottom) + 4 - pad : 0;
    const bottom = hits(dpad) ? Math.floor(dpad.top) - 4 + pad : view.height;
    if (top || bottom !== view.height) L = layout(Math.max(0, top), Math.min(view.height, bottom));
    const { cell, w, h, ox, oy } = L;

    for (let y = 0; y < map.height; y++) {
      for (let x = 0; x < map.width; x++) {
        // Невідкриті клітинки — чорні (туман).
        ctx.fillStyle = map.explored[y * map.width + x] ? overviewColor(map.tiles[y * map.width + x], dark) : '#000';
        ctx.fillRect(ox + x * cell, oy + y * cell, cell + 0.5, cell + 0.5); // +0.5 — без щілин між дробовими клітинками
      }
    }
    // Міста — світлі квадрати з темною облямівкою.
    for (const c of map.cities) {
      if (!map.explored[c.y * map.width + c.x]) continue;
      const cx = ox + c.x * cell, cy = oy + c.y * cell;
      ctx.fillStyle = '#1b1f2a';
      ctx.fillRect(cx - 1, cy - 1, cell + 2, cell + 2);
      ctx.fillStyle = '#f4e6c0';
      ctx.fillRect(cx + 1, cy + 1, cell - 2, cell - 2);
    }
    // Відкриті телепорти — трикутники кольору пари.
    for (const t of map.teleports ?? []) {
      if (!map.explored[t.y * map.width + t.x]) continue;
      const dx = ox + t.x * cell, dy = oy + t.y * cell;
      ctx.fillStyle = PAIR_COLORS[t.pair % PAIR_COLORS.length];
      ctx.strokeStyle = '#1b1f2a'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(dx + cell / 2, dy); ctx.lineTo(dx + cell, dy + cell); ctx.lineTo(dx, dy + cell); ctx.closePath();
      ctx.fill(); ctx.stroke();
    }
    // Відкриті пірамідки — цегляні трикутники.
    for (const d of map.dwellings) {
      if (!map.explored[d.y * map.width + d.x]) continue;
      const dx = ox + d.x * cell, dy = oy + d.y * cell;
      ctx.fillStyle = '#c4573d';
      ctx.strokeStyle = '#1b1f2a';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(dx + cell / 2, dy);
      ctx.lineTo(dx + cell, dy + cell);
      ctx.lineTo(dx, dy + cell);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
    }
    // Скрині на відкритих клітинках — золоті квадратики.
    for (const c of map.chests) {
      if (!map.explored[c.y * map.width + c.x]) continue;
      const m = Math.max(1, Math.floor(cell * 0.2));
      ctx.fillStyle = '#1b1f2a';
      ctx.fillRect(ox + c.x * cell + m - 1, oy + c.y * cell + m - 1, cell - 2 * m + 2, cell - 2 * m + 2);
      ctx.fillStyle = '#e6b93a';
      ctx.fillRect(ox + c.x * cell + m, oy + c.y * cell + m, cell - 2 * m, cell - 2 * m);
    }
    // Замки — темні квадратики на відкритих клітинках; замок за контрактом і Темний замок (його показує стара карта) видно завжди — червона рамка.
    for (const c of map.castles ?? []) {
      const contract = state.contract === c.villain || (VILLAIN_BY_ID[c.villain].final && !c.captured);
      const seen = [-1, 0, 1].some((d) => map.explored[c.y * map.width + c.x + d]);
      if (!contract && !seen) continue;
      const m = Math.max(0, Math.floor(cell * 0.1)), x = ox + (c.x - 1) * cell + m, y = oy + c.y * cell + m;
      const w = cell * 3 - 2 * m, h = cell - 2 * m;
      ctx.fillStyle = contract ? '#ff3b30' : '#1b1f2a';
      ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
      ctx.fillStyle = c.captured && !(c.occupied) ? '#f2c230' : '#5a5560';
      ctx.fillRect(x, y, w, h);
    }
    // Корабель (коли герой не на ньому) — білий ромбик.
    if (state.ship && !hero.onShip && (state.ship.continent ?? 0) === (state.world?.current ?? 0)) {
      const cx = ox + (state.ship.x + 0.5) * cell, cy = oy + (state.ship.y + 0.5) * cell, r = Math.max(3, cell * 0.5);
      ctx.fillStyle = '#f4ead2'; ctx.strokeStyle = '#1b1f2a'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(cx, cy - r); ctx.lineTo(cx + r, cy); ctx.lineTo(cx, cy + r); ctx.lineTo(cx - r, cy); ctx.closePath();
      ctx.fill(); ctx.stroke();
    }
    // Чарівники — зірочки (добрий жовтий, злий фіолетовий), якщо клітинка відкрита.
    for (const w of map.wizards) {
      if (!map.explored[w.y * map.width + w.x]) continue;
      ctx.fillStyle = w.kind === 'good' ? '#ffe066' : '#c040ff';
      ctx.font = `${Math.max(10, cell * 1.4)}px system-ui, sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('✦', ox + (w.x + 0.5) * cell, oy + (w.y + 0.5) * cell);
    }
    // Вороги на відкритих клітинках — червоні кружечки.
    for (const e of map.enemies) {
      if (!map.explored[e.y * map.width + e.x]) continue;
      ctx.beginPath();
      ctx.arc(ox + (e.x + 0.5) * cell, oy + (e.y + 0.5) * cell, Math.max(2, cell * 0.35), 0, Math.PI * 2);
      ctx.fillStyle = e.chasing && Math.floor(time * 4) % 2 ? '#ffb02e' : '#d23a2e';
      ctx.fill();
      ctx.strokeStyle = '#1b1f2a';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    // Рамка поточного вікна огляду 5×5.
    const half = (CONFIG.viewTiles - 1) / 2;
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 1;
    ctx.strokeRect(ox + (hero.x - half) * cell + 0.5, oy + (hero.y - half) * cell + 0.5,
      CONFIG.viewTiles * cell - 1, CONFIG.viewTiles * cell - 1);
    // Герой — помітна блимаюча точка: червона з білою облямівкою, двічі на секунду
    // спалахує й збільшується, а між спалахами лишається видимою (тьмяніша).
    const hx = ox + (hero.x + 0.5) * cell, hy = oy + (hero.y + 0.5) * cell;
    const on = Math.floor(time * 4) % 2 === 0;
    const rad = Math.max(5, cell * (on ? 1.1 : 0.75));
    ctx.beginPath();
    ctx.arc(hx, hy, rad + 2, 0, Math.PI * 2);
    ctx.fillStyle = on ? '#ffffff' : 'rgba(255,255,255,0.6)';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(hx, hy, rad, 0, Math.PI * 2);
    ctx.fillStyle = on ? '#ff2d2d' : '#a51c1c';
    ctx.fill();
    ctx.strokeStyle = '#c9a84a';
    ctx.lineWidth = 2;
    ctx.strokeRect(ox - 1, oy - 1, w + 2, h + 2);

    ctx.fillStyle = '#f2c230';
    ctx.font = '600 18px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(map.name, view.width / 2, oy - 8);
    ctx.fillStyle = 'rgba(232,228,216,0.7)';
    ctx.font = '14px system-ui, sans-serif';
    ctx.textBaseline = 'top';
    ctx.fillText('M, Esc або дотик — повернутися', view.width / 2, oy + h + 8);
  }

  resize();
  window.addEventListener('resize', resize);

  return { ctx, view, render, renderOverview, resize };
}
