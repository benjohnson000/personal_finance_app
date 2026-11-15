// Trends screen: 12-month income/expense chart, monthly donuts and per-category averages.
import { $, $$, currency, dateText, escapeHtml, fillSelect, parseDateKey, plural, toDateKey, toMonthKey, todayKey, uniqueSorted } from './utils.js';
import { state } from './state.js';
import { breakdownTotals, chartScale, cumulativeSeries, renderDonut, seriesGeometry } from './charts.js';
import { isScreenVisible } from './navigation.js';
import { onRender } from './render.js';

const monthCount = 12;
const types = ['income', 'expense'];

function renderTrendLineChart() {
  const filter = $('#trend-category-filter');
  fillSelect(filter, '<option value="">All categories</option>', uniqueSorted(state.entries.map(entry => entry.category)));
  const category = filter.value;
  const today = new Date();
  const start = new Date(today.getFullYear(), today.getMonth() - (monthCount - 1), 1, 12);
  const end = parseDateKey(todayKey());
  const startKey = toDateKey(start);
  const endKey = toDateKey(end);
  const dailyTotals = { income: {}, expense: {} };
  state.entries
    .filter(entry => (!category || entry.category === category) && entry.transaction_date >= startKey && entry.transaction_date <= endKey)
    .forEach(entry => {
      const byDay = dailyTotals[entry.type];
      byDay[entry.transaction_date] = (byDay[entry.transaction_date] || 0) + Number(entry.amount);
    });
  const series = Object.fromEntries(types.map(type => [type, cumulativeSeries(dailyTotals[type], start, end, toDateKey)]));
  const scale = chartScale([...series.income, ...series.expense]);
  const legendItems = $$('.trends-line-card .bar-chart-legend span');
  let hasAny = false;
  types.forEach((type, index) => {
    const geometry = seriesGeometry(series[type], scale);
    const hasData = Object.keys(dailyTotals[type]).length > 0;
    const visibility = hasData ? 'visible' : 'hidden';
    hasAny ||= hasData;
    $(`#trend-${type}-path`).setAttribute('points', geometry.points);
    $(`#trend-${type}-area`).setAttribute('d', geometry.area);
    $(`#trend-${type}-path`).setAttribute('visibility', visibility);
    $(`#trend-${type}-area`).setAttribute('visibility', visibility);
    if (legendItems[index]) legendItems[index].style.display = hasData ? 'flex' : 'none';
  });
  $('#trend-line-zero-line').setAttribute('visibility', 'hidden');
  $('#trend-line-empty').hidden = hasAny;
  $('#trend-line-start').textContent = dateText(startKey);
  $('#trend-line-end').textContent = dateText(endKey);
}

function renderTrendPieBreakdowns() {
  const select = $('#trend-pie-month');
  const today = new Date();
  const months = Array.from({ length: monthCount }, (_, index) => {
    const date = new Date(today.getFullYear(), today.getMonth() - index, 1, 12);
    return { key: toMonthKey(date), label: date.toLocaleDateString('en-CA', { month: 'long', year: 'numeric' }) };
  });
  if (!months.some(month => month.key === state.trendPieMonth)) state.trendPieMonth = months[0].key;
  select.innerHTML = months.map(month => `<option value="${month.key}">${month.label}</option>`).join('');
  select.value = state.trendPieMonth;
  const endKey = todayKey();
  const monthEntries = state.entries.filter(entry => entry.transaction_date.startsWith(state.trendPieMonth) && entry.transaction_date <= endKey);
  renderDonut('trend-expense', breakdownTotals(monthEntries, 'expense'), 'No expenses this month.');
  renderDonut('trend-income', breakdownTotals(monthEntries, 'income'), 'No income this month.');
}

