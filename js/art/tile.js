// Мальована клітинка місцевості. Усе рахується у світових координатах, тож між клітинками немає швів.
// Глибока вода — прозора: під клітинками гра малює рухому воду (див. water.js).
import { hash, noise, fbm, smooth, clamp01, rgb, mix, css, rng, makeCanvas } from './noise.js';
import { stampTree } from './trees.js';

// Символи сусідів: g трава, d пісок, W вода, F ліс, M гори, h/v міст над водою, H/V міст над піском; навскіс: a/b (\ і /) над водою, A/B над піском.
export const CELL = {
  grass: 'g', desert: 'd', water: 'W', forest: 'F', mountain: 'M',
  bridge: 'h', bridgeV: 'v', sandBridge: 'H', sandBridgeV: 'V',
  bridgeD: 'a', bridgeU: 'b', sandBridgeD: 'A', sandBridgeU: 'B',
};
const GROUND = { h: 'W', v: 'W', a: 'W', b: 'W', H: 'd', V: 'd', A: 'd', B: 'd' }; // що під мостом
// Які сусіди впливають на вигляд клітинки: стовпчики x−2…x+2, рядки y−2…y+2 (гори, дерева й мости заходять із сусідніх клітинок).
export const NEAR = { left: 2, top: 2, cols: 5, rows: 5 };

const GRASS1 = rgb('#47702c'), GRASS2 = rgb('#6f9a3c'), GRASS3 = rgb('#9db455'), DIRT = rgb('#8d7347'), FLOOR = rgb('#2c4a26');
const SAND = rgb('#dcbc7e'), SAND2 = rgb('#bd935a'), WET = rgb('#9b8258'), SHALLOW = rgb('#4fa3a6'), FOAM = [238, 246, 240];
const ROCK1 = rgb('#574d49'), ROCK2 = rgb('#a08f7b'), MOSS = rgb('#66803a'), SNOW = rgb('#eef3fa');
const BLADE1 = rgb('#35591f'), BLADE2 = rgb('#b3c766');
const FLOWERS = ['#f6f1dc', '#f2cf4a', '#c94f4a', '#8d7fd6'];
const PEAKS = [[0.27, 0.34, 0.8], [0.74, 0.3, 0.72], [0.5, 0.74, 1]]; // вершини в клітинці: x, y, висота
const PEAK_SCALE = 0.68; // висота гір на екрані, у клітинках

const warpX = (x, y) => x + (fbm(x * 3.1, y * 3.1, 3, 11) - 0.5) * 0.3;
const warpY = (x, y) => y + (fbm(x * 3.1, y * 3.1, 3, 23) - 0.5) * 0.3;

// near — рядок із NEAR.cols × NEAR.rows символів навколо клітинки (tx, ty).
function surroundings(tx, ty, near) {
  const raw = (x, y) => {
    const c = Math.max(0, Math.min(NEAR.cols - 1, x - tx + NEAR.left)), r = Math.max(0, Math.min(NEAR.rows - 1, y - ty + NEAR.top));
    return near[r * NEAR.cols + c];
  };
  const at = (x, y) => { const c = raw(x, y); return GROUND[c] ?? c; };
  // Частка місцевості c у точці: 1 — всередині, 0 — далеко, 0,5 — на межі клітинок.
  const weight = (x, y, c) => {
    x -= 0.5; y -= 0.5;
    const X = Math.floor(x), Y = Math.floor(y), u = smooth(0.12, 0.88, x - X), v = smooth(0.12, 0.88, y - Y);
    const a = +(at(X, Y) === c), b = +(at(X + 1, Y) === c), d = +(at(X, Y + 1) === c), e = +(at(X + 1, Y + 1) === c);
    return a + (b - a) * u + (d - a) * v + (a - b - d + e) * u * v;
  };
  return { raw, at, weight };
}

// Плавні величини рахуємо на рідкій сітці й інтерполюємо — це в рази швидше.
function coarseField(w, h, step, fns) {
  const cols = Math.ceil(w / step) + 2, rows = Math.ceil(h / step) + 2;
  const data = fns.map(() => new Float32Array(cols * rows));
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) fns.forEach((f, k) => { data[k][r * cols + c] = f(c * step, r * step); });
  return (k, i, j) => {
    const x = i / step, y = j / step, X = x | 0, Y = y | 0, u = x - X, v = y - Y, o = Y * cols + X, D = data[k];
    const a = D[o], b = D[o + 1], c = D[o + cols], d = D[o + cols + 1];
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
}

