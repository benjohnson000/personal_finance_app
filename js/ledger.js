// The Ledger screen: net change hero, period breakdowns and the transaction list (transaction-list.js).
import { $, $$, dateText, parseDateKey, signedCurrency, toDateKey, todayKey } from './utils.js';
import { state, periodLabels } from './state.js';
import { attachChartReadout, breakdownTotals, chartScale, cumulativeSeries, renderBreakdown, seriesGeometry } from './charts.js';
import { countedEntries } from './spread.js';
import { hasMarkedCategories, needsWantsHtml, needsWantsTotals } from './needs-wants.js';
import { tripBands, tripBandsHtml, tripNamesOn } from './trip-bands.js';
import { openNewEntry } from './entry-form.js';
import { initTransactionList, renderTransactionList } from './transaction-list.js';
import { isScreenVisible } from './navigation.js';
import { onRender } from './render.js';

const incomeSmoothingDays = 14;
const periodOffsets = { '1D': 0, '7D': 6, '30D': 29, '1YR': 364 };
// Points currently drawn on the net change chart, read by the hover readout.
let cashFlowData = null;
let chartReadout = null;

function selectedPeriodStart() {
  if (state.selectedPeriod === 'ALL') return null;
  const start = new Date();
  start.setHours(12, 0, 0, 0);
  if (state.selectedPeriod === 'YTD') start.setMonth(0, 1);
  else start.setDate(start.getDate() - periodOffsets[state.selectedPeriod]);
  return toDateKey(start);
}

function entriesInSelectedPeriod() {
  const startDate = selectedPeriodStart();
  return countedEntries().filter(entry => !startDate || entry.transaction_date >= startDate);
}

// ---- Breakdowns ----------------------------------------------------------

function renderBreakdowns() {
  const periodEntries = entriesInSelectedPeriod();
  const label = periodLabels[state.selectedPeriod].toUpperCase();
  renderBreakdown('expense', breakdownTotals(periodEntries, 'expense'), 'No expenses in this period.', state.chartStyle);
  renderBreakdown('income', breakdownTotals(periodEntries, 'income'), 'No income in this period.', state.chartStyle);
  const split = $('#ledger-needs-wants');
  split.innerHTML = hasMarkedCategories() ? needsWantsHtml(needsWantsTotals(periodEntries)) : '';
  split.hidden = !split.innerHTML;
  $('#expense-period-label').textContent = label;
  $('#income-period-label').textContent = label;
  $('#cash-flow-period').textContent = label;
}

// ---- Net change chart ----------------------------------------------------

// Net change per day. With smoothing on, each income is spread over its date and the 13 days before
// (except incomes that already have their own spread range).
function dailyNetTotals(chartEntries, startDate) {
  const totals = {};
  const add = (key, amount) => { if (!startDate || key >= startDate) totals[key] = (totals[key] || 0) + amount; };
  chartEntries.forEach(entry => {
    const amount = entry.type === 'income' ? Number(entry.amount) : -Number(entry.amount);
    if (!state.smoothAllIncomes || entry.type !== 'income' || entry.isSpreadShare) { add(entry.transaction_date, amount); return; }
    const day = parseDateKey(entry.transaction_date);
    for (let offset = 0; offset < incomeSmoothingDays; offset += 1) {
      add(toDateKey(day), amount / incomeSmoothingDays);
      day.setDate(day.getDate() - 1);
    }
  });
  return totals;
}

function cashFlowStartDate(chartEntries) {
  const periodStart = selectedPeriodStart();
  if (periodStart) return periodStart;
  const firstEntry = chartEntries.map(entry => entry.transaction_date).sort()[0];
  if (!state.smoothAllIncomes) return firstEntry;
  // All-time with smoothing: start early enough to show the first income's spread.
  const firstIncome = chartEntries.filter(entry => entry.type === 'income').map(entry => entry.transaction_date).sort()[0];
  if (!firstIncome || firstIncome > firstEntry) return firstEntry;
  const start = parseDateKey(firstIncome);
  start.setDate(start.getDate() - (incomeSmoothingDays - 1));
  return toDateKey(start);
}

function renderCashFlowChart() {
  const end = parseDateKey(todayKey());
  const endDate = toDateKey(end);
  const chartEntries = countedEntries();
  const startDate = cashFlowStartDate(chartEntries);
  const dailyTotals = dailyNetTotals(chartEntries, startDate);
  const line = $('#cash-flow-line');
  const area = $('#cash-flow-area');
  const zeroLine = $('#cash-flow-zero-line');
  const bands = $('#cash-flow-trips');
  const hasData = Object.keys(dailyTotals).length > 0;
  const visibility = hasData ? 'visible' : 'hidden';
  $('#cash-flow-total').textContent = signedCurrency(Object.values(dailyTotals).reduce((sum, amount) => sum + amount, 0), { plus: true });
  $('#cash-flow-empty').hidden = hasData;
  [line, area, zeroLine].forEach(element => element.setAttribute('visibility', visibility));
  chartReadout?.hide();
  if (!hasData) {
    cashFlowData = null;
    bands.innerHTML = '';
    $('#cash-flow-start').textContent = '';
    $('#cash-flow-end').textContent = '';
    return;
  }
  const values = cumulativeSeries(dailyTotals, parseDateKey(startDate), end, toDateKey);
  const scale = chartScale(values);
  const geometry = seriesGeometry(values, scale);
  line.setAttribute('points', geometry.points);
  area.setAttribute('d', geometry.area);
  const zeroY = scale.y(0).toFixed(1);
  Object.entries({ x1: '20', x2: '580', y1: zeroY, y2: zeroY }).forEach(([name, value]) => zeroLine.setAttribute(name, value));
  bands.innerHTML = state.showTripBands ? tripBandsHtml(tripBands(state.trips, startDate, geometry.coordinates)) : '';
  const firstDay = parseDateKey(startDate);
  const dayKeyAt = index => { const day = new Date(firstDay); day.setDate(day.getDate() + index); return toDateKey(day); };
  cashFlowData = {
    coordinates: geometry.coordinates,
    label: index => dateText(dayKeyAt(index)),
    value: index => signedCurrency(values[index], { plus: true }),
    note: index => (state.showTripBands ? tripNamesOn(state.trips, dayKeyAt(index)) : '')
  };
  const formatDate = key => parseDateKey(key).toLocaleDateString('en-CA', { month: 'short', day: 'numeric', year: state.selectedPeriod === 'ALL' ? 'numeric' : undefined });
  $('#cash-flow-start').textContent = formatDate(startDate);
  $('#cash-flow-end').textContent = formatDate(endDate);
}

function renderLedger() {
  if (!isScreenVisible('ledger')) return;
  renderTransactionList();
  renderBreakdowns();
  renderCashFlowChart();
}

export function initLedger() {
  chartReadout = attachChartReadout($('#cash-flow-chart'), () => cashFlowData);
  $('#open-modal').onclick = () => openNewEntry();
  initTransactionList();
  $('#ledger-period').onclick = event => {
    const button = event.target.closest('button[data-period]');
    if (!button) return;
    state.selectedPeriod = button.dataset.period;
    $$('#ledger-period button').forEach(option => option.setAttribute('aria-pressed', String(option === button)));
    renderBreakdowns();
    renderCashFlowChart();
  };
  onRender(renderLedger);
}
