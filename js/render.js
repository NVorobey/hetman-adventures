// Шар малювання. Логіка гри нічого не знає про canvas —
// згодом прості фігури тут можна буде замінити на якісні спрайти.
import { CONFIG, OPTIONS } from './config.js';
import { TERRAIN } from './terrain.js';
import { heroDrawPos } from './hero.js';
import { TROOP_BY_ID } from './troops.js';
import { leaderOf, sizeWord } from './enemies.js';
import { VILLAIN_BY_ID, castleSeen } from './villains.js';
import { continentOf } from './continents.js';
import { PAIR_COLORS } from './teleports.js';
import { createGround } from './art/ground.js';
import { drawObject } from './art/objects.js';
import { drawPortal } from './reception.js';

const DARK_COLORS = { grass: '#5b5a66', desert: '#8a7a78', forest: '#33323f', mountain: '#7d7690', water: '#262a48' };
const overviewColor = (id, dark) => (dark && DARK_COLORS[id]) || TERRAIN[id].color;

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const ground = createGround();
  // tile — розмір клітинки на екрані; ox, oy, size — квадратне вікно огляду.
  const view = { width: 0, height: 0, dpr: 1, tile: 48, ox: 0, oy: 0, size: 0 };

  function resize() {
    view.dpr = Math.max(1, window.devicePixelRatio || 1);
    view.width = canvas.clientWidth;
    view.height = canvas.clientHeight;
    canvas.width = Math.round(view.width * view.dpr);
    canvas.height = Math.round(view.height * view.dpr);
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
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
    // Клітинка — ціле число пікселів екрана: малюнки лягають точно, без розмиття й щілин.
    const snap = (v) => Math.floor(v * view.dpr) / view.dpr;
    view.tile = snap(Math.min(view.width, avail) / CONFIG.viewTiles);
    view.size = view.tile * CONFIG.viewTiles;
    view.ox = snap((view.width - view.size) / 2);
    view.oy = snap(top + (avail - view.size) / 2);
  }

  // Клітинка координат 100×100 одиниць: зручно для світіння поверх малюнків атласу.
  function units(px, py, s, fn) {
    ctx.save();
    ctx.translate(px, py); ctx.scale(s / 100, s / 100);
    fn();
    ctx.restore();
  }

  // М'яке світіння: center, радіус, колір 'r,g,b', сила 0..1.
  function glow(x, y, r, color, a) {
    const q = ctx.createRadialGradient(x, y, 0, x, y, r);
    q.addColorStop(0, `rgba(${color},${a})`); q.addColorStop(1, `rgba(${color},0)`);
    ctx.fillStyle = q;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }

  // Дерев'яний причал у бік води; навскіс і вгору-вниз — той самий настил, повернутий.
  function drawPier(px, py, s, { dx, dy }) {
    ctx.save();
    ctx.translate(px + s / 2, py + s / 2);
    if (dy) { // палі видно лише збоку — у повернутого причалу лишаємо сам настил
      ctx.rotate(Math.atan2(dy, dx));
      ctx.beginPath(); ctx.rect(0, -s * 0.1, s * 2, s * 0.2); ctx.clip();
    } else if (dx < 0) ctx.scale(-1, 1);
    drawObject(ctx, 'pier', s * 0.2, -s / 2, s, { scale: dx && dy ? 1.15 : 1 });
    ctx.restore();
  }

  // Пірамідка-телепорт: камінь із руною кольору пари, що пульсує.
  function drawTeleport(px, py, s, color, time) {
    drawObject(ctx, 'teleport', px, py, s, { scale: 0.96 });
    const n = parseInt(color.slice(1), 16), c = `${n >> 16},${(n >> 8) & 255},${n & 255}`;
    const a = 0.55 + 0.35 * Math.sin(time * 3);
    units(px, py, s, () => {
      glow(50, 57, 30, c, a);
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.8; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(50, 47); ctx.lineTo(57, 57); ctx.lineTo(50, 67); ctx.lineTo(43, 57); ctx.closePath(); ctx.stroke();
    });
  }

  function drawChest(px, py, s, time) {
    drawObject(ctx, 'chest', px, py - s * 0.06, s, { scale: 0.66 });
    units(px, py, s, () => glow(57, 58, 13, '255,240,170', 0.25 + 0.25 * Math.sin(time * 3))); // відблиск золота
  }

  // Замок лиходія на 3 клітинки (px, py — ліва клітинка). Прапор: чорний — лиходій, жовтий — замок узято.
  // final — Темний замок: вікна світяться фіолетовим, доки там володар.
  function drawCastle(px, py, s, captured, final = false, time = 0) {
    ctx.save();
    ctx.translate(px + s * 1.41, py - s * 0.27); // древко над брамною вежею
    drawObject(ctx, captured ? 'flagOwn' : 'flagEvil', -s * 0.17, -s * 0.12, s * 0.52);
    ctx.restore();
    drawObject(ctx, final ? 'castleDark' : 'castle', px, py, s);
    if (final && !captured) units(px, py, s, () => {
      const a = 0.65 + 0.25 * Math.sin(time * 3);
      for (const [x, y] of [[23, 54], [23, 73], [277, 54], [277, 73], [85, 45], [215, 45], [56, 67], [84, 67], [216, 67], [244, 67]]) glow(x, y, 9, '176,80,255', a);
      glow(150, 72, 26, '150,60,240', a * 0.8);
    });
  }

  // Корабель погойдується на хвилях.
  function drawShip(px, py, s, time) {
    ctx.save();
    ctx.translate(px + s / 2, py + s * 0.8 + Math.sin(time * 2) * s * 0.012);
    ctx.rotate(Math.sin(time * 1.6) * 0.025);
    drawObject(ctx, 'ship', -s / 2, -s * 0.8, s);
    ctx.restore();
  }

  // Чарівник: добрий — синьо-білий, злий — темно-фіолетовий; навершя посоха світиться.
  function drawWizard(px, py, s, time, kind) {
    const good = kind === 'good';
    drawObject(ctx, good ? 'wizardGood' : 'wizardEvil', px, py, s, { scale: 0.9 });
    units(px, py, s, () => {
      const a = 0.6 + 0.35 * Math.sin(time * 4);
      glow(71, 21, 13, good ? '255,240,150' : '200,60,255', a);
      glow(71, 21, 4, '255,255,255', a);
    });
  }

  // Ворожий загін на карті: темний вершник, обличчям до героя (faceRight — герой праворуч).
  function drawEnemy(px, py, s, time, chasing, faceRight) {
    if (chasing) { // переслідувач — червоне пульсуюче коло
      ctx.strokeStyle = `rgba(255,60,40,${0.5 + 0.4 * Math.sin(time * 6)})`;
      ctx.lineWidth = Math.max(2, s * 0.05);
      ctx.beginPath(); ctx.arc(px + s / 2, py + s * 0.5, s * 0.44, 0, Math.PI * 2); ctx.stroke();
    }
    drawObject(ctx, 'enemy', px, py, s, { scale: 0.9, flip: !faceRight });
  }

  function drawHero(px, py, s, time, hero) {
    const flip = hero.facing === -1;
    const hop = hero.anim ? Math.abs(Math.sin(hero.anim.t * Math.PI)) * s * 0.035 : 0; // підскок на кроці
    drawObject(ctx, 'hero', px, py - hop, s, { scale: 0.94, flip });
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
    const t = view.tile;
    ctx.fillStyle = CONFIG.background;
    ctx.fillRect(0, 0, view.width, view.height);

    ctx.save();
    ctx.beginPath();
    ctx.rect(view.ox, view.oy, view.size, view.size);
    ctx.clip();

    // Екранна позиція клітинки — у цілих пікселях екрана, щоб між плитками не було щілин.
    const snap = (v) => Math.round(v * view.dpr) / view.dpr;
    const sx = (x) => snap(view.ox + (x - camera.x) * t);
    const sy = (y) => snap(view.oy + (y - camera.y) * t);
    const x0 = Math.floor(camera.x), y0 = Math.floor(camera.y);
    const x1 = Math.ceil(camera.x + CONFIG.viewTiles), y1 = Math.ceil(camera.y + CONFIG.viewTiles);

    ground.draw(ctx, { map, dark: !!continentOf(map).dark, camera, sx, sy, tile: t, dpr: view.dpr, time });
    for (const c of map.cities) {
      if (c.x < x0 - 1 || c.x > x1 + 1 || c.y < y0 - 1 || c.y > y1 + 1) continue;
      if (c.coast) drawPier(sx(c.x), sy(c.y), t, c.coast);
      drawObject(ctx, 'city', sx(c.x), sy(c.y), t, { scale: 1.06 });
    }
    for (const d of map.dwellings) {
      if (d.x < x0 - 1 || d.x > x1 + 1 || d.y < y0 - 1 || d.y > y1 + 1) continue;
      drawObject(ctx, 'pyramid', sx(d.x), sy(d.y), t, { scale: 0.96 });
    }
    for (const p of map.teleports ?? []) {
      if (p.x < x0 - 1 || p.x > x1 + 1 || p.y < y0 - 1 || p.y > y1 + 1) continue;
      drawTeleport(sx(p.x), sy(p.y), t, PAIR_COLORS[p.pair % PAIR_COLORS.length], time);
    }
    for (const c of map.chests) {
      if (c.x < x0 - 1 || c.x > x1 + 1 || c.y < y0 - 1 || c.y > y1 + 1) continue;
      drawChest(sx(c.x), sy(c.y), t, time);
    }
    for (const c of map.castles ?? []) { // 3 клітинки: c.x − 1 … c.x + 1
      if (c.x < x0 - 2 || c.x > x1 + 2 || c.y < y0 - 1 || c.y > y1 + 1) continue;
      drawCastle(sx(c.x - 1), sy(c.y), t, c.captured && !(c.occupied), VILLAIN_BY_ID[c.villain].final, time);
    }
    for (const c of map.scrolls ?? []) { // на огляді карти сувоїв не видно — лише тут
      if (c.x < x0 - 1 || c.x > x1 + 1 || c.y < y0 - 1 || c.y > y1 + 1) continue;
      drawObject(ctx, 'scroll', sx(c.x), sy(c.y) + Math.sin(time * 2 + c.x) * t * 0.015, t, { scale: 0.9 });
    }
    const near = (o) => o.x >= x0 - 1 && o.x <= x1 + 1 && o.y >= y0 - 1 && o.y <= y1 + 1;
    for (const e of map.enemies) {
      if (near(e)) drawEnemy(sx(e.x), sy(e.y), t, time, e.chasing, hero.x > e.x);
    }
    for (const w of map.wizards) {
      if (near(w)) drawWizard(sx(w.x), sy(w.y), t, time, w.kind);
    }
    const ship = state.ship && (state.ship.continent ?? 0) === (state.world?.current ?? 0) ? state.ship : null;
    if (ship && !hero.onShip && near(ship)) drawShip(sx(ship.x), sy(ship.y), t, time);
    if (state.portal) { // пасхалка: портал розкривається за спиною героя
      const k = Math.min(1, Math.max(0, (time - state.portal.at) / OPTIONS.portalOpenDelay));
      drawPortal(ctx, sx(state.portal.x) + t * 0.5, sy(state.portal.y) + t * 0.45, t * 0.46, t * 0.62, time, 1 - (1 - k) ** 3);
    }
    const hp = heroDrawPos(hero);
    const hx = sx(hp.x), hy = sy(hp.y);
    if (hero.onShip) { // герой на кораблі: менша фігура на палубі
      drawHero(hx + t * 0.1, hy + t * 0.03, t * 0.6, time, { facing: hero.facing });
      drawShip(hx, hy, t, time);
    } else drawHero(hx, hy, t, time, hero);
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
    // Замки — темні квадратики на відкритих клітинках; замок за контрактом має червону рамку,
    // але теж лише після того, як його побачили. Темний замок видно завжди: його показує стара карта.
    for (const c of map.castles ?? []) {
      const final = VILLAIN_BY_ID[c.villain].final && !c.captured;
      const marked = final || state.contract === c.villain;
      if (!final && !castleSeen(map, c)) continue;
      const m = Math.max(0, Math.floor(cell * 0.1)), x = ox + (c.x - 1) * cell + m, y = oy + c.y * cell + m;
      const w = cell * 3 - 2 * m, h = cell - 2 * m;
      ctx.fillStyle = marked ? '#ff3b30' : '#1b1f2a';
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