function paintGround(img, tx, ty, T, S) {
  const D = img.data, k = 256 / T;
  const wt = (c) => (i, j) => { const x = tx + i / T, y = ty + j / T; return S.weight(warpX(x, y), warpY(x, y), c); };
  const F = coarseField(T, T, 4, [
    wt('W'), wt('d'), wt('F'),
    (i, j) => fbm((tx + i / T) * 1.3, (ty + j / T) * 1.3, 3, 1),
    (i, j) => fbm((tx + i / T) * 3.3 + 9, (ty + j / T) * 3.3, 3, 31),
    (i, j) => fbm((tx + i / T) * 2, (ty + j / T) * 2, 3, 41),
  ]);
  for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) {
    const x = tx + i / T, y = ty + j / T, o = (j * T + i) * 4;
    const w = F(0, i, j);
    if (w > 0.93) continue; // глибока вода
    const d = F(1, i, j), f = F(2, i, j), big = F(3, i, j), mid = fbm(x * 7, y * 7, 3, 5);
    const px = tx * 256 + i * k, py = ty * 256 + j * k, fine = noise(px / 2.2, py / 3.4, 9);
    let c, alpha = 255;
    if (w <= 0.5) {
      c = mix(GRASS1, GRASS2, smooth(0.25, 0.62, big * 0.65 + mid * 0.4));
      c = mix(c, GRASS3, smooth(0.56, 0.8, big * 0.5 + mid * 0.5) * 0.65);
      c = mix(c, DIRT, smooth(0.66, 0.76, F(4, i, j)) * 0.55);
      const l = 0.86 + fine * 0.26; c = [c[0] * l, c[1] * l, c[2] * l];
      if (f > 0.1) c = mix(c, FLOOR, smooth(0.25, 0.6, f) * 0.85);
      if (d > 0.2) { // пісок із брижами
        const dune = F(5, i, j), rip = Math.sin((x * 0.55 + y * 1.5 + dune * 1.5) * 24);
        const m = 1 + rip * 0.055 + (noise(px / 1.5, py / 1.5, 3) - 0.5) * 0.1, s = mix(SAND2, SAND, smooth(0.2, 0.65, big));
        c = mix(c, [s[0] * m, s[1] * m, s[2] * m], smooth(0.42, 0.56, d + (mid - 0.5) * 0.22));
      }
      if (w > 0.28) { // піщаний берег
        const m = 0.93 + fine * 0.13, s = mix(SAND, WET, smooth(0.42, 0.5, w));
        c = mix(c, [s[0] * m, s[1] * m, s[2] * m], smooth(0.33, 0.43, w + (mid - 0.5) * 0.08));
      }
    } else { // мілина: що глибше, то прозоріше
      c = mix(SHALLOW, WET, smooth(0.62, 0.5, w) * 0.55);
      alpha = 255 * (1 - smooth(0.52, 0.9, w)) * 0.92;
    }
    if (w > 0.46) { // піна
      const foam = Math.max(smooth(0.035, 0, Math.abs(w - 0.515 - (mid - 0.5) * 0.05)),
        0.6 * smooth(0.022, 0, Math.abs(w - 0.6 - (mid - 0.5) * 0.12)) * smooth(0.4, 0.6, fine * 0.4 + mid * 0.6)) * 0.85;
      c = mix(c, FOAM, foam); alpha = Math.max(alpha, foam * 255);
    }
    D[o] = c[0]; D[o + 1] = c[1]; D[o + 2] = c[2]; D[o + 3] = alpha;
  }
}

