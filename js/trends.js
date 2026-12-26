// Trends screen: average saved per month, income vs spending by month, what's changing by category
// and one category over time (category-flow.js).
import { $, $$, currency, escapeHtml, signedCurrency, storage } from './utils.js';
import { state } from './state.js';
import { averageNeedsWants, categoryChanges, monthlyTotals, rangeLabels, savingsSummary, trendEntries, trendMonths } from './trends-data.js';
import { hasMarkedCategories, needsWantsHtml } from './needs-wants.js';
import { bindMonthChart, monthName, renderMonthChart, sparkline } from './month-chart.js';
import { initCategoryFlow, renderCategoryFlow } from './category-flow.js';
import { openModal, setupModal } from './modal.js';
import { isScreenVisible } from './navigation.js';
import { onRender } from './render.js';

const excludeTripsKey = 'ledgerly-trends-exclude-trips';
const categoryModal = $('#category-trend-modal');
// What the month chart and category sheet currently show, read by their readouts.
let shownMonths = [];
let shownCategory = null; // { type, category }
let categoryMonths = [];

const savedText = net => (net >= 0 ? `Saved <strong>${currency(net)}</strong>` : `Over by <strong>${currency(-net)}</strong>`);
const monthTitle = (month, current) => `${monthName(month.key)}${month.key === current ? ' (so far)' : ''}`;

function renderHero(summary) {
  $('#trends-range-label').textContent = rangeLabels[state.trendsRange].toUpperCase();
  $('#trends-averages').hidden = !summary;
  if (!summary) {
    $('#trends-average').textContent = '—';
    $('#trends-rate').textContent = 'Averages start once you have a full month of entries.';
    return;
  }
  $('#trends-average').textContent = signedCurrency(summary.averageSaved, { plus: true });
  $('#trends-average-income').textContent = currency(summary.averageIncome);
  $('#trends-average-spending').textContent = currency(summary.averageSpending);
  const rate = summary.savingsRate;
  const rateText = rate === null ? 'No income recorded in these months.'
    : rate >= 0 ? `You keep ${Math.round(rate)}% of what you earn.`
    : `You spent ${Math.round(-rate)}% more than you earned.`;
  $('#trends-rate').textContent = `${rateText} Based on ${summary.months} complete month${summary.months === 1 ? '' : 's'}.`;
}

// With nothing selected, the readout shows the last complete month (or this month if there's none).
function showMonthReadout(index) {
  const current = shownMonths.at(-1)?.key;
  const month = shownMonths[index ?? Math.max(0, shownMonths.length - 2)];
  if (!month) { $('#month-readout').textContent = ''; return; }
  $('#month-readout').innerHTML = `<span>${monthTitle(month, current)}</span> · In <strong>${currency(month.income)}</strong> · Out <strong>${currency(month.expense)}</strong> · ${savedText(month.net)}`;
}

// More income is good news; more spending isn't.
function changeBadge(row) {
  const risingClass = row.type === 'income' ? 'better' : 'worse';
  const fallingClass = row.type === 'income' ? 'worse' : 'better';
  if (row.usual === null) return '<small class="change same">First month</small>';
  if (row.usual === 0) return `<small class="change ${risingClass}">New</small>`;
  const rounded = Math.round(row.change);
  if (rounded === 0) return '<small class="change same">About usual</small>';
  return `<small class="change ${rounded > 0 ? risingClass : fallingClass}">${rounded > 0 ? '+' : '−'}${Math.abs(rounded)}%</small>`;
}

const changeRow = row => `<button type="button" class="change-row" data-type="${row.type}" data-category="${escapeHtml(row.category)}">
    <span class="change-name">${escapeHtml(row.category)}<small>${row.usual === null ? 'Not enough history yet' : `Usually ${currency(row.usual)}`}</small></span>
    ${sparkline(row.series)}
    <span class="change-figures"><b>${currency(row.last)}</b>${changeBadge(row)}</span>
  </button>`;

function renderChanges(entries, completeKeys) {
  const list = $('#category-changes');
  $('#category-changes-label').textContent = completeKeys.length ? `${monthName(completeKeys.at(-1)).toUpperCase()} VS USUAL` : 'LAST MONTH VS USUAL';
  const groups = [['Income', 'income'], ['Spending', 'expense']]
    .map(([title, type]) => ({ title, rows: categoryChanges(entries, completeKeys, type) }))
    .filter(group => group.rows.length);
  list.innerHTML = groups.map(({ title, rows }) => `<h3 class="change-heading">${title}</h3><div>${rows.map(changeRow).join('')}</div>`).join('')
    || `<p class="empty-state">${completeKeys.length ? 'No income or spending in these months yet.' : 'Category changes appear after your first complete month.'}</p>`;
}

