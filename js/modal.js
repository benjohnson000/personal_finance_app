export const openModal = layer => layer.classList.add('show');
export const closeModal = layer => layer.classList.remove('show');
export const isModalOpen = layer => layer.classList.contains('show');

// Closes the modal from its × button or a click on the backdrop.
export function setupModal(layer, closeButton, onClose = () => {}) {
  const close = () => { onClose(); closeModal(layer); };
  closeButton.onclick = close;
  layer.addEventListener('click', event => { if (event.target === layer) close(); });
}
