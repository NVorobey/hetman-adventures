// Введення: клавіатура (ПК), дотик/миша по карті та екранний хрестик.
// Усе зводиться до одного: «який напрямок {dx, dy} зараз запитано».

const KEY_DIRS = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  KeyW: [0, -1], KeyS: [0, 1], KeyA: [-1, 0], KeyD: [1, 0],
  KeyQ: [-1, -1], KeyZ: [-1, 1], KeyC: [1, 1], // E — кінець тижня (див. main.js)
  Numpad8: [0, -1], Numpad2: [0, 1], Numpad4: [-1, 0], Numpad6: [1, 0],
  Numpad7: [-1, -1], Numpad9: [1, -1], Numpad1: [-1, 1], Numpad3: [1, 1],
};

const sign = (v) => (v > 0 ? 1 : v < 0 ? -1 : 0);

// Кут → один із 8 напрямків (сектори по 45°).
export function dirFromVector(vx, vy) {
  if (vx === 0 && vy === 0) return null;
  const a = Math.atan2(vy, vx);
  const i = Math.round(a / (Math.PI / 4));
  const dx = Math.round(Math.cos(i * Math.PI / 4));
  const dy = Math.round(Math.sin(i * Math.PI / 4));
  return { dx, dy };
}

// opts.getHeroScreenCenter() → {x, y} у CSS-пікселях canvas.
// opts.getTileSize() — щоб не реагувати на дотик до самого героя.
export function createInput(canvas, dpad, opts) {
  const heldKeys = new Set();
  let pointerDir = null;   // напрямок від дотику/миші по карті
  let activePointer = null; // палець чи миша, що веде героя
  let dpadDir = null;      // напрямок від екранного хрестика
  let latched = null;      // останній натиснутий напрямок (щоб короткий тап теж зробив крок)
  let lastPress = 0;       // коли було останнє натискання (для комбінацій клавіш)
  let enabled = true;
  const listeners = { confirm: [] };

  function keyboardDir() {
    let dx = 0, dy = 0;
    for (const code of heldKeys) { const d = KEY_DIRS[code]; dx += d[0]; dy += d[1]; }
    dx = sign(dx); dy = sign(dy);
    return dx || dy ? { dx, dy } : null;
  }

  function press(dir) {
    if (!dir || !enabled) return;
    latched = dir;
    lastPress = performance.now();
  }

  // Забути все, що затиснуто: щоб рухатися далі, треба натиснути знову.
  function releaseAll() {
    heldKeys.clear();
    activePointer = null; pointerDir = null; dpadDir = null; latched = null;
  }

  // --- клавіатура ---
  window.addEventListener('keydown', (e) => {
    // Набір у полі вводу (кількість військ тощо) — не чіпаємо.
    if (e.target instanceof HTMLInputElement) return;
    // Enter/пробіл на кнопці меню — нехай натискає кнопку.
    if ((e.code === 'Enter' || e.code === 'Space') && e.target instanceof HTMLButtonElement) return;
    if (e.code === 'Enter' || e.code === 'Space' || e.code === 'Escape') {
      listeners.confirm.forEach((f) => f(e.code));
      e.preventDefault();
      return;
    }
    if (!KEY_DIRS[e.code]) return;
    if (!e.metaKey && !e.ctrlKey && !e.altKey) e.preventDefault();
    // З Cmd/Ctrl/Alt це скорочення браузера, а не рух; до того ж на Mac із затиснутим Cmd keyup не приходить.
    if (e.repeat || !enabled || e.metaKey || e.ctrlKey || e.altKey) return;
    heldKeys.add(e.code);
    press(keyboardDir());
  });
  window.addEventListener('keyup', (e) => {
    // Відпустили Cmd: keyup клавіш, які відпустили разом із ним, на Mac загублено — вважаємо відпущеними всі.
    if (e.key === 'Meta') heldKeys.clear(); else heldKeys.delete(e.code);
  });
  window.addEventListener('blur', releaseAll);

  // --- дотик / миша по карті: рух у бік пальця, поки тримаєш ---
  function pointerToDir(e) {
    const r = canvas.getBoundingClientRect();
    const c = opts.getHeroScreenCenter();
    const vx = e.clientX - r.left - c.x, vy = e.clientY - r.top - c.y;
    const half = opts.getTileSize() / 2;
    if (Math.abs(vx) < half && Math.abs(vy) < half) return null;
    return dirFromVector(vx, vy);
  }
  canvas.addEventListener('pointerdown', (e) => {
    if (!enabled || e.button !== 0 || e.ctrlKey) return; // правий клік відкриває меню браузера, і pointerup губиться
    activePointer = e.pointerId;
    canvas.setPointerCapture(e.pointerId);
    pointerDir = pointerToDir(e);
    press(pointerDir);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerId === activePointer) pointerDir = pointerToDir(e);
  });
  const endPointer = (e) => { if (e.pointerId === activePointer) { activePointer = null; pointerDir = null; } };
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);

  // --- екранний хрестик ---
  if (dpad) {
    for (const btn of dpad.querySelectorAll('[data-dx]')) {
      const dir = { dx: Number(btn.dataset.dx), dy: Number(btn.dataset.dy) };
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        if (!enabled) return;
        btn.setPointerCapture(e.pointerId);
        btn.classList.add('active');
        dpadDir = dir;
        press(dir);
      });
      const release = () => { btn.classList.remove('active'); if (dpadDir === dir) dpadDir = null; };
      btn.addEventListener('pointerup', release);
      btn.addEventListener('pointercancel', release);
      btn.addEventListener('lostpointercapture', release);
    }
  }

  return {
    // Напрямок, який треба виконати зараз, або null.
    // Перший крок трохи чекає, щоб встигла натиснутися друга клавіша діагоналі.
    takeDirection(comboDelayMs) {
      if (!enabled) { latched = null; return null; }
      if (performance.now() - lastPress < comboDelayMs) return null;
      const held = dpadDir || pointerDir || keyboardDir();
      const dir = held || latched;
      latched = null;
      return dir;
    },
    // Вимкнення (відкрилося вікно) забуває затиснуте: інакше після закриття вікна біля замку чи ворога
    // герой одразу крокував би туди знову, і вікно відкривалося б без кінця.
    setEnabled(v) { enabled = v; if (!v) releaseAll(); },
    onConfirm(f) { listeners.confirm.push(f); },
  };
}