// Totals per category and type over the last 12 complete months, plus last month alone.
function completedMonthTotals() {
  const today = new Date();
  const start = new Date(today.getFullYear(), today.getMonth() - monthCount, 1, 12);
  const previousMonthEnd = new Date(today.getFullYear(), today.getMonth(), 0, 12);
  const startKey = toDateKey(start);
  const endKey = toDateKey(previousMonthEnd);
  const previousMonthKey = toMonthKey(previousMonthEnd);
  const periodEntries = state.entries.filter(entry => entry.transaction_date >= startKey && entry.transaction_date <= endKey);

  const earliestEntry = periodEntries.map(entry => entry.transaction_date).sort()[0];
  const earliestMonth = earliestEntry && parseDateKey(`${earliestEntry.slice(0, 7)}-01`);
  const monthsAvailable = earliestMonth
    ? Math.min(monthCount, (previousMonthEnd.getFullYear() - earliestMonth.getFullYear()) * 12 + previousMonthEnd.getMonth() - earliestMonth.getMonth() + 1)
    : 0;

  const emptyTotals = () => ({ income: { total: 0, previous: 0 }, expense: { total: 0, previous: 0 } });
  const byCategory = {};
  const overall = emptyTotals();
  periodEntries.forEach(entry => {
    const amount = Number(entry.amount);
    const isPrevious = entry.transaction_date.startsWith(previousMonthKey);
    byCategory[entry.category] ||= emptyTotals();
    for (const bucket of [byCategory[entry.category][entry.type], overall[entry.type]]) {
      bucket.total += amount;
      if (isPrevious) bucket.previous += amount;
    }
  });
  return { byCategory, overall, monthsAvailable };
}

function summaryRow(category, type, { total, previous }, monthsAvailable) {
  const average = total / monthsAvailable;
  const difference = ((previous - average) / average) * 100;
  const hasDifference = previous > 0;
  const differenceText = hasDifference ? `${difference > 0 ? '+' : ''}${difference.toFixed(1)}%` : '-';
  const differenceClass = !hasDifference || difference === 0 ? 'muted' : difference > 0 ? 'trend-increase' : 'trend-decrease';
  const rowClass = category === 'All categories' ? 'trend-summary-total' : '';
  return `<tr class="${rowClass}"><td class="trend-category ${type}">${escapeHtml(category)}</td><td>${currency(average)}</td><td>${currency(previous)} <span class="trend-previous-diff ${differenceClass}">(${differenceText})</span></td></tr>`;
}

function renderTrendCategorySummary() {
  let section = $('#trend-category-summary');
  if (!section) {
    section = document.createElement('section');
    section.id = 'trend-category-summary';
    section.className = 'panel trend-category-summary';
    $('#trends-screen').append(section);
  }
  const { byCategory, overall, monthsAvailable } = completedMonthTotals();
  const categoryNames = Object.keys(byCategory).sort((left, right) => left.localeCompare(right));
  // Income rows first, then expenses; each group ends with its "All categories" total.
  const rows = types.flatMap(type => [
    ...categoryNames.map(category => [category, byCategory[category][type]]),
    ['All categories', overall[type]]
  ].filter(([, values]) => values.total > 0).map(([category, values]) => summaryRow(category, type, values, monthsAvailable))).join('');

  section.innerHTML = `<div class="panel-heading"><div><p class="eyebrow">CATEGORY SUMMARY</p><h2>Monthly averages</h2></div><p class="trend-summary-note">${plural(monthsAvailable, 'complete month')}</p></div><div class="trend-summary-table-wrap"><table class="trend-summary-table"><thead><tr><th scope="col">Category</th><th scope="col">Avg.</th><th scope="col">Prev.</th></tr></thead><tbody>${rows || '<tr><td colspan="3" class="empty-state">No transactions in the last 12 complete months.</td></tr>'}</tbody></table></div>`;
}

export function initTrends() {
  $('#trend-category-filter').onchange = renderTrendLineChart;
  $('#trend-pie-month').onchange = event => { state.trendPieMonth = event.target.value; renderTrendPieBreakdowns(); };
  onRender(() => {
    if (!isScreenVisible('trends')) return;
    renderTrendLineChart();
    renderTrendPieBreakdowns();
    renderTrendCategorySummary();
  });
}
