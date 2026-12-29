// Значки чар: малюються на canvas (власне оформлення). drawSpellIcon(ctx, id, size) — у квадрат size × size від (0, 0).
// spellIcon(id, size, cls) — готовий <canvas> для вікон.

const BG = { // фон значка: [світлий центр, темний край]
  hurricane: ['#6f8aa8', '#1d2838'], attention: ['#b48a3c', '#3a2810'], lightning: ['#4a5fb8', '#121838'],
  fireball: ['#b0461c', '#2c0e06'], ice: ['#6cb6dc', '#12324a'], stoneskin: ['#8a8378', '#2a2622'],
  livewater: ['#3c9c5c', '#0e2c18'], clone: ['#b8962e', '#33270a'],
  towngate: ['#3f8fa0', '#0c2830'], castlegate: ['#7a5ab0', '#1c1034'], troops: ['#4f8a4a', '#14280f'], leap: ['#8a4cc0', '#1e0c34'],
};

function frame(ctx, s, [light, dark]) {
  const g = ctx.createRadialGradient(s * 0.5, s * 0.42, s * 0.05, s * 0.5, s * 0.5, s * 0.72);
  g.addColorStop(0, light); g.addColorStop(1, dark);
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.roundRect(s * 0.03, s * 0.03, s * 0.94, s * 0.94, s * 0.16); ctx.fill();
  ctx.lineWidth = s * 0.04; ctx.strokeStyle = '#c9a84a'; ctx.stroke();
}

const glow = (ctx, color, blur) => { ctx.shadowColor = color; ctx.shadowBlur = blur; };

// Портал для чар переходу: сяйна арка, крізь яку видно місто чи замок.
function portal(ctx, s, light, color, inside) {
  const arch = (r, top) => {
    ctx.beginPath(); ctx.moveTo(s * (0.5 - r), s * 0.86); ctx.lineTo(s * (0.5 - r), s * top);
    ctx.arc(s * 0.5, s * top, s * r, Math.PI, 0); ctx.lineTo(s * (0.5 + r), s * 0.86); ctx.closePath();
  };
  arch(0.34, 0.46);
  const g = ctx.createLinearGradient(0, s * 0.12, 0, s * 0.86);
  g.addColorStop(0, color); g.addColorStop(1, light);
  ctx.fillStyle = g; ctx.fill();
  ctx.save(); ctx.clip(); inside(); ctx.restore();
  arch(0.34, 0.46);
  glow(ctx, light, s * 0.1);
  ctx.strokeStyle = light; ctx.lineWidth = s * 0.05; ctx.lineJoin = 'round'; ctx.stroke(); ctx.shadowBlur = 0;
}
const poly = (ctx, s, color, pts) => {
  ctx.fillStyle = color; ctx.beginPath(); for (const [x, y] of pts) ctx.lineTo(s * x, s * y); ctx.closePath(); ctx.fill(); ctx.stroke();
};

