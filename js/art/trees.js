// Ялина й листяне дерево для мальованого лісу. Кілька варіантів кожного малюємо раз і далі лише «штампуємо».
// (x, y) — основа стовбура, s — масштаб.
import { rng, rgb, mix, css, makeCanvas } from './noise.js';

const FIR_DARK = rgb('#15301f'), FIR_LIT = [rgb('#5f8f45'), rgb('#4b8050')];
const OAK = [['#1c3a1a', '#86a844'], ['#223d18', '#a3b04a'], ['#1d3d22', '#6f9d47']].map((p) => p.map(rgb));

function shadow(g, rx, ry) {
  g.fillStyle = 'rgba(8,16,14,.38)';
  g.beginPath(); g.ellipse(11, 1, rx, ry, 0.12, 0, 7); g.fill();
}

function drawFir(g, x, y, s, seed) {
  const r = rng(seed), lit = FIR_LIT[r() < 0.5 ? 0 : 1];
  g.save(); g.translate(x, y); g.scale(s, s);
  shadow(g, 22, 7);
  g.fillStyle = '#4a3020'; g.fillRect(-2, -9, 4, 10);
  g.lineCap = 'round';
  const tiers = 10, H = 74 + r() * 14;
  for (let t = 0; t < tiers; t++) {
    const u = t / (tiers - 1), top = -7 - u * (H - 9), w = (19 - u * 17.5) * (1 + (r() - 0.5) * 0.14);
    g.fillStyle = css(mix(FIR_DARK, lit, 0.08 + u * 0.12));
    g.beginPath(); g.moveTo(-w, top + 3); g.quadraticCurveTo(0, top + 7, w, top + 3); g.lineTo(1, top - 15 * (1 - u * 0.4)); g.fill();
    for (let q = Math.round(12 + (1 - u) * 24); q > 0; q--) { // хвоя: світліша з боку сонця
      const v = r() * 2 - 1, d = r(), X = v * w * (0.35 + d * 0.65), Y = top - 9 * (1 - Math.abs(v)) * (1 - d) + d * 4;
      const l = Math.max(0, 0.62 - v * 0.6) * (0.45 + u * 0.45) * (1.05 - d * 0.45);
      g.strokeStyle = css(mix(FIR_DARK, lit, Math.min(1.15, l + r() * 0.22)));
      g.lineWidth = 1 + r() * 1.1;
      g.beginPath(); g.moveTo(X, Y - 2.5); g.lineTo(X + v * 4.5, Y + 2.5 + r() * 2); g.stroke();
    }
  }
  g.restore();
}

function drawOak(g, x, y, s, seed) {
  const r = rng(seed), [dark, lit] = OAK[Math.floor(r() * 3)];
  g.save(); g.translate(x, y); g.scale(s, s);
  shadow(g, 27, 9);
  g.fillStyle = '#4b3422';
  g.beginPath(); g.moveTo(-4, 1); g.lineTo(-2.4, -24); g.lineTo(3, -24); g.lineTo(5, 1); g.fill();
  g.fillStyle = '#76553a'; g.fillRect(-3, -22, 1.8, 21);
  const blobs = [];
  for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; blobs.push([Math.cos(a) * 13, -36 + Math.sin(a) * 11, 11 + r() * 3]); }
  blobs.push([0, -39, 15]);
  g.fillStyle = css(dark);
  for (const b of blobs) { g.beginPath(); g.arc(b[0], b[1], b[2], 0, 7); g.fill(); }
  // листя шарами: від тіні до освітленого
  for (const [p, count] of [[0, 110], [0.35, 150], [0.7, 120], [1, 65]]) for (let i = 0; i < count; i++) {
    const b = blobs[Math.floor(r() * 9)], a = r() * 6.283, d = Math.sqrt(r()) * b[2] * (1.08 - p * 0.25);
    const X = b[0] + Math.cos(a) * d - p * 3, Y = b[1] + Math.sin(a) * d - p * 3.5;
    const l = (-X * 0.6 - (Y + 36) * 0.85) / 30 + 0.42 - ((X - b[0]) * 0.6 + (Y - b[1]) * 0.8) / b[2] * 0.25;
    if (p && l < p * 0.55 - 0.05) continue;
    g.fillStyle = css(mix(dark, lit, Math.max(0, Math.min(1.12, l * 0.75 + p * 0.28 + (r() - 0.5) * 0.22))));
    g.beginPath(); g.ellipse(X, Y, 1.5 + r() * 1.3, 1 + r() * 0.7, r() * 3, 0, 7); g.fill();
  }
  g.restore();
}

const VARIANTS = 12, MAX_SCALE = 1.22, LEFT = 32, UP = 98, WIDTH = 74, HEIGHT = 112; // розміри штампа в одиницях дерева
const stamps = new Map();

export function stampTree(g, kind, seed, x, y, k, scale) {
  const n = Math.abs(seed) % VARIANTS, key = `${kind}${n}:${k}`, u = k * MAX_SCALE;
  let c = stamps.get(key);
  if (!c) {
    if (stamps.size > VARIANTS * 6) stamps.clear(); // змінився розмір екрана — старі не потрібні
    c = makeCanvas(Math.ceil(WIDTH * u), Math.ceil(HEIGHT * u));
    (kind === 'oak' ? drawOak : drawFir)(c.getContext('2d'), LEFT * u, UP * u, u, n * 7919 + 13);
    stamps.set(key, c);
  }
  const q = scale / MAX_SCALE;
  g.drawImage(c, x - LEFT * u * q, y - UP * u * q, c.width * q, c.height * q);
}
