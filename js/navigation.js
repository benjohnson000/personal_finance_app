import { $, $$ } from './utils.js';
import { renderAll } from './render.js';

// One screen is visible at a time. "welcome" is the signed-out landing page.
const screens = { welcome: '#welcome-screen', ledger: '#ledger-screen', trends: '#trends-screen', trips: '#trips-screen', settings: '#settings-screen' };
const statusMessages = { settings: '#category-message' };
let currentScreen = null;

export const isScreenVisible = name => currentScreen === name;

export function showScreen(name) {
  const changed = name !== currentScreen;
  currentScreen = name;
  for (const [screen, selector] of Object.entries(screens)) $(selector).hidden = screen !== name;
  $$('[data-screen]').forEach(button => {
    if (button.dataset.screen === name) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  });
  if (statusMessages[name]) $(statusMessages[name]).textContent = '';
  if (changed) window.scrollTo(0, 0);
  renderAll();
}

// Signed-in navigation: top links on wider screens, a bottom tab bar on phones.
export function setSignedInLayout(signedIn) {
  document.body.classList.toggle('signed-in', signedIn);
  $('#top-nav').hidden = !signedIn;
  $('#tab-bar').hidden = !signedIn;
}

export function initNavigation() {
  $$('[data-screen]').forEach(button => { button.onclick = () => showScreen(button.dataset.screen); });
}