const DRAW = {
  troops(ctx, s) { // корогва й троє списників під нею
    ctx.strokeStyle = '#1c1206'; ctx.lineWidth = s * 0.018; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    poly(ctx, s, '#d8b45a', [[0.485, 0.1], [0.515, 0.1], [0.515, 0.6], [0.485, 0.6]]);
    poly(ctx, s, '#c0322a', [[0.515, 0.13], [0.86, 0.16], [0.77, 0.25], [0.86, 0.35], [0.515, 0.38]]);
    ctx.fillStyle = '#f2c230'; ctx.beginPath(); ctx.arc(s * 0.64, s * 0.255, s * 0.055, 0, 7); ctx.fill();
    const man = (x, y, coat) => {
      poly(ctx, s, '#8a5a2a', [[x - 0.125, y - 0.3], [x - 0.1, y - 0.3], [x - 0.1, y + 0.24], [x - 0.125, y + 0.24]]);
      poly(ctx, s, '#e4e8ee', [[x - 0.145, y - 0.29], [x - 0.112, y - 0.4], [x - 0.08, y - 0.29]]);
      poly(ctx, s, coat, [[x - 0.08, y], [x + 0.08, y], [x + 0.12, y + 0.24], [x - 0.12, y + 0.24]]);
      ctx.fillStyle = '#e8b890'; ctx.beginPath(); ctx.arc(s * x, s * (y - 0.06), s * 0.07, 0, 7); ctx.fill(); ctx.stroke();
      poly(ctx, s, '#2a2a2a', [[x - 0.075, y - 0.09], [x - 0.055, y - 0.18], [x + 0.055, y - 0.18], [x + 0.075, y - 0.09]]);
    };
    man(0.29, 0.6, '#2f5f9f'); man(0.75, 0.6, '#2f5f9f'); man(0.52, 0.65, '#d9a441');
  },
  towngate(ctx, s) { // хатки під стріхами й дзвіниця
    portal(ctx, s, '#d6fbff', '#1f6f86', () => {
      ctx.strokeStyle = '#2a1a0c'; ctx.lineWidth = s * 0.018; ctx.lineJoin = 'round';
      poly(ctx, s, '#efe3c8', [[0.44, 0.42], [0.58, 0.42], [0.58, 0.8], [0.44, 0.8]]);
      poly(ctx, s, '#3f9a5a', [[0.41, 0.42], [0.51, 0.2], [0.61, 0.42]]);
      poly(ctx, s, '#f6eedb', [[0.21, 0.62], [0.43, 0.62], [0.43, 0.84], [0.21, 0.84]]);
      poly(ctx, s, '#d9a441', [[0.17, 0.63], [0.32, 0.46], [0.47, 0.63]]);
      poly(ctx, s, '#f6eedb', [[0.55, 0.64], [0.79, 0.64], [0.79, 0.84], [0.55, 0.84]]);
      poly(ctx, s, '#c0562e', [[0.51, 0.65], [0.67, 0.49], [0.83, 0.65]]);
      ctx.fillStyle = '#3a2414';
      ctx.fillRect(s * 0.29, s * 0.7, s * 0.07, s * 0.14); ctx.fillRect(s * 0.64, s * 0.7, s * 0.07, s * 0.14); ctx.fillRect(s * 0.485, s * 0.47, s * 0.05, s * 0.08);
    });
  },
  castlegate(ctx, s) { // мури з двома вежами й брамою
    portal(ctx, s, '#f0dcff', '#4a2a86', () => {
      ctx.strokeStyle = '#1e1826'; ctx.lineWidth = s * 0.018; ctx.lineJoin = 'round';
      poly(ctx, s, '#a49cac', [[0.34, 0.56], [0.41, 0.56], [0.41, 0.51], [0.47, 0.51], [0.47, 0.56], [0.53, 0.56], [0.53, 0.51], [0.59, 0.51], [0.59, 0.56], [0.66, 0.56], [0.66, 0.84], [0.34, 0.84]]);
      for (const x of [0.29, 0.71]) {
        poly(ctx, s, '#bcb4c4', [[x - 0.08, 0.44], [x + 0.08, 0.44], [x + 0.08, 0.84], [x - 0.08, 0.84]]);
        poly(ctx, s, '#b8322a', [[x - 0.1, 0.44], [x, 0.26], [x + 0.1, 0.44]]);
        ctx.fillStyle = '#2a2034'; ctx.fillRect(s * (x - 0.02), s * 0.53, s * 0.04, s * 0.09);
      }
      ctx.fillStyle = '#3a2414'; ctx.beginPath(); ctx.moveTo(s * 0.42, s * 0.84); ctx.lineTo(s * 0.42, s * 0.7);
      ctx.arc(s * 0.5, s * 0.7, s * 0.08, Math.PI, 0); ctx.lineTo(s * 0.58, s * 0.84); ctx.closePath(); ctx.fill(); ctx.stroke();
    });
  },
  hurricane(ctx, s) { // вихор: спіраль із кількох дуг
    ctx.lineCap = 'round';
    for (let i = 0; i < 5; i++) {
      const y = s * (0.26 + i * 0.12), w = s * (0.34 - i * 0.055);
      ctx.strokeStyle = i % 2 ? '#dfe8f2' : '#a9bdd2'; ctx.lineWidth = s * 0.055;
      ctx.beginPath(); ctx.ellipse(s * 0.5 + Math.sin(i) * s * 0.04, y, w, s * 0.05, 0, Math.PI * 0.1, Math.PI * 1.75); ctx.stroke();
    }
    ctx.fillStyle = '#6b4a2a'; // підхоплені листя/камінці
    for (const [x, y] of [[0.22, 0.3], [0.8, 0.4], [0.26, 0.62]]) { ctx.beginPath(); ctx.arc(s * x, s * y, s * 0.025, 0, 7); ctx.fill(); }
  },
  attention(ctx, s) { // солдатик стоїть струнко: п'ятки разом, руки по швах, погляд уперед
    ctx.translate(s * 0.5, s * 0.5); ctx.scale(1.14, 1.08); ctx.translate(-s * 0.5, -s * 0.52); // фігурка на весь значок
    const x = (v) => s * v;
    const fillPath = (pts, color) => { ctx.fillStyle = color; ctx.beginPath(); pts.forEach(([a, b], i) => (i ? ctx.lineTo(x(a), x(b)) : ctx.moveTo(x(a), x(b)))); ctx.closePath(); ctx.fill(); ctx.stroke(); };
    ctx.strokeStyle = '#2a1a0c'; ctx.lineWidth = s * 0.018; ctx.lineJoin = 'round';
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(x(0.5), x(0.885), x(0.17), x(0.035), 0, 0, 7); ctx.fill(); // тінь
    // чоботи (п'ятки разом, носки трохи врізнобіч)
    fillPath([[0.44, 0.8], [0.5, 0.8], [0.5, 0.875], [0.37, 0.88], [0.38, 0.855], [0.44, 0.84]], '#3a2414');
    fillPath([[0.5, 0.8], [0.56, 0.8], [0.56, 0.84], [0.62, 0.855], [0.63, 0.88], [0.5, 0.875]], '#3a2414');
    // шаровари
    fillPath([[0.41, 0.6], [0.59, 0.6], [0.57, 0.81], [0.505, 0.81], [0.5, 0.66], [0.495, 0.81], [0.43, 0.81]], '#2f4f8f');
    // жупан
    fillPath([[0.4, 0.36], [0.6, 0.36], [0.62, 0.64], [0.38, 0.64]], '#b8322a');
    ctx.strokeStyle = '#e9c46a'; ctx.lineWidth = s * 0.012; // ґудзики й пояс
    ctx.beginPath(); ctx.moveTo(x(0.5), x(0.37)); ctx.lineTo(x(0.5), x(0.63)); ctx.stroke();
    ctx.fillStyle = '#e9c46a'; ctx.fillRect(x(0.39), x(0.52), x(0.22), x(0.035));
    ctx.strokeStyle = '#2a1a0c'; ctx.lineWidth = s * 0.018;
    // руки по швах
    fillPath([[0.34, 0.37], [0.4, 0.37], [0.4, 0.6], [0.35, 0.6]], '#9c2a24');
    fillPath([[0.6, 0.37], [0.66, 0.37], [0.65, 0.6], [0.6, 0.6]], '#9c2a24');
    for (const hx of [0.375, 0.625]) { ctx.fillStyle = '#e8b890'; ctx.beginPath(); ctx.arc(x(hx), x(0.625), x(0.028), 0, 7); ctx.fill(); ctx.stroke(); }
    // голова, вуса, шапка
    ctx.fillStyle = '#e8b890'; ctx.beginPath(); ctx.arc(x(0.5), x(0.28), x(0.075), 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#2a1a0c';
    for (const ex of [0.473, 0.527]) { ctx.beginPath(); ctx.arc(x(ex), x(0.275), x(0.009), 0, 7); ctx.fill(); }
    ctx.lineWidth = s * 0.014; ctx.beginPath(); ctx.moveTo(x(0.455), x(0.315)); ctx.quadraticCurveTo(x(0.5), x(0.295), x(0.545), x(0.315)); ctx.stroke();
    ctx.lineWidth = s * 0.018;
    fillPath([[0.42, 0.23], [0.58, 0.23], [0.565, 0.12], [0.435, 0.12]], '#2a2a2a'); // смушева шапка
    fillPath([[0.565, 0.12], [0.62, 0.16], [0.58, 0.2]], '#b8322a'); // червоний шлик
  },
  lightning(ctx, s) { // зигзаг блискавки
    glow(ctx, '#bcd4ff', s * 0.12);
    ctx.fillStyle = '#fff4b0'; ctx.strokeStyle = '#f2c230'; ctx.lineWidth = s * 0.025; ctx.lineJoin = 'round';
    ctx.beginPath();
    for (const [x, y] of [[0.58, 0.12], [0.3, 0.52], [0.48, 0.52], [0.36, 0.88], [0.72, 0.42], [0.53, 0.42], [0.66, 0.12]]) ctx.lineTo(s * x, s * y);
    ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.shadowBlur = 0;
  },
  fireball(ctx, s) { // вогняна куля з хвостом
    for (const [r, c, dx] of [[0.3, 'rgba(255,90,20,0.55)', -0.08], [0.24, '#ff7a1a', -0.03], [0.17, '#ffb02a', 0], [0.09, '#fff2b0', 0.02]]) {
      ctx.fillStyle = c; ctx.beginPath(); ctx.arc(s * (0.56 + dx), s * (0.56 + dx), s * r, 0, 7); ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,120,30,0.7)'; // язики полум'я назад угору-ліворуч
    for (const [a, l] of [[-2.3, 0.42], [-2.0, 0.34], [-2.6, 0.32]]) {
      ctx.beginPath(); ctx.moveTo(s * 0.5 + Math.cos(a + 1.4) * s * 0.14, s * 0.5 + Math.sin(a + 1.4) * s * 0.14);
      ctx.lineTo(s * 0.5 + Math.cos(a) * s * l, s * 0.5 + Math.sin(a) * s * l);
      ctx.lineTo(s * 0.5 + Math.cos(a - 1.4) * s * 0.14, s * 0.5 + Math.sin(a - 1.4) * s * 0.14); ctx.fill();
    }
  },
  ice(ctx, s) { // сніжинка-кристал
    glow(ctx, '#d8f2ff', s * 0.08);
    ctx.strokeStyle = '#eefaff'; ctx.lineCap = 'round'; ctx.lineWidth = s * 0.045;
    const c = s * 0.5, r = s * 0.32;
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3, x = c + Math.cos(a) * r, y = c + Math.sin(a) * r;
      ctx.beginPath(); ctx.moveTo(c, c); ctx.lineTo(x, y); ctx.stroke();
      for (const k of [0.55, 0.8]) for (const d of [-0.6, 0.6]) {
        const mx = c + Math.cos(a) * r * k, my = c + Math.sin(a) * r * k;
        ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(mx + Math.cos(a + d) * s * 0.08, my + Math.sin(a + d) * s * 0.08); ctx.stroke();
      }
    }
    ctx.shadowBlur = 0;
  },
  stoneskin(ctx, s) { // кам'яний щит
    ctx.fillStyle = '#a49c90'; ctx.strokeStyle = '#3a342e'; ctx.lineWidth = s * 0.03;
    ctx.beginPath(); ctx.moveTo(s * 0.5, s * 0.14); ctx.lineTo(s * 0.8, s * 0.26); ctx.lineTo(s * 0.76, s * 0.6);
    ctx.quadraticCurveTo(s * 0.68, s * 0.8, s * 0.5, s * 0.88); ctx.quadraticCurveTo(s * 0.32, s * 0.8, s * 0.24, s * 0.6); ctx.lineTo(s * 0.2, s * 0.26); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(40,34,30,0.7)'; ctx.lineWidth = s * 0.018; // тріщини-кладка
    for (const l of [[[0.3, 0.38], [0.5, 0.42], [0.7, 0.36]], [[0.5, 0.42], [0.47, 0.62], [0.6, 0.72]], [[0.47, 0.62], [0.3, 0.6]]]) {
      ctx.beginPath(); l.forEach(([x, y], i) => (i ? ctx.lineTo(s * x, s * y) : ctx.moveTo(s * x, s * y))); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.beginPath(); ctx.ellipse(s * 0.38, s * 0.3, s * 0.08, s * 0.04, -0.4, 0, 7); ctx.fill();
  },
  livewater(ctx, s) { // флакон із зеленою водою
    ctx.fillStyle = '#d8e8dc'; ctx.strokeStyle = '#1e3a26'; ctx.lineWidth = s * 0.025;
    ctx.fillRect(s * 0.43, s * 0.14, s * 0.14, s * 0.16); ctx.strokeRect(s * 0.43, s * 0.14, s * 0.14, s * 0.16);
    ctx.fillStyle = '#8a5a2a'; ctx.fillRect(s * 0.41, s * 0.1, s * 0.18, s * 0.07);
    const g = ctx.createRadialGradient(s * 0.44, s * 0.56, s * 0.02, s * 0.5, s * 0.62, s * 0.26);
    g.addColorStop(0, '#c8ffd0'); g.addColorStop(0.5, '#3fd06a'); g.addColorStop(1, '#126a30');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(s * 0.5, s * 0.62, s * 0.25, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffffff'; // іскорки
    for (const [x, y, r] of [[0.42, 0.56, 0.03], [0.58, 0.68, 0.02], [0.52, 0.5, 0.015]]) { ctx.beginPath(); ctx.arc(s * x, s * y, s * r, 0, 7); ctx.fill(); }
  },
  clone(ctx, s) { // троє воїнів-силуетів, задні — прозоріші
    const man = (x, y, k, a) => {
      ctx.globalAlpha = a; ctx.fillStyle = '#ffe7a0';
      ctx.beginPath(); ctx.arc(s * x, s * (y - 0.2 * k), s * 0.075 * k, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.moveTo(s * (x - 0.12 * k), s * (y + 0.2 * k)); ctx.quadraticCurveTo(s * x, s * (y - 0.24 * k), s * (x + 0.12 * k), s * (y + 0.2 * k)); ctx.closePath(); ctx.fill();
    };
    man(0.3, 0.5, 0.9, 0.45); man(0.7, 0.5, 0.9, 0.45); man(0.5, 0.58, 1.2, 1);
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#7dff8a'; ctx.font = `800 ${Math.round(s * 0.26)}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.strokeStyle = '#123a1a'; ctx.lineWidth = s * 0.03; ctx.strokeText('+', s * 0.8, s * 0.2); ctx.fillText('+', s * 0.8, s * 0.2);
  },
  leap(ctx, s) { // два кола-портали і дуга-переліт
    for (const [x, y] of [[0.26, 0.74], [0.74, 0.74]]) {
      const g = ctx.createRadialGradient(s * x, s * y, 0, s * x, s * y, s * 0.16);
      g.addColorStop(0, '#f6e6ff'); g.addColorStop(0.6, '#b46cff'); g.addColorStop(1, 'rgba(120,40,200,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(s * x, s * y, s * 0.16, s * 0.07, 0, 0, 7); ctx.fill();
    }
    ctx.strokeStyle = '#efd8ff'; ctx.lineWidth = s * 0.04; ctx.setLineDash([s * 0.06, s * 0.05]); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(s * 0.26, s * 0.68); ctx.quadraticCurveTo(s * 0.5, s * 0.05, s * 0.72, s * 0.6); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = '#efd8ff'; ctx.beginPath(); ctx.moveTo(s * 0.76, s * 0.66); ctx.lineTo(s * 0.64, s * 0.56); ctx.lineTo(s * 0.8, s * 0.52); ctx.closePath(); ctx.fill();
  },
};

export function drawSpellIcon(ctx, id, s) {
  ctx.save();
  frame(ctx, s, BG[id] ?? ['#555', '#222']);
  DRAW[id]?.(ctx, s);
  ctx.restore();
}

export function spellIcon(id, size = 48, cls = 'spell-icon') {
  const c = document.createElement('canvas'), dpr = Math.min(3, window.devicePixelRatio || 1);
  c.width = c.height = Math.round(size * dpr);
  c.style.width = c.style.height = `${size}px`;
  c.className = cls;
  drawSpellIcon(c.getContext('2d'), id, c.width);
  return c;
}
