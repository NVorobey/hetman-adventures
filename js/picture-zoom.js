// Картинка, яку можна збільшити: натиснув — вона на весь екран, натиснув ще раз (або Esc) — повернулась у вікно.
// draw(canvas) малює картинку на полотні будь-якого розміру; великий варіант малюється заново, тож лишається чітким.
const MAX_SIDE = 2600; // більше полотно лише сповільнило б телефон

function canvasFor(draw, width, height, about) {
  const c = document.createElement('canvas');
  c.width = Math.round(width); c.height = Math.round(height);
  c.setAttribute('role', 'img');
  c.setAttribute('aria-label', about);
  draw(c);
  return c;
}

// На телефоні, що стоїть вертикально, широка картинка лягає боком — так вона вдвічі більша; повернутий телефон показує її рівно.
// На ПК, хоч яке вузьке вікно, — завжди рівно (умова — в css/style.css).
function showBig({ draw, width, height, about, onClose }) {
  const view = document.createElement('dialog');
  view.className = 'picture-view';
  view.setAttribute('aria-label', about);
  const side = Math.min(MAX_SIDE, Math.max(innerWidth, innerHeight) * (window.devicePixelRatio || 1));
  view.append(canvasFor(draw, side, side * height / width, about));
  view.style.setProperty('--ratio', width / height);
  view.addEventListener('click', () => view.close());
  // Клавіші не мають дійти до вікна під картинкою й до героя. Esc закриває <dialog> сам.
  view.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); view.close(); }
  });
  view.addEventListener('close', () => { view.remove(); onClose?.(); });
  document.body.append(view);
  view.showModal();
}

// Кнопка з картинкою. Повертає { root, redraw } — redraw потрібен, коли довантажились малюнки.
export function zoomablePicture({ draw, width, height, about, onClose }) {
  const root = document.createElement('button');
  root.type = 'button';
  root.className = 'picture-zoom';
  root.title = 'Збільшити';
  const small = canvasFor(draw, width * 2, height * 2, about);
  const mark = document.createElement('span');
  mark.className = 'picture-zoom-mark';
  mark.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="6.5"/><path d="M15 15l6 6M10 7v6M7 10h6"/></svg>';
  root.append(small, mark);
  root.addEventListener('click', () => showBig({ draw, width, height, about, onClose }));
  return { root, redraw: () => draw(small) };
}