function renderNeedsWants(entries, completeKeys) {
  const panel = $('#trends-needs-wants');
  panel.hidden = !hasMarkedCategories();
  if (panel.hidden) return;
  $('#needs-wants-label').textContent = `AVERAGE MONTH · ${rangeLabels[state.trendsRange].toUpperCase()}`;
  const averages = averageNeedsWants(entries, completeKeys);
  const html = averages && needsWantsHtml(averages, { suffix: ' / month' });
  $('#needs-wants-split').innerHTML = html || `<p class="empty-state">${averages ? 'No spending in need or want categories in these months yet.' : 'Averages start once you have a full month of entries.'}</p>`;
}

function renderTrends() {
  const entries = trendEntries();
  const months = trendMonths(state.trendsRange, entries);
  const totals = monthlyTotals(entries, months.all);
  shownMonths = totals;
  $('#exclude-trips-field').hidden = !state.tripsAvailable || !state.trips.length;
  renderHero(savingsSummary(totals.slice(0, -1)));
  renderMonthChart($('#month-chart'), totals, { series: ['income', 'expense'], showNet: true, partialKey: months.current });
  showMonthReadout(null);
  renderNeedsWants(entries, months.complete);
  renderChanges(entries, months.complete);
  renderCategoryFlow();
  if (shownCategory && categoryModal.classList.contains('show')) renderCategorySheet();
}

// ---- Category sheet ------------------------------------------------------

function showCategoryReadout(index) {
  const current = categoryMonths.at(-1)?.key;
  const month = categoryMonths[index ?? Math.max(0, categoryMonths.length - 2)];
  $('#category-month-readout').innerHTML = month ? `<span>${monthTitle(month, current)}</span> · ${shownCategory.type === 'income' ? 'Received' : 'Spent'} <strong>${currency(month[shownCategory.type])}</strong>` : '';
}

function renderCategorySheet() {
  const { type, category } = shownCategory;
  const typeName = type === 'income' ? 'Income' : 'Spending';
  const entries = trendEntries();
  const months = trendMonths(state.trendsRange, entries);
  categoryMonths = monthlyTotals(entries, months.all, shownCategory);
  const complete = categoryMonths.slice(0, -1);
  const average = complete.length ? complete.reduce((sum, month) => sum + month[type], 0) / complete.length : null;
  const highest = complete.reduce((top, month) => (month[type] > (top?.[type] ?? -1) ? month : top), null);
  $('#category-trend-label').textContent = `${typeName.toUpperCase()} BY MONTH`;
  $('#category-trend-title').textContent = category;
  $('#category-month-chart').setAttribute('aria-label', `${typeName} in this category by month. Use the left and right arrow keys to read each month.`);
  $('#category-trend-stats').innerHTML = [
    ['Average', average === null ? '—' : `${currency(average)} / month`],
    ['Last month', complete.length ? currency(complete.at(-1)[type]) : '—'],
    ['Highest', highest?.[type] ? `${currency(highest[type])} in ${monthName(highest.key).split(' ')[0]}` : '—']
  ].map(([label, value]) => `<div><span>${label}</span><strong>${value}</strong></div>`).join('');
  renderMonthChart($('#category-month-chart'), categoryMonths, { series: [type], partialKey: months.current });
  showCategoryReadout(null);
}

function openCategorySheet(type, category) {
  shownCategory = { type, category };
  delete $('#category-month-chart').dataset.index;
  renderCategorySheet();
  openModal(categoryModal, $('#close-category-trend'));
}

// ---- Wiring --------------------------------------------------------------

function setExcludeTrips(enabled) {
  state.trendsExcludeTrips = enabled;
  $('#exclude-trips').checked = enabled;
  storage.set(excludeTripsKey, String(enabled));
}

export function initTrends() {
  setExcludeTrips(storage.get(excludeTripsKey) === 'true');
  $('#exclude-trips').onchange = event => { setExcludeTrips(event.target.checked); renderTrends(); };
  $('#trends-range').onclick = event => {
    const button = event.target.closest('button[data-range]');
    if (!button) return;
    state.trendsRange = button.dataset.range;
    $$('#trends-range button').forEach(option => option.setAttribute('aria-pressed', String(option === button)));
    delete $('#month-chart').dataset.index;
    renderTrends();
  };
  initCategoryFlow();
  bindMonthChart($('#month-chart'), showMonthReadout);
  bindMonthChart($('#category-month-chart'), showCategoryReadout);
  setupModal(categoryModal, $('#close-category-trend'), () => { shownCategory = null; });
  $('#category-changes').onclick = event => {
    const row = event.target.closest('.change-row');
    if (row) openCategorySheet(row.dataset.type, row.dataset.category);
  };
  onRender(() => { if (isScreenVisible('trends')) renderTrends(); });
}
