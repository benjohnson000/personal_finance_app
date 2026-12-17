// The "Spread over a date range" part of the entry form.
import { $, currency, plural, parseDateKey, toDateKey } from './utils.js';
import { state } from './state.js';
import { calculateAmount } from './calculator.js';
import { daysBetween, isSpread } from './spread.js';

const maxSpreadDays = 3660;
const form = $('#entry-form');
const toggle = () => form.elements.spread;
const errors = { 'spread-start': '#spread-start-error', 'spread-end': '#spread-end-error' };

export function setSpreadError(field, message = '') {
  $(errors[field]).textContent = message;
  form.elements[field].setAttribute('aria-invalid', String(Boolean(message)));
}

export const clearSpreadErrors = () => Object.keys(errors).forEach(field => setSpreadError(field));

// "$8.15 a day over 136 days", once there's an amount and a valid range.
function updateSpreadHint() {
  const start = form.elements['spread-start'].value;
  const end = form.elements['spread-end'].value;
  let amount = null;
  try { amount = calculateAmount(form.elements.amount.value); } catch { /* shown on save */ }
  const days = start && end && end >= start ? daysBetween(start, end).length : 0;
  $('#spread-hint').textContent = amount && days && days <= maxSpreadDays
    ? `About ${currency(amount / days)} a day over ${plural(days, 'day')}. Your ledger still lists it on the date above.`
    : 'Charts and Trends count it evenly across these days. Your ledger still lists it on the date above.';
}

function showSpreadDates() {
  const on = toggle().checked;
  $('#spread-dates').hidden = !on;
  if (on && !form.elements['spread-start'].value) form.elements['spread-start'].value = form.elements.date.value;
  if (!on) clearSpreadErrors();
  updateSpreadHint();
}

// Spreads the entry over its date and the 13 days before it, e.g. a paycheque covering two weeks.
function spreadOverTwoWeeks() {
  const end = form.elements.date.value;
  toggle().checked = true;
  clearSpreadErrors();
  if (end) {
    const start = parseDateKey(end);
    start.setDate(start.getDate() - 13);
    form.elements['spread-start'].value = toDateKey(start);
    form.elements['spread-end'].value = end;
  }
  showSpreadDates();
  if (!end) setSpreadError('spread-end', 'Choose the entry\'s date first.');
}

// Fills the field for a new entry (no entry) or the one being edited.
export function fillSpreadField(entry = null) {
  $('#spread-field').hidden = !state.spreadAvailable;
  toggle().checked = Boolean(entry && isSpread(entry));
  form.elements['spread-start'].value = toggle().checked ? entry.spread_start : '';
  form.elements['spread-end'].value = toggle().checked ? entry.spread_end : '';
  clearSpreadErrors();
  showSpreadDates();
}

// Returns { spread_start, spread_end } (both null when off), or null after showing what needs fixing.
export function readSpreadField() {
  if (!toggle().checked) return { spread_start: null, spread_end: null };
  const start = form.elements['spread-start'].value;
  const end = form.elements['spread-end'].value;
  if (!start) setSpreadError('spread-start', 'Choose a start date.');
  if (!end) setSpreadError('spread-end', 'Choose an end date.');
  else if (start && end < start) setSpreadError('spread-end', 'Choose a date on or after the start.');
  else if (start && daysBetween(start, end).length > maxSpreadDays) setSpreadError('spread-end', 'Keep the range to 10 years or less.');
  return start && end && !$(errors['spread-end']).textContent ? { spread_start: start, spread_end: end } : null;
}

export function initSpreadField() {
  toggle().onchange = showSpreadDates;
  $('#spread-two-weeks').onclick = spreadOverTwoWeeks;
  Object.keys(errors).forEach(field => ['input', 'change'].forEach(type => form.elements[field].addEventListener(type, () => { setSpreadError(field); updateSpreadHint(); })));
  form.elements.amount.addEventListener('input', updateSpreadHint);
}
