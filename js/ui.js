// Прості HTML-вікна поверх карти (місто тощо).
export function createUI() {
  const modal = document.getElementById('modal');
  const title = document.getElementById('modal-title');
  const body = document.getElementById('modal-body');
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
    open({ heading, text }, closeCallback) {
      title.textContent = heading;
      body.textContent = text;
      onClose = closeCallback ?? null;
      modal.hidden = false;
      closeBtn.focus({ preventScroll: true });
    },
    close,
    // Коротке повідомлення внизу екрана.
    toast(text) {
      toast.textContent = text;
      toast.classList.add('show');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => toast.classList.remove('show'), 1400);
    },
  };
}
