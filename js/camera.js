// Камера: яка частина карти видима. Плавно стежить за ціллю (героєм).
export function createCamera() {
  return { x: 0, y: 0, initialized: false }; // x, y — лівий верхній кут у пікселях світу
}

// Куди камера «хоче» стати, щоб ціль була в центрі, без виходу за краї карти.
function targetPosition(view, mapPx, focusPx) {
  const clamp = (v, size, viewSize) =>
    size <= viewSize ? (size - viewSize) / 2 : Math.min(Math.max(v, 0), size - viewSize);
  return {
    x: clamp(focusPx.x - view.width / 2, mapPx.w, view.width),
    y: clamp(focusPx.y - view.height / 2, mapPx.h, view.height),
  };
}

// dt — секунди з попереднього кадру. Перший виклик ставить камеру одразу.
export function updateCamera(camera, view, map, focusTile, tileSize, dt) {
  const mapPx = { w: map.width * tileSize, h: map.height * tileSize };
  const focusPx = { x: (focusTile.x + 0.5) * tileSize, y: (focusTile.y + 0.5) * tileSize };
  const t = targetPosition(view, mapPx, focusPx);
  if (!camera.initialized) {
    camera.x = t.x; camera.y = t.y; camera.initialized = true;
    return;
  }
  const k = 1 - Math.exp(-10 * dt); // плавність, не залежить від частоти кадрів
  camera.x += (t.x - camera.x) * k;
  camera.y += (t.y - camera.y) * k;
  if (Math.abs(t.x - camera.x) < 0.5) camera.x = t.x;
  if (Math.abs(t.y - camera.y) < 0.5) camera.y = t.y;
}