// Гори: карта висот, намальована під кутом (дальні ряди першими, ближні перекривають).
function paintMountains(img, tx, ty, T, S) {
  const D = img.data, H = Math.ceil(T * (1 + PEAK_SCALE * 1.2));
  const peaks = [];
  for (let Y = ty - 1; Y <= ty + 2; Y++) for (let X = tx - 1; X <= tx + 1; X++) {
    if (S.at(X, Y) !== 'M') continue;
    const edge = S.at(X, Y - 1) !== 'M'; // вершини не мають затуляти прохідну клітинку вище
    PEAKS.forEach(([ox, oy, h], n) => {
      const back = edge && n < 2, z = h * (0.85 + hash(X, Y, 60 + n) * 0.3) * (back ? 0.85 : 1);
      peaks.push([X + ox + (hash(X, Y, 63 + n) - 0.5) * 0.16, Y + oy + (back ? 0.1 : 0) + (hash(X, Y, 66 + n) - 0.5) * 0.12, z, 0.44 + 0.1 * z]);
    });
  }
  if (!peaks.length) return;
  const P = 2, W = T + P * 2;
  const F = coarseField(W, H, 4, [
    (i, j) => { const x = tx + (i - P) / T, y = ty + j / T; return S.weight(warpX(x, y), warpY(x, y), 'M'); },
    (i, j) => tx + (i - P) / T + (fbm((tx + (i - P) / T) * 5, (ty + j / T) * 5, 3, 111) - 0.5) * 0.2,
    (i, j) => ty + j / T + (fbm((tx + (i - P) / T) * 5, (ty + j / T) * 5, 3, 117) - 0.5) * 0.2,
  ]);
  const Z = new Float32Array(W * H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const m = F(0, i, j);
    if (m < 0.4) continue;
    const u = F(1, i, j), v = F(2, i, j);
    let h = 0;
    for (const p of peaks) {
      const dx = u - p[0], dy = (v - p[1]) * 1.15, d = Math.sqrt(dx * dx + dy * dy);
      if (d > p[3]) continue;
      const q = Math.atan2(dy, dx) * 1.12 + p[2] * 9 + d * 1.5, rib = 1 - Math.abs((q - Math.floor(q)) * 2 - 1);
      h = Math.max(h, p[2] * (1 - d / p[3]) ** 1.18 * (0.84 + 0.2 * rib * Math.min(1, d * 7)));
    }
    Z[j * W + i] = smooth(0.4, 0.62, m) * (0.05 + h * 0.95 + (fbm((tx + (i - P) / T) * 14, (ty + j / T) * 14, 3, 121) - 0.5) * 0.075);
  }
  const k = 256 / T, g = T / 4; // похідна за 4 пікселі
  for (let i = 0; i < T; i++) {
    let prev = null;
    for (let j = 0; j < H; j++) {
      const o = j * W + i + P, h = Z[o];
      if (h <= 0) { prev = null; continue; }
      const Y = Math.round(j - h * PEAK_SCALE * T);
      const from = prev === null ? Y : Math.min(prev, Y);
      prev = Y;
      if (from >= T || Y < 0) continue;
      const x = tx + i / T, y = ty + j / T;
      const dx = (Z[o + 2] - Z[o - 2]) * g, dy = (Z[Math.min(H - 1, j + 2) * W + i + P] - Z[Math.max(0, j - 2) * W + i + P]) * g;
      const li = (dx * 0.8 - dy * 0.22 + 0.38) / Math.sqrt(dx * dx + dy * dy + 0.81); // світло зліва-згори
      const lay = fbm(x * 5 + h * 2, h * 26 + y * 3, 3, 131);
      let c = mix(ROCK1, ROCK2, lay * 0.8 + 0.1);
      c = mix(c, MOSS, smooth(0.2, 0.05, h + (lay - 0.5) * 0.12) * 0.85);
      c = mix(c, SNOW, smooth(0.47, 0.53, h + (lay - 0.5) * 0.2) * 0.96);
      const b = 0.5 + Math.max(0, li) * 0.85, n = 0.92 + noise((tx * 256 + i * k) / 2, (ty * 256 + j * k) / 2, 133) * 0.16;
      for (let q = Math.max(0, from); q <= Math.min(T - 1, Y); q++) {
        const e = (q * T + i) * 4;
        D[e] = c[0] * b * 1.03 * n; D[e + 1] = c[1] * b * n; D[e + 2] = c[2] * (b * 0.9 + 0.12) * n; D[e + 3] = 255;
      }
    }
  }
}

