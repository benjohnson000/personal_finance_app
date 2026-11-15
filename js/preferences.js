// Per-device preferences on the Settings screen, kept in localStorage.
import { $, $$ } from './utils.js';
import { state } from './state.js';
import { renderAll } from './render.js';

const keys = {
  theme: 'ledgerly-theme',
  legacyDarkMode: 'ledgerly-dark-mode',
  smoothIncomes: 'ledgerly-smooth-all-incomes',
  legacySmoothPaycheques: 'ledgerly-smooth-paycheques'
};
const themeColours = { light: '#f7f8f4', dark: '#101712' };
const systemDark = window.matchMedia('(prefers-color-scheme: dark)');

const read = key => { try { return localStorage.getItem(key); } catch { return null; } };
const write = (key, value) => { try { localStorage.setItem(key, value); } catch { /* storage unavailable */ } };
const remove = key => { try { localStorage.removeItem(key); } catch { /* storage unavailable */ } };

let themeChoice = 'system';

function applyTheme() {
  const dark = themeChoice === 'dark' || (themeChoice === 'system' && systemDark.matches);
  document.body.classList.toggle('dark-mode', dark);
  $('meta[name="theme-color"]').content = themeColours[dark ? 'dark' : 'light'];
}

function setTheme(choice) {
  themeChoice = ['light', 'dark', 'system'].includes(choice) ? choice : 'system';
  $$('input[name="theme"]').forEach(input => { input.checked = input.value === themeChoice; });
  write(keys.theme, themeChoice);
  remove(keys.legacyDarkMode);
  applyTheme();
}

function setSmoothAllIncomes(enabled) {
  state.smoothAllIncomes = enabled;
  $('#smooth-all-incomes-toggle').checked = enabled;
  write(keys.smoothIncomes, String(enabled));
  remove(keys.legacySmoothPaycheques);
}

export function initPreferences() {
  // Older versions stored only a dark-mode on/off flag.
  setTheme(read(keys.theme) || (read(keys.legacyDarkMode) === 'true' ? 'dark' : 'system'));
  systemDark.addEventListener('change', applyTheme);
  $$('input[name="theme"]').forEach(input => { input.onchange = () => setTheme(input.value); });
  setSmoothAllIncomes(read(keys.smoothIncomes) === 'true' || read(keys.legacySmoothPaycheques) === 'true');
  $('#smooth-all-incomes-toggle').onchange = event => { setSmoothAllIncomes(event.target.checked); renderAll(); };
}
