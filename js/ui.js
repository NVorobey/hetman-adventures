// Прості HTML-вікна поверх карти (місто, меню тощо).
export function createUI() {
  const modal = document.getElementById('modal');
  const title = document.getElementById('modal-title');
  const body = document.getElementById('modal-body');
  const actions = document.getElementById('modal-actions');
  const content = document.getElementById('modal-content');
  const closeBtn = document.getElementById('modal-close');
  const toast = document.getElementById('toast');
  let onClose = null;
  let toastTimer = 0;

  function close() {
    if (modal.hidden) return;
    modal.hidden = true;
    const f = onClose; onClose = null;
    f?.();
  }
  closeBtn.addEventListener('click', close);

  return {
    isOpen: () => !modal.hidden,
    // buttons: [{ label, note?, onClick, disabled? }] — кнопки дій над кнопкою закриття.
    // content — довільний DOM-вузол (наприклад, вікно найму) між текстом і кнопками.
    open({ heading, text = '', content: node = null, buttons = [], closeLabel = 'Вийти' }, closeCallback) {
      title.textContent = heading;
      body.textContent = text;
      body.hidden = !text;
      content.replaceChildren(...(node ? [node] : []));
      actions.replaceChildren(...buttons.map((b) => {
        const el = document.createElement('button');
        el.className = 'btn btn-wide';
        el.disabled = !!b.disabled;
        const label = document.createElement('span');
        label.textContent = b.label;
        el.append(label);
        if (b.note) {
          const note = document.createElement('small');
          note.textContent = b.note;
          el.append(note);
        }
        el.addEventListener('click', () => b.onClick());
        return el;
      }));
      closeBtn.textContent = closeLabel;
      onClose = closeCallback ?? null;
      modal.hidden = false;
      (actions.querySelector('button:not(:disabled)') ?? content.querySelector('button:not(:disabled)') ?? closeBtn)
        .focus({ preventScroll: true });
    },
    close,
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
