export const $ = selector => document.querySelector(selector);
export const $$ = selector => document.querySelectorAll(selector);

const pad = number => String(number).padStart(2, '0');
export const toDateKey = date => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
export const toMonthKey = date => toDateKey(date).slice(0, 7);
// Noon avoids daylight-saving edge cases when stepping through days.
export const parseDateKey = key => new Date(`${key}T12:00:00`);
export const todayKey = () => toDateKey(new Date());

export const currency = value => new Intl.NumberFormat('en-CA', { style: 'currency', currency: 'CAD' }).format(Number(value));
// Uses a true minus sign (−) rather than a hyphen for negative amounts.
export const signedCurrency = (value, { plus = false } = {}) => {
  const number = Number(value);
  if (number < 0) return `−${currency(Math.abs(number))}`;
  return `${plus && number > 0 ? '+' : ''}${currency(number)}`;
};
export const entryAmount = entry => `${entry.type === 'income' ? '+' : '−'}${currency(entry.amount)}`;
export const dateText = key => parseDateKey(key).toLocaleDateString('en-CA', { month: 'short', day: 'numeric', year: 'numeric' });
export const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;
export const percent = (part, whole) => Math.round((part / whole) * 100);

export const escapeHtml = value => String(value).replace(/[&<>'"]/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' })[character]);
export const optionHtml = (value, label = value) => `<option value="${escapeHtml(value)}">${escapeHtml(label)}</option>`;

// Rebuilds a <select>, keeping the current choice if it is still available.
export function fillSelect(select, leadingHtml, values) {
  const selected = select.value;
  select.innerHTML = leadingHtml + values.map(value => optionHtml(value)).join('');
  if (values.includes(selected)) select.value = selected;
}

export const uniqueSorted = values => [...new Set(values)].sort((left, right) => left.localeCompare(right));

// localStorage that never throws (private windows and blocked storage just return null).
export const storage = {
  get: key => { try { return localStorage.getItem(key); } catch { return null; } },
  set: (key, value) => { try { localStorage.setItem(key, value); } catch { /* storage unavailable */ } },
  remove: key => { try { localStorage.removeItem(key); } catch { /* storage unavailable */ } }
};