// Травинки, квіти й камінці.
function paintGrass(g, tx, ty, T, S) {
  const k = T / 256, spots = [];
  for (let Y = ty - 1; Y <= ty + 1; Y++) for (let X = tx - 1; X <= tx + 1; X++) {
    const r = rng(X * 7349 + Y * 91813);
    for (let n = 0; n < 230; n++) {
      const x = X + r(), y = Y + r(), kind = r(), seed = r();
      if (x > tx - 0.08 && x < tx + 1.08 && y > ty - 0.08 && y < ty + 1.08) spots.push([x, y, kind, seed * 1e9]);
    }
  }
  spots.sort((a, b) => a[1] - b[1]);
  g.lineCap = 'round';
  for (const [x, y, kind, seed] of spots) {
    if (fbm(x * 2.4, y * 2.4, 2, 71) < 0.38) continue;
    const wx = warpX(x, y), wy = warpY(x, y);
    if (S.weight(wx, wy, 'W') > 0.3 || S.weight(wx, wy, 'd') > 0.42 || S.weight(wx, wy, 'M') > 0.4) continue;
    const X = (x - tx) * T, Y = (y - ty) * T, r = rng(seed);
    if (kind < 0.014) { // квіти
      const color = FLOWERS[Math.floor(noise(x * 1.5, y * 1.5, 88) * 3.99)];
      for (let m = 0; m < 5; m++) {
        const a = X + (r() - 0.5) * 26 * k, b = Y + (r() - 0.5) * 16 * k;
        g.fillStyle = 'rgba(20,40,16,.5)'; g.fillRect(a - 0.4 * k, b, k, 5 * k);
        g.fillStyle = color; g.beginPath(); g.arc(a, b, 2.1 * k, 0, 7); g.fill();
        g.fillStyle = 'rgba(255,255,255,.5)'; g.beginPath(); g.arc(a - 0.6 * k, b - 0.6 * k, 0.8 * k, 0, 7); g.fill();
      }
      continue;
    }
    if (kind < 0.022) { // камінець
      const s = (3 + r() * 5) * k;
      g.fillStyle = 'rgba(15,25,15,.4)'; g.beginPath(); g.ellipse(X + s * 0.3, Y + s * 0.4, s * 1.3, s * 0.6, 0, 0, 7); g.fill();
      const q = g.createLinearGradient(X - s, Y - s, X + s, Y + s); q.addColorStop(0, '#c9c6b8'); q.addColorStop(1, '#5f5d5b');
      g.fillStyle = q; g.beginPath(); g.ellipse(X, Y, s, s * 0.68, 0.2, 0, 7); g.fill();
      continue;
    }
    const tone = noise(x * 4, y * 4, 5) * 0.4;
    for (let m = 0; m < 4; m++) {
      const a = X + (m - 1.5) * 2.3 * k, l = (5 + r() * 7) * k, b = (r() - 0.4) * 5 * k;
      g.strokeStyle = css(mix(BLADE1, BLADE2, r() * 0.55 + tone), 0.85);
      g.lineWidth = (1 + r() * 0.7) * k;
      g.beginPath(); g.moveTo(a, Y); g.quadraticCurveTo(a + b * 0.2, Y - l * 0.6, a + b, Y - l); g.stroke();
    }
  }
}

// Сухі кущики й кактус — лише всередині клітинки пустелі.
function paintDesert(g, tx, ty, T) {
  const k = T / 256;
  for (let q = 0; q < 3; q++) {
    const X = (0.15 + hash(tx, ty, 80 + q) * 0.7) * T, Y = (0.35 + hash(tx, ty, 84 + q) * 0.5) * T;
    for (let m = -5; m < 6; m++) {
      g.strokeStyle = m % 2 ? '#8f7a3c' : '#b9a355'; g.lineWidth = 1.5 * k;
      g.beginPath(); g.moveTo(X + m * 0.7 * k, Y); g.quadraticCurveTo(X + m * 1.5 * k, Y - 9 * k, X + m * 3 * k, Y - (15 - Math.abs(m)) * k); g.stroke();
    }
  }
  if (hash(tx, ty, 88) > 0.3) return;
  g.save(); g.translate((0.25 + hash(tx, ty, 89) * 0.5) * T, 0.78 * T); g.scale(k * 0.62, k * 0.62);
  g.lineCap = 'round'; g.lineJoin = 'round';
  g.fillStyle = 'rgba(40,24,10,.35)'; g.beginPath(); g.ellipse(14, 1, 34, 7, 0, 0, 7); g.fill();
  const arms = ['M0 -2V-84', 'M-2 -34H-22V-60', 'M2 -25H22V-49'].map((p) => new Path2D(p));
  for (const [color, w, dx] of [['#1f3a22', 19, 0], ['#4f7d40', 15.5, 0], ['#79a65a', 5, -3.5]]) {
    g.save(); g.translate(dx, 0); g.strokeStyle = color;
    arms.forEach((p, n) => { g.lineWidth = n ? w * 0.75 : w; g.stroke(p); });
    g.restore();
  }
  g.fillStyle = '#d9527a'; g.beginPath(); g.arc(0, -94, 5, 0, 7); g.fill();
  g.restore();
}

