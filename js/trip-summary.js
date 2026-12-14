// Trips screen hero: total spent on trips over 6M, 12M, YTD or all time.
import { $, $$, currency, plural, toDateKey } from './utils.js';
import { state } from './state.js';
import { rangeLabels } from './trends-data.js';

const rangeMonthCounts = { '6M': 6, '12M': 12 };

// First date counted for a range, matching Trends: 6M and 12M are that many complete
// months plus this month so far. null means no start (all time).
export function tripRangeStart(range, today = new Date()) {
  if (range === 'ALL') return null;
  if (range === 'YTD') return `${today.getFullYear()}-01-01`;
  return toDateKey(new Date(today.getFullYear(), today.getMonth() - rangeMonthCounts[range], 1, 12));
}

// Trip expenses by the day they were paid, like the trip totals, up to today.
export function tripCostSummary(entries, range, today = new Date()) {
  const start = tripRangeStart(range, today);
  const end = toDateKey(today);
  const expenses = entries.filter(entry => entry.type === 'expense' && (!start || entry.transaction_date >= start) && entry.transaction_date <= end);
  const tripExpenses = expenses.filter(entry => entry.trip_id);
  const sum = list => list.reduce((total, entry) => total + Number(entry.amount), 0);
  return {
    total: sum(tripExpenses),
    allSpending: sum(expenses),
    tripCount: new Set(tripExpenses.map(entry => entry.trip_id)).size
  };
}

function noteText({ total, allSpending, tripCount }) {
  if (!tripCount) return state.tripsRange === 'ALL' ? 'No trip expenses yet.' : 'No trip expenses in this time.';
  const share = Math.round((total / allSpending) * 100);
  return `Across ${plural(tripCount, 'trip')}. That's ${share < 1 ? 'less than 1' : share}% of everything you spent.`;
}

export function renderTripSummary() {
  const hero = $('#trips-hero');
  hero.hidden = !state.tripsAvailable || !state.trips.length;
  if (hero.hidden) return;
  const summary = tripCostSummary(state.entries, state.tripsRange);
  $('#trips-range-label').textContent = rangeLabels[state.tripsRange].toUpperCase();
  $('#trips-range-total').textContent = currency(summary.total);
  $('#trips-range-note').textContent = noteText(summary);
}

export function initTripSummary() {
  $('#trips-range').onclick = event => {
    const button = event.target.closest('button[data-range]');
    if (!button) return;
    state.tripsRange = button.dataset.range;
    $$('#trips-range button').forEach(option => option.setAttribute('aria-pressed', String(option === button)));
    renderTripSummary();
  };
}
