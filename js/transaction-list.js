// The Ledger's transaction list: category and date filters, day groups and "Show more".
import { $, currency, dateText, fillSelect, parseDateKey, toDateKey, todayKey, uniqueSorted } from './utils.js';
import { state, ledgerInitialCount, ledgerPageSize } from './state.js';
import { clickedEntryId, transactionRow } from './transaction-row.js';
import { openEditEntry } from './entry-form.js';
import { tripName } from './trips.js';

// ---- Date filter -----------------------------------------------------------

const monthStart = (year, month) => toDateKey(new Date(year, month - 1, 1, 12));
// Day 0 of the next month is the last day of this one.
const monthEnd = (year, month) => toDateKey(new Date(year, month, 0, 12));

// The first and last date keys (inclusive) a preset covers. null means no limit on that side.
export function presetDateRange(preset, today = todayKey()) {
  const [year, month] = today.split('-').map(Number);
  switch (preset) {
    case 'this-month': return { start: monthStart(year, month), end: monthEnd(year, month) };
    case 'last-month': return { start: monthStart(year, month - 1), end: monthEnd(year, month - 1) };
    case 'this-year': return { start: `${year}-01-01`, end: `${year}-12-31` };
    case 'last-year': return { start: `${year - 1}-01-01`, end: `${year - 1}-12-31` };
    default: return { start: null, end: null };
  }
}

function selectedDateRange() {
  const preset = $('#transaction-date-filter').value;
  if (preset !== 'custom') return presetDateRange(preset);
  return { start: $('#transaction-date-from').value || null, end: $('#transaction-date-to').value || null };
}

const inDateRange = (entry, { start, end }) => (!start || entry.transaction_date >= start) && (!end || entry.transaction_date <= end);

function showDateRangeError(range) {
  const toInput = $('#transaction-date-to');
  const invalid = Boolean(range.start && range.end && range.start > range.end);
  toInput.min = range.start || '';
  toInput.setAttribute('aria-invalid', String(invalid));
  $('#transaction-date-error').textContent = invalid ? 'Pick an end date on or after the start date.' : '';
}

function onDatePresetChange() {
  const custom = $('#transaction-date-filter').value === 'custom';
  $('#transaction-date-range').hidden = !custom;
  // Start a new custom range at this month so far, rather than two blank fields.
  if (custom && !$('#transaction-date-from').value && !$('#transaction-date-to').value) {
    $('#transaction-date-from').value = presetDateRange('this-month').start;
    $('#transaction-date-to').value = todayKey();
  }
  resetAndRender();
}

// ---- List ------------------------------------------------------------------

function groupLabel(key, today, yesterday) {
  if (key > today) return 'Upcoming';
  if (key === today) return 'Today';
  if (key === yesterday) return 'Yesterday';
  const sameYear = key.slice(0, 4) === today.slice(0, 4);
  return parseDateKey(key).toLocaleDateString('en-CA', { weekday: 'short', month: 'short', day: 'numeric', year: sameYear ? undefined : 'numeric' });
}

function groupByDay(entries) {
  const today = todayKey();
  const yesterdayDate = parseDateKey(today);
  yesterdayDate.setDate(yesterdayDate.getDate() - 1);
  const yesterday = toDateKey(yesterdayDate);
  const groups = [];
  entries.forEach(entry => {
    const label = groupLabel(entry.transaction_date, today, yesterday);
    if (groups.at(-1)?.label !== label) groups.push({ label, upcoming: label === 'Upcoming', entries: [] });
    groups.at(-1).entries.push(entry);
  });
  // Show the soonest upcoming entry first.
  groups.filter(group => group.upcoming).forEach(group => group.entries.reverse());
  return groups;
}

function rowOptions(entry, upcoming) {
  return {
    meta: [entry.category, upcoming && dateText(entry.transaction_date)].filter(Boolean).join(' · '),
    trip: (entry.trip_id && tripName(entry.trip_id)) || '',
    upcoming
  };
}

function emptyText(byCategory, byDate) {
  if (byCategory && byDate) return 'No transactions in this category for these dates.';
  if (byCategory) return 'No transactions in this category yet.';
  if (byDate) return 'No transactions in this date range.';
  return 'No entries yet. Add your first transaction to get started.';
}

// "12 entries · In $2,650.00 · Out $1,203.40". Upcoming entries are listed but, as in
// their group heading, not counted in the totals yet.
function summaryText(entries) {
  const today = todayKey();
  const total = type => entries.filter(entry => entry.type === type && entry.transaction_date <= today).reduce((sum, entry) => sum + Number(entry.amount), 0);
  const income = total('income');
  const spending = total('expense');
  return [`${entries.length} ${entries.length === 1 ? 'entry' : 'entries'}`, income && `In ${currency(income)}`, spending && `Out ${currency(spending)}`].filter(Boolean).join(' · ');
}

export function renderTransactionList() {
  const categoryFilter = $('#transaction-category-filter');
  fillSelect(categoryFilter, '<option value="">All categories</option>', uniqueSorted([...state.categories.map(category => category.name), ...state.entries.map(entry => entry.category)]));
  const selectedCategory = categoryFilter.value;
  const range = selectedDateRange();
  const byDate = Boolean(range.start || range.end);
  showDateRangeError(range);
  const filteredEntries = state.entries.filter(entry => (!selectedCategory || entry.category === selectedCategory) && inDateRange(entry, range));
  const visibleEntries = filteredEntries.slice(0, state.ledgerVisibleCount);
  $('#transaction-list').innerHTML = visibleEntries.length
    ? groupByDay(visibleEntries).map(group => `<section class="entry-group${group.upcoming ? ' is-upcoming' : ''}"><h3 class="entry-group-title">${group.label}${group.upcoming ? '<span> · not counted in totals yet</span>' : ''}</h3>${group.entries.map(entry => transactionRow(entry, rowOptions(entry, group.upcoming))).join('')}</section>`).join('')
    : `<p class="empty-state">${emptyText(Boolean(selectedCategory), byDate)}</p>`;
  const summary = $('#transaction-summary');
  summary.textContent = (selectedCategory || byDate) && filteredEntries.length ? summaryText(filteredEntries) : '';
  summary.hidden = !summary.textContent;
  const remaining = filteredEntries.length - visibleEntries.length;
  const loadMore = $('#load-more-transactions');
  loadMore.hidden = remaining <= 0;
  loadMore.textContent = `Show ${Math.min(remaining, ledgerPageSize)} more`;
}

function resetAndRender() {
  state.ledgerVisibleCount = ledgerInitialCount;
  renderTransactionList();
}

export function initTransactionList() {
  $('#transaction-list').onclick = event => { const id = clickedEntryId(event); if (id) openEditEntry(id); };
  $('#transaction-category-filter').onchange = resetAndRender;
  $('#transaction-date-filter').onchange = onDatePresetChange;
  $('#transaction-date-from').onchange = resetAndRender;
  $('#transaction-date-to').onchange = resetAndRender;
  $('#load-more-transactions').onclick = () => {
    state.ledgerVisibleCount += ledgerPageSize;
    renderTransactionList();
  };
}