// Мости. Настил іде через центри клітинок; у клітинці від центру розходяться «рукави» до сусідніх мостів і берега.
// Осі настилу (одиниця кута — 45°): поперек, \, вздовж, /.
const BRIDGE_AXES = [
  { dx: 1, dy: 0, half: 50, planks: 13, posts: 33 },
  { dx: 1, dy: 1, half: 50 * Math.SQRT2, planks: 18, posts: 47 },
  { dx: 0, dy: 1, half: 50, planks: 13, posts: 33 },
  { dx: -1, dy: 1, half: 50 * Math.SQRT2, planks: 18, posts: 47 },
];
const AXIS_OF = { h: 0, a: 1, v: 2, b: 3 };
const RAIL = 25; // від осі настилу до поручня
const HUB = 34;  // від центру помосту (восьмикутник, де сходяться кілька мостів) до його сторони

// Контур восьмикутника зі сторонами на відстані d від центру, повернутими до 8 напрямків.
function octagon(g, d) {
  const R = d / Math.cos(Math.PI / 8);
  for (let n = 0; n < 8; n++) { const t = (n + 0.5) * Math.PI / 4; g[n ? 'lineTo' : 'moveTo'](R * Math.cos(t), R * Math.sin(t)); }
  g.closePath();
}
const inOctagon = (x, y, d) => BRIDGE_AXES.every(({ dx, dy }) => Math.abs(x * dx + y * dy) < d * Math.hypot(dx, dy));

const axisAt = (S, x, y) => AXIS_OF[S.raw(x, y).toLowerCase()] ?? -1; // −1 — не міст

// Рукави мосту в клітинці: [{ dir: 0…7 (по 45°), len }].
function bridgeArms(X, Y, own, S) {
  const arms = [], stubs = [];
  for (let dir = 0; dir < 8; dir++) {
    const k = dir % 4, { dx, dy, half } = BRIDGE_AXES[k], d = dir < 4 ? 1 : -1;
    const x = X + dx * d, y = Y + dy * d, next = axisAt(S, x, y);
    if (next >= 0) {
      if (own === k || next === k) arms.push({ dir, len: half }); // один із двох мостів веде до іншого
    } else if (own === k) {
      const land = S.raw(x, y) !== 'W';
      if (k % 2 === 0) (land ? arms : stubs).push({ dir, len: half + 14 }); // кінці заходять на берег
      else {
        const cross = [axisAt(S, x, Y), axisAt(S, X, y)].includes(4 - k); // зустрічний діагональний міст сходиться в тому самому куті
        (land ? arms : stubs).push({ dir, len: half + (land ? 34 : cross ? 27 : 6) }); // берег у куті клітинки далі, ніж на її стороні
      }
    }
  }
  return arms.length >= 2 ? arms : [...arms, ...stubs]; // міст завернув — кінець, що веде у воду, не потрібен
}

