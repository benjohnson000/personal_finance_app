// Swipe left or right on a phone to move between the signed-in screens, in tab-bar order.
import { currentScreenName, screenOrder, showScreen } from './navigation.js';

const minDistance = 60;
const maxDuration = 600;
const edgeGuard = 24; // leave the screen edges to the browser's own back/forward swipe
// Places where a horizontal drag already means something else.
const ignoredTargets = '.cash-flow-chart, .month-chart, .period-selector, .segmented, input, select, textarea, .tab-bar, .modal-wrap';

let start = null;

function onTouchStart(event) {
  start = null;
  if (event.touches.length !== 1 || !document.body.classList.contains('signed-in')) return;
  if (document.querySelector('.modal-wrap.show') || event.target.closest(ignoredTargets)) return;
  const touch = event.touches[0];
  if (touch.clientX < edgeGuard || touch.clientX > window.innerWidth - edgeGuard) return;
  start = { x: touch.clientX, y: touch.clientY, time: Date.now() };
}

function onTouchEnd(event) {
  if (!start) return;
  const touch = event.changedTouches[0];
  const dx = touch.clientX - start.x;
  const dy = touch.clientY - start.y;
  const quick = Date.now() - start.time < maxDuration;
  start = null;
  // Mostly horizontal, long enough and quick: anything else is a scroll or a tap.
  if (!quick || Math.abs(dx) < minDistance || Math.abs(dx) < Math.abs(dy) * 1.5) return;
  const index = screenOrder.indexOf(currentScreenName());
  if (index < 0) return;
  const next = screenOrder[index + (dx < 0 ? 1 : -1)];
  if (next) showScreen(next);
}

export function initSwipe() {
  document.addEventListener('touchstart', onTouchStart, { passive: true });
  document.addEventListener('touchend', onTouchEnd, { passive: true });
  document.addEventListener('touchcancel', () => { start = null; }, { passive: true });
}
