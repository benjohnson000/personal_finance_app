// Per-device preferences on the Settings screen, kept in localStorage.
import { $ } from './utils.js';
import { state } from './state.js';
import { renderAll } from './render.js';

const keys = {
  darkMode: 'ledgerly-dark-mode',
  smoothIncomes: 'ledgerly-smooth-all-incomes',
  legacySmoothPaycheques: 'ledgerly-smooth-paycheques'
};

const read = key => { try { return localStorage.getItem(key); } catch { return null; } };
const write = (key, value) => { try { localStorage.setItem(key, value); } catch { /* storage unavailable */ } };
const remove = key => { try { localStorage.removeItem(key); } catch { /* storage unavailable */ } };

function setDarkMode(enabled) {
  document.body.classList.toggle('dark-mode', enabled);
  $('#dark-mode-toggle').checked = enabled;
  write(keys.darkMode, String(enabled));
}

function setSmoothAllIncomes(enabled) {
  state.smoothAllIncomes = enabled;
  $('#smooth-all-incomes-toggle').checked = enabled;
  write(keys.smoothIncomes, String(enabled));
  remove(keys.legacySmoothPaycheques);
}

export function initPreferences() {
  setDarkMode(read(keys.darkMode) === 'true');
  setSmoothAllIncomes(read(keys.smoothIncomes) === 'true' || read(keys.legacySmoothPaycheques) === 'true');
  $('#dark-mode-toggle').onchange = event => setDarkMode(event.target.checked);
  $('#smooth-all-incomes-toggle').onchange = event => { setSmoothAllIncomes(event.target.checked); renderAll(); };
}