// Частини настилу однієї клітинки: { X, Y, axis, a, b, sector? } — відрізок a…b уздовж осі від центру клітинки.
// Прямий міст — одна частина; поворот — два рукави, зрізані по бісектрисі (corners — кути повороту);
// три й більше рукавів (або два під гострим кутом) сходяться на восьмикутному помості (hub).
function bridgeParts(X, Y, S) {
  const own = axisAt(S, X, Y);
  if (own < 0) return { parts: [], corners: [], hub: null };
  const arms = bridgeArms(X, Y, own, S).sort((p, q) => p.dir - q.dir);
  if (arms.length === 2 && arms[1].dir - arms[0].dir === 4) {
    return { parts: [{ X, Y, axis: arms[0].dir, a: -arms[1].len, b: arms[0].len }], corners: [], hub: null };
  }
  // Кут від кожного рукава до наступного за годинниковою стрілкою.
  const gaps = arms.map((o, n) => ((arms[(n + 1) % arms.length].dir - o.dir + 8) % 8 || 8) * Math.PI / 4);
  const isHub = arms.length > 2 || Math.min(...gaps) < Math.PI / 2 - 0.01;
  // На повороті рукав заходить за центр, щоб закрити зовнішній кут.
  const back = isHub ? 0 : Math.max(0, -RAIL / Math.tan(Math.max(...gaps) / 2)) + 3;
  const parts = arms.map(({ dir, len }, n) => {
    const mid = dir * Math.PI / 4, before = gaps[(n + arms.length - 1) % arms.length];
    const span = dir < 4 ? { axis: dir, a: -back, b: len } : { axis: dir - 4, a: -len, b: back };
    return { X, Y, ...span, turn: !isHub, sector: [mid - before / 2, mid + gaps[n] / 2] };
  });
  const corners = isHub ? [] : arms.map((o, n) => ({ X, Y, angle: o.dir * Math.PI / 4 + gaps[n] / 2, r: RAIL / Math.sin(gaps[n] / 2) }));
  return { parts, corners, hub: isHub ? { X, Y, dirs: arms.map((o) => o.dir) } : null };
}

