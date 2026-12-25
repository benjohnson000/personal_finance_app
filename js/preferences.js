// Per-device preferences on the Settings screen, kept in localStorage.
import { $, $$, storage } from './utils.js';
import { state } from './state.js';
import { renderAll } from './render.js';

const keys = {
  theme: 'ledgerly-theme',
  legacyDarkMode: 'ledgerly-dark-mode',
  chartStyle: 'ledgerly-chart-style',
  smoothIncomes: 'ledgerly-smooth-all-incomes',
  legacySmoothPaycheques: 'ledgerly-smooth-paycheques',
  tripBands: 'ledgerly-trip-bands'
};
const themeColours = { light: '#f7f8f4', dark: '#101712' };
const systemDark = window.matchMedia('(prefers-color-scheme: dark)');

const { get: read, set: write, remove } = storage;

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

function setShowTripBands(enabled) {
  state.showTripBands = enabled;
  $('#trip-bands-toggle').checked = enabled;
  write(keys.tripBands, String(enabled));
}

function setChartStyle(style) {
  state.chartStyle = style === 'bars' ? 'bars' : 'pie';
  $('#chart-style-select').value = state.chartStyle;
  write(keys.chartStyle, state.chartStyle);
}

export function initPreferences() {
  setChartStyle(read(keys.chartStyle));
  $('#chart-style-select').onchange = event => { setChartStyle(event.target.value); renderAll(); };
  // Older versions stored only a dark-mode on/off flag.
  setTheme(read(keys.theme) || (read(keys.legacyDarkMode) === 'true' ? 'dark' : 'system'));
  systemDark.addEventListener('change', applyTheme);
  $$('input[name="theme"]').forEach(input => { input.onchange = () => setTheme(input.value); });
  setSmoothAllIncomes(read(keys.smoothIncomes) === 'true' || read(keys.legacySmoothPaycheques) === 'true');
  $('#smooth-all-incomes-toggle').onchange = event => { setSmoothAllIncomes(event.target.checked); renderAll(); };
  setShowTripBands(read(keys.tripBands) === 'true');
  $('#trip-bands-toggle').onchange = event => { setShowTripBands(event.target.checked); renderAll(); };
}
