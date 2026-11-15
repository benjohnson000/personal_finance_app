import { $, $$ } from './utils.js';
import { renderAll } from './render.js';

// One screen is visible at a time. "welcome" is the signed-out landing page.
const screens = { welcome: '#welcome-screen', ledger: '#ledger-screen', trends: '#trends-screen', trips: '#trips-screen', settings: '#settings-screen' };
// Signed-in screens in tab order: swiping and slide direction follow this.
export const screenOrder = ['ledger', 'trends', 'trips', 'settings'];
const statusMessages = { settings: '#category-message' };
let currentScreen = null;

export const isScreenVisible = name => currentScreen === name;
export const currentScreenName = () => currentScreen;

// Slides the new screen in from the side it sits on in the tab order.
function slideIn(name, previous) {
  const from = screenOrder.indexOf(previous);
  const to = screenOrder.indexOf(name);
  if (from < 0 || to < 0 || from === to) return;
  const section = $(screens[name]);
  section.classList.remove('slide-from-left', 'slide-from-right');
  void section.offsetWidth; // restart the animation if it's already running
  section.classList.add(to > from ? 'slide-from-right' : 'slide-from-left');
  section.addEventListener('animationend', () => section.classList.remove('slide-from-left', 'slide-from-right'), { once: true });
}

export function showScreen(name) {
  const previous = currentScreen;
  currentScreen = name;
  for (const [screen, selector] of Object.entries(screens)) $(selector).hidden = screen !== name;
  $$('[data-screen]').forEach(button => {
    if (button.dataset.screen === name) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  });
  if (statusMessages[name]) $(statusMessages[name]).textContent = '';
  if (name !== previous) {
    window.scrollTo(0, 0);
    slideIn(name, previous);
  }
  renderAll();
}

// Signed-in navigation: top links on wider screens, a bottom tab bar on phones.
export function setSignedInLayout(signedIn) {
  document.body.classList.toggle('signed-in', signedIn);
  $('#top-nav').hidden = !signedIn;
  $('#tab-bar').hidden = !signedIn;
}

// While data loads, figures and lists are faded out rather than showing empty or $0.00 values.
export function setLoading(loading) {
  $('main').setAttribute('aria-busy', String(loading));
}

export function initNavigation() {
  $$('[data-screen]').forEach(button => { button.onclick = () => showScreen(button.dataset.screen); });
}