function paintBridge(g, tx, ty, T, S) {
  const parts = [], corners = [], hubs = [];
  for (let Y = ty - 1; Y <= ty + 1; Y++) for (let X = tx - 1; X <= tx + 1; X++) {
    const cell = bridgeParts(X, Y, S);
    parts.push(...cell.parts); corners.push(...cell.corners);
    if (cell.hub) hubs.push(cell.hub);
  }
  // Початок координат — центр клітинки, 100 одиниць — її сторона.
  const center = (m) => { g.translate((m.X - tx + 0.5) * T, (m.Y - ty + 0.5) * T); g.scale(T / 100, T / 100); };
  const along = (m) => { center(m); g.rotate(m.axis * Math.PI / 4); };
  const clipSector = (m) => {
    if (!m.sector) return;
    const before = g.getTransform();
    center(m); g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 200, m.sector[0], m.sector[1]); g.closePath();
    g.setTransform(before); g.clip();
  };
  const sameTurn = (m, o) => m.turn && m.X === o.X && m.Y === o.Y; // рукави повороту розділяє бісектриса
  // Вирізає з області малювання фігуру, яку додає fn.
  const clipOut = (fn) => {
    const before = g.getTransform();
    g.beginPath(); g.rect(0, 0, T, T); fn(); g.setTransform(before); g.clip('evenodd');
  };
  const clipOutDeck = (o) => clipOut(() => { along(o); g.rect(o.a, -22, o.b - o.a, 45); });
  // Чи лежить точка (x, y від центру клітинки m) на помості або на настилі іншої частини.
  const covered = (m, x, y) => hubs.some((o) => o !== m && inOctagon(x + (m.X - o.X) * 100, y + (m.Y - o.Y) * 100, HUB + 4)) || parts.some((o) => {
    if (o === m || sameTurn(m, o) || o.axis === m.axis) return false;
    const t = o.axis * Math.PI / 4, px = x + (m.X - o.X) * 100, py = y + (m.Y - o.Y) * 100;
    const u = px * Math.cos(t) + py * Math.sin(t), v = py * Math.cos(t) - px * Math.sin(t);
    return u > o.a && u < o.b && Math.abs(v) < 29;
  });
  const post = () => { g.fillStyle = '#3a2212'; g.fillRect(-3, -5.5, 6.5, 11); g.fillStyle = '#c08c58'; g.fillRect(-2.2, -4.7, 3, 7.5); };

  for (const water of [true, false]) { // тінь — одним контуром, щоб на стиках не темнішала
    g.beginPath();
    for (const m of parts) {
      if ((GROUND[S.raw(m.X, m.Y)] === 'W') !== water) continue;
      g.save(); g.translate(T * 0.015, T * 0.04); along(m); g.rect(m.a, -RAIL, m.b - m.a, RAIL * 2 + 3); g.restore();
    }
    for (const m of hubs) {
      if ((GROUND[S.raw(m.X, m.Y)] === 'W') !== water) continue;
      g.save(); g.translate(T * 0.015, T * 0.04); center(m); octagon(g, HUB + 3); g.restore();
    }
    g.fillStyle = water ? 'rgba(6,20,40,.38)' : 'rgba(60,36,14,.35)'; g.fill();
  }
  // Рукави помостів — останніми: сусідні діагоналі сходяться аж за межею клітинки, поверх прямого мосту.
  const isRay = (m) => +(!!m.sector && !m.turn);
  for (const m of [...parts].sort((p, q) => isRay(p) - isRay(q))) { // дошки
    const { half, planks, dx } = BRIDGE_AXES[m.axis], step = half * 2 / planks;
    const line = dx ? m.X * dx : m.Y, across = [m.Y, m.Y - m.X, m.X, m.Y + m.X][m.axis];
    g.save(); clipSector(m); along(m);
    for (let i = Math.floor((m.a + half) / step); i * step - half < m.b; i++) {
      const tone = hash(line * planks + i, across, 95), x = Math.max(m.a, i * step - half), w = Math.min((i + 1) * step - half - 0.7, m.b) - x;
      if (w <= 0) continue;
      g.fillStyle = css(mix(rgb('#7d5431'), rgb('#bd8a55'), tone)); g.fillRect(x, -25 + tone * 2, w, 49);
      g.fillStyle = 'rgba(255,232,190,.28)'; g.fillRect(x, -25 + tone * 2, Math.min(w, 1.1), 49);
      g.fillStyle = 'rgba(40,18,8,.35)'; g.fillRect(x + w * 0.6, -23, 0.5, 45);
    }
    g.restore();
  }
  for (const c of corners) { // шов на повороті
    g.save(); center(c); g.rotate(c.angle); g.fillStyle = 'rgba(40,18,8,.6)'; g.fillRect(0, -0.6, c.r, 1.2); g.restore();
  }
  for (const m of hubs) { // поміст: дошки кільцями довкола центру
    g.save(); center(m);
    g.beginPath(); octagon(g, HUB); g.fillStyle = '#3f2716'; g.fill();
    const rings = 5, step = HUB / rings, k = Math.tan(Math.PI / 8);
    for (let n = 0; n < 8; n++) {
      g.save(); g.rotate(n * Math.PI / 4);
      for (let q = 0; q < rings; q++) {
        const tone = hash(m.X * 8 + n, m.Y * 8 + q, 97), u = q * step + (q ? 0.35 : 0), v = (q + 1) * step - 0.35;
        g.fillStyle = css(mix(rgb('#7d5431'), rgb('#bd8a55'), tone));
        g.beginPath(); g.moveTo(u, -u * k + 0.3); g.lineTo(v, -v * k + 0.3); g.lineTo(v, v * k - 0.3); g.lineTo(u, u * k - 0.3); g.closePath(); g.fill();
        g.fillStyle = 'rgba(255,232,190,.22)'; g.fillRect(v - 1.1, -v * k + 0.5, 1.1, v * k * 2 - 1);
      }
      g.restore();
    }
    g.restore();
  }
  for (const m of parts) { // поручні — крім місць, де в настил вливається інший міст
    const t = m.axis * Math.PI / 4;
    g.save();
    if (m.turn) clipSector(m);
    for (const o of parts) if (o.axis !== m.axis && !sameTurn(m, o)) clipOutDeck(o);
    for (const o of hubs) clipOut(() => { center(o); octagon(g, HUB); });
    along(m);
    for (const y of [-27, 23]) {
      g.fillStyle = '#3f2716'; g.fillRect(m.a, y, m.b - m.a, 5);
      g.fillStyle = '#a9764a'; g.fillRect(m.a, y + 0.6, m.b - m.a, 2);
    }
    g.restore();
    for (const y of [-24.5, 25.5]) for (let q = -2; q <= 2; q++) { // стовпчики
      const x = q * BRIDGE_AXES[m.axis].posts;
      if (x < m.a + 5 || x > m.b - 5 || (m.turn && !q)) continue;
      if (covered(m, x * Math.cos(t) - y * Math.sin(t), x * Math.sin(t) + y * Math.cos(t))) continue;
      g.save(); along(m); g.translate(x, y); post(); g.restore();
    }
  }
  for (const m of hubs) { // поручні помосту — там, де мосту немає
    g.save();
    for (const o of parts) clipOutDeck(o);
    center(m); g.lineJoin = 'round';
    g.beginPath(); octagon(g, HUB + 1); g.strokeStyle = '#3f2716'; g.lineWidth = 5; g.stroke();
    g.translate(0, -0.9); g.strokeStyle = '#a9764a'; g.lineWidth = 2; g.stroke();
    g.restore();
    const R = (HUB + 1) / Math.cos(Math.PI / 8);
    for (let n = 0; n < 8; n++) {
      const angle = (n + 0.5) * Math.PI / 4;
      if (m.dirs.includes(n) || m.dirs.includes((n + 1) % 8) || covered(m, R * Math.cos(angle), R * Math.sin(angle))) continue;
      g.save(); center(m); g.rotate(angle); g.translate(R, 0); g.rotate(Math.PI / 2); post(); g.restore();
    }
  }
  for (const c of corners) { g.save(); center(c); g.rotate(c.angle); g.translate(c.r, 0); g.rotate(Math.PI / 2); post(); g.restore(); }
}

