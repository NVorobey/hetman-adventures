// Прості HTML-вікна поверх карти (місто, меню тощо).
import { CONFIG } from './config.js';

export function createUI() {
  const modal = document.getElementById('modal');
  const title = document.getElementById('modal-title');
  const body = document.getElementById('modal-body');
  const actions = document.getElementById('modal-actions');
  const content = document.getElementById('modal-content');
  const closeBtn = document.getElementById('modal-close');
  const toast = document.getElementById('toast');
  let onClose = null;
  let anyClick = false; // closeOnClick відкритого вікна
  let toastTimer = 0;
  let hotkeys = new Map(); // цифра → кнопка відкритого вікна

  // Захист від випадкового вибору. Герой крокує вже від торкання, тож вікно може з'явитися просто під пальцем,
  // і відпускання «натиснуло» б його кнопку. Тому вікно приймає лише натискання, що почалися після його відкриття,
  // а вікно з careful — ще й не одразу (подвійний тап чи клік).
  let readyAt = 0;
  let isCareful = false;     // careful відкритого вікна
  let pointerAt = 0;         // коли почалося останнє натискання пальцем чи мишею
  const keyAt = new Map();   // клавіша → коли її натиснули (без автоповтору)
  window.addEventListener('pointerdown', () => {
    pointerAt = performance.now();
    if (isCareful && pointerAt < readyAt) readyAt = pointerAt + CONFIG.carefulDelay * 1000; // серія швидких тапів — чекаємо паузи
  }, { capture: true });
  modal.addEventListener('click', (e) => {
    // detail 0 — натискання з клавіатури або програмне, їх перевіряє keydown нижче
    if (e.detail === 0 || pointerAt >= readyAt) return;
    e.preventDefault();
    e.stopPropagation();
  }, { capture: true });
  window.addEventListener('keydown', (e) => {
    if (!e.repeat) keyAt.set(e.code, performance.now());
    if (modal.hidden || !['Enter', 'NumpadEnter', 'Space', 'Escape'].includes(e.code)) return;
    if ((keyAt.get(e.code) ?? 0) >= readyAt) return;
    e.preventDefault();
    e.stopImmediatePropagation();
  }, { capture: true });

  function close() {
    if (modal.hidden) return;
    modal.hidden = true;
    const f = onClose; onClose = null;
    f?.();
  }
  closeBtn.addEventListener('click', close);
  // Клік, що відкрив це вікно, теж спливає сюди, але його кнопки вже немає на сторінці — такий пропускаємо.
  modal.addEventListener('click', (e) => { if (anyClick && e.target.isConnected) close(); });

  // Цифри (верхній ряд і цифрова клавіатура) натискають пронумеровані кнопки. Перехоплюємо раніше за рух
  // героя (js/input.js), інакше після закриття вікна герой пішов би в бік натиснутої цифри.
  window.addEventListener('keydown', (e) => {
    if (modal.hidden || e.ctrlKey || e.altKey || e.metaKey || e.target instanceof HTMLInputElement) return;
    const el = hotkeys.get(Number(/^(?:Digit|Numpad)(\d)$/.exec(e.code)?.[1] ?? NaN));
    if (!el) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (!e.repeat) el.click(); // на вимкненій кнопці click() нічого не робить
  }, { capture: true });

  return {
    isOpen: () => !modal.hidden,
    // buttons: [{ label, note?, onClick, disabled?, number?, current? }] — кнопки дій над кнопкою закриття.
    // number — цифра перед назвою, нею ж кнопку можна натиснути з клавіатури; current — «ви тут».
    // fromTop — прокрутити вікно догори (інакше лишається прокрутка попереднього вікна).
    // closeOnClick — вікно закриває клік або тап будь-де (прокрутка пальцем кліком не вважається).
    // closeLabel: null — без кнопки закриття (content має власні кнопки); Esc однаково закриває.
    // careful — вікно з важливим вибором (бій): перші CONFIG.carefulDelay секунд натискання не діють.
    // content — довільний DOM-вузол (наприклад, вікно найму) між текстом і кнопками.
    open({ heading, text = '', content: node = null, buttons = [], closeLabel = 'Вийти', fromTop = false, closeOnClick = false, careful = false }, closeCallback) {
      title.textContent = heading;
      body.textContent = text;
      body.hidden = !text;
      content.replaceChildren(...(node ? [node] : []));
      hotkeys = new Map();
      actions.replaceChildren(...buttons.map((b) => {
        const el = document.createElement('button');
        el.className = b.current ? 'btn btn-wide btn-current' : 'btn btn-wide';
        el.disabled = !!b.disabled;
        const label = document.createElement('span');
        label.textContent = b.number ? `${b.number}. ${b.label}` : b.label;
        if (b.number) hotkeys.set(b.number, el);
        el.append(label);
        if (b.note) {
          const note = document.createElement('small');
          note.textContent = b.note;
          el.append(note);
        }
        el.addEventListener('click', () => b.onClick());
        return el;
      }));
      closeBtn.hidden = closeLabel === null;
      closeBtn.textContent = closeLabel ?? '';
      onClose = closeCallback ?? null;
      modal.hidden = false;
      isCareful = careful;
      readyAt = performance.now() + (careful ? CONFIG.carefulDelay * 1000 : 0);
      anyClick = closeOnClick;
      if (fromTop) modal.firstElementChild.scrollTop = 0;
      (actions.querySelector('button:not(:disabled)') ?? content.querySelector('button:not(:disabled):not(.troop-zoom):not(.picture-zoom)') ?? closeBtn)
        .focus({ preventScroll: true });
    },
    close,
    // Прокрутка вікна: прочитати й відновити, коли повертаємося в попереднє вікно.
    getScroll: () => modal.firstElementChild.scrollTop,
    setScroll: (top) => { modal.firstElementChild.scrollTop = top; },
    // Закрити без виклику колбека (коли одразу відкриваємо інше вікно).
    replaceClose() { onClose = null; modal.hidden = true; },
    // Коротке повідомлення внизу екрана.
    toast(text) {
      toast.textContent = text;
      toast.classList.add('show');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => toast.classList.remove('show'), 1600);
    },
  };
}
