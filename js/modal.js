// Accessible modals: focus moves in on open and back on close, Esc closes,
// and the rest of the page is made inert while a modal is open.
const closers = new Map();

export const isModalOpen = layer => layer.classList.contains('show');

function setBackgroundInert(inert) {
  [...document.body.children].forEach(element => {
    if (!element.classList.contains('modal-wrap') && element.tagName !== 'SCRIPT') element.inert = inert;
  });
}

const firstField = layer => layer.querySelector('input:not([type=radio]):not([type=hidden]), select, textarea, button:not(.close)');

export function openModal(layer, focusTarget = firstField(layer)) {
  if (!isModalOpen(layer)) layer.returnFocus = document.activeElement;
  layer.classList.add('show');
  layer.setAttribute('aria-hidden', 'false');
  setBackgroundInert(true);
  focusTarget?.focus();
}

export function closeModal(layer) {
  if (!isModalOpen(layer)) return;
  layer.classList.remove('show');
  layer.setAttribute('aria-hidden', 'true');
  if (![...closers.keys()].some(isModalOpen)) setBackgroundInert(false);
  if (layer.returnFocus?.isConnected) layer.returnFocus.focus();
}

// Closes the modal from its × button, a click on the backdrop, or Esc.
export function setupModal(layer, closeButton, onClose = () => {}) {
  const close = () => { onClose(); closeModal(layer); };
  closers.set(layer, close);
  closeButton.onclick = close;
  layer.addEventListener('click', event => { if (event.target === layer) close(); });
}

document.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return;
  const open = [...closers.keys()].filter(isModalOpen).pop();
  if (!open) return;
  event.preventDefault();
  closers.get(open)();
});