function paintForest(g, tx, ty, T, S) {
  const COLS = 5, ROWS = 7, k = T / 256, list = [];
  for (let Y = ty - 1; Y <= ty + 1; Y++) for (let X = tx - 1; X <= tx + 1; X++) {
    if (S.at(X, Y) !== 'F') continue;
    const open = S.at(X, Y - 1) !== 'F'; // крони не затуляють прохідну клітинку вище
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const n = r * COLS + c, x = X + (c + 0.5 + (hash(X, Y, 140 + n) - 0.5) * 0.8) / COLS, y = Y + (r + 0.5 + (hash(X, Y, 180 + n) - 0.5) * 0.6) / ROWS;
      if (open && y - Y < 0.27) continue;
      if (x < tx - 0.2 || x > tx + 1.2 || y < ty - 0.05 || y > ty + 1.5) continue;
      if (S.weight(warpX(x, y), warpY(x, y), 'F') < 0.5) continue;
      list.push([x, y, hash(X, Y, 220 + n), (X * 4099 + Y * 131071 + n * 17) | 0]);
    }
  }
  list.sort((a, b) => a[1] - b[1]);
  for (const [x, y, size, seed] of list) {
    const kind = fbm(x * 0.9, y * 0.9, 2, 201) > 0.54 ? 'oak' : 'fir';
    stampTree(g, kind, seed, (x - tx) * T, (y - ty) * T, k, 0.92 + size * 0.3);
  }
}

// Темний континент: ті самі малюнки, знебарвлені й затемнені.
export function darken(c) {
  const copy = makeCanvas(c.width, c.height), g = c.getContext('2d');
  copy.getContext('2d').drawImage(c, 0, 0);
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalAlpha = 0.65; g.globalCompositeOperation = 'color'; g.fillStyle = '#6f6690'; g.fillRect(0, 0, c.width, c.height);
  g.globalAlpha = 1; g.globalCompositeOperation = 'multiply'; g.fillStyle = '#a096bb'; g.fillRect(0, 0, c.width, c.height);
  g.globalCompositeOperation = 'destination-in'; g.drawImage(copy, 0, 0); // прозоре лишається прозорим
  g.restore();
}

// Малює клітинку (x, y) розміром size × size пікселів; near — символи сусідів. Повертає canvas.
export function paintTile({ x, y, size, near, dark }) {
  const c = makeCanvas(size, size), g = c.getContext('2d', { willReadFrequently: false });
  const S = surroundings(x, y, near), img = g.createImageData(size, size);
  const here = S.at(x, y);
  paintGround(img, x, y, size, S);
  g.putImageData(img, 0, 0);
  if (/[^WdM]/.test(near)) paintGrass(g, x, y, size, S);
  if (here === 'd' && S.raw(x, y) === 'd') paintDesert(g, x, y, size);
  if (near.includes('M')) {
    const over = g.getImageData(0, 0, size, size);
    paintMountains(over, x, y, size, S);
    g.putImageData(over, 0, 0);
  }
  if (/[hvabHVAB]/.test(near)) paintBridge(g, x, y, size, S);
  if (near.includes('F')) paintForest(g, x, y, size, S);
  if (dark) darken(c);
  return c;
}
