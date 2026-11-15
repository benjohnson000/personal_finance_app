import { $ } from './utils.js';
import { renderAll } from './render.js';

// The ledger is the default view; these screens replace it when shown.
const screens = { trends: '#trends-screen', trips: '#trips-screen', settings: '#settings-screen' };
const statusMessages = { trips: '#trip-message', settings: '#category-message' };

export const isScreenVisible = name => !$(screens[name]).hidden;

export function showScreen(name) {
  for (const [screen, selector] of Object.entries(screens)) {
    const active = screen === name;
    document.body.classList.toggle(`show-${screen}`, active);
    $(selector).hidden = !active;
  }
  if (statusMessages[name]) $(statusMessages[name]).textContent = '';
  renderAll();
}

export function setNavigationVisible(visible) {
  ['#open-dashboard', '#open-trends', '#open-trips', '#open-settings'].forEach(selector => { $(selector).hidden = !visible; });
}

export function initNavigation() {
  $('#open-dashboard').onclick = () => showScreen('ledger');
  $('#open-trends').onclick = () => showScreen('trends');
  $('#open-trips').onclick = () => showScreen('trips');
  $('#open-settings').onclick = () => showScreen('settings');
}
