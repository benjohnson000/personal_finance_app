// Trends: running income, spending and net for one chosen category, day by day.
import { $, currency, dateText, fillSelect, parseDateKey, signedCurrency, storage, todayKey, uniqueSorted } from './utils.js';
import { state } from './state.js';
import { attachChartReadout, chartScale, seriesGeometry } from './charts.js';
import { busiestCategory, categoryFlow, rangeLabels, trendEntries, trendMonths } from './trends-data.js';

const categoryKey = 'ledgerly-trends-flow-category';
const lineTypes = ['income', 'expense', 'net'];
const chart = () => $('#category-flow-chart');
// What the chart currently shows, read by the hover readout.
let flowData = null;
let chartReadout = null;

const netText = value => `Net <strong>${signedCurrency(value, { plus: true })}</strong>`;

function readoutHtml(label, values) {
  const parts = [`<span>${label}</span>`];
  if (flowData.shown.includes('income')) parts.push(`In <strong>${currency(values.income)}</strong>`);
  if (flowData.shown.includes('expense')) parts.push(`Out <strong>${currency(values.expense)}</strong>`);
  parts.push(netText(values.net));
  return parts.join(' · ');
}

// With nothing hovered, the readout shows the totals for the whole range.
function showReadout(index) {
  const readout = $('#category-flow-readout');
  if (!flowData) { readout.textContent = ''; return; }
  const { flow } = flowData;
  readout.innerHTML = index === null
    ? readoutHtml(`Since ${dateText(flow.days[0])}`, flow.totals)
    : readoutHtml(`By ${dateText(flow.days[index])}`, { income: flow.income[index], expense: flow.expense[index], net: flow.net[index] });
}

function chooseCategory(entries, startKey) {
  const select = $('#category-flow-select');
  const categories = uniqueSorted(entries.map(entry => entry.category));
  $('#category-flow-field').hidden = !categories.length;
  fillSelect(select, '', categories);
  if (!categories.includes(state.trendsFlowCategory)) state.trendsFlowCategory = busiestCategory(entries, startKey) ?? categories[0] ?? null;
  select.value = state.trendsFlowCategory ?? '';
  return state.trendsFlowCategory;
}

function showEmpty(text) {
  flowData = null;
  const empty = $('#category-flow-empty');
  empty.textContent = text;
  empty.hidden = false;
  chart().querySelector('svg').setAttribute('visibility', 'hidden');
  $('#category-flow-start').textContent = '';
  $('#category-flow-end').textContent = '';
  $('.flow-legend').hidden = true;
}

export function renderCategoryFlow() {
  const entries = trendEntries();
  const startKey = `${trendMonths(state.trendsRange, entries).all[0]}-01`;
  const endKey = todayKey();
  $('#category-flow-label').textContent = `RUNNING TOTAL · ${rangeLabels[state.trendsRange].toUpperCase()}`;
  const category = chooseCategory(entries, startKey);
  const flow = category && categoryFlow(entries, category, startKey, endKey);
  if (!category) showEmpty('Add some entries to see a category over time.');
  else if (!flow.totals.income && !flow.totals.expense) showEmpty('No entries in this category for this period.');
  else drawFlow(flow, startKey, endKey);
  chartReadout?.hide();
}

function drawFlow(flow, startKey, endKey) {
  const shown = ['income', 'expense'].filter(type => flow.totals[type] > 0).concat('net');
  const scale = chartScale(shown.flatMap(type => flow[type]));
  const geometry = Object.fromEntries(shown.map(type => [type, seriesGeometry(flow[type], scale)]));
  const svg = chart().querySelector('svg');
  svg.setAttribute('visibility', 'visible');
  lineTypes.forEach(type => {
    const isShown = shown.includes(type);
    const line = svg.querySelector(`polyline.${type}`);
    line.setAttribute('points', isShown ? geometry[type].points : '');
    line.toggleAttribute('hidden', !isShown);
    chart().querySelector(`.chart-dot.${type}`).hidden = !isShown;
    $(`.flow-legend [data-type="${type}"]`).hidden = !isShown;
  });
  const zeroY = scale.y(0).toFixed(1);
  Object.entries({ x1: '20', x2: '580', y1: zeroY, y2: zeroY }).forEach(([name, value]) => svg.querySelector('.flow-zero').setAttribute(name, value));
  $('#category-flow-empty').hidden = true;
  $('.flow-legend').hidden = false;
  flowData = {
    flow,
    shown,
    coordinates: geometry.net.coordinates,
    dotYs: index => lineTypes.map(type => geometry[type]?.coordinates[index].y),
    label: index => dateText(flow.days[index]),
    value: index => signedCurrency(flow.net[index], { plus: true })
  };
  const spansYears = startKey.slice(0, 4) !== endKey.slice(0, 4);
  const formatDate = key => parseDateKey(key).toLocaleDateString('en-CA', { month: 'short', day: 'numeric', year: spansYears ? 'numeric' : undefined });
  $('#category-flow-start').textContent = formatDate(startKey);
  $('#category-flow-end').textContent = formatDate(endKey);
}

export function initCategoryFlow() {
  state.trendsFlowCategory = storage.get(categoryKey);
  chartReadout = attachChartReadout(chart(), () => flowData, { onChange: showReadout });
  $('#category-flow-select').onchange = event => {
    state.trendsFlowCategory = event.target.value;
    storage.set(categoryKey, event.target.value);
    renderCategoryFlow();
  };
}
