const supabaseClient = window.supabase.createClient(
  'https://bkgltvuhciyoyzsfisyr.supabase.co',
  'sb_publishable_yzIXbMF5cNDJO1CH0_xHmg_lmtCfvlN'
);

let entries = [];
const initialLedgerEntryCount = 20;
const ledgerPageSize = 100;
let ledgerVisibleCount = initialLedgerEntryCount;
let categories = [];
let trips = [];
let tripsAvailable = true;
let selectedTripId = null;
let currentUser = null;
let editingEntry = null;
let passwordRecovery = false;
let selectedPeriod = '30D';
let smoothAllIncomes = false;
let trendPieMonth = '';
const modal = document.querySelector('#modal');
const authModal = document.querySelector('#auth-modal');
const defaultCategories = ['Food', 'Rent & home', 'Car', 'Entertainment', 'Shopping', 'Paycheque', 'Other'];
const periodLabels = { '1D': 'today', '7D': 'last 7 days', '30D': 'last 30 days', YTD: 'year to date', '1YR': 'last year', ALL: 'all time' };

function setDarkMode(enabled) {
  document.body.classList.toggle('dark-mode', enabled);
  document.querySelector('#dark-mode-toggle').checked = enabled;
  localStorage.setItem('ledgerly-dark-mode', String(enabled));
}

function setSmoothAllIncomes(enabled) {
  smoothAllIncomes = enabled;
  document.querySelector('#smooth-all-incomes-toggle').checked = enabled;
  localStorage.setItem('ledgerly-smooth-all-incomes', String(enabled));
  localStorage.removeItem('ledgerly-smooth-paycheques');
  render();
}
const currency = value => new Intl.NumberFormat('en-CA', { style: 'currency', currency: 'CAD' }).format(Number(value));
const dateText = date => new Date(`${date}T12:00:00`).toLocaleDateString('en-CA', { month: 'short', day: 'numeric', year: 'numeric' });
const escapeHtml = value => String(value).replace(/[&<>'"]/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' })[character]);

function calculateAmount(expression) {
  const input = expression.replace(/\s/g, '');
  let position = 0;
  const readNumber = () => {
    const match = input.slice(position).match(/^(?:\d+(?:\.\d*)?|\.\d+)/);
    if (!match) throw new Error('Enter a valid amount or equation.');
    position += match[0].length;
    return Number(match[0]);
  };
  const primary = () => {
    if (input[position] === '(') { position += 1; const value = addSubtract(); if (input[position++] !== ')') throw new Error('Check the parentheses in your equation.'); return value; }
    return readNumber();
  };
  const multiplyDivide = () => {
    let value = primary();
    while ('*/'.includes(input[position])) {
      const operator = input[position++]; const right = primary();
      if (operator === '/' && right === 0) throw new Error('You cannot divide by zero.');
      value = operator === '*' ? value * right : value / right;
    }
    return value;
  };
  const addSubtract = () => {
    let value = multiplyDivide();
    while ('+-'.includes(input[position])) { const operator = input[position++]; const right = multiplyDivide(); value = operator === '+' ? value + right : value - right; }
    return value;
  };
  const result = addSubtract();
  if (position !== input.length || !Number.isFinite(result) || result <= 0) throw new Error('Your final amount must be greater than zero.');
  return Math.round((result + Number.EPSILON) * 100) / 100;
}

function selectedPeriodStart() {
  if (selectedPeriod === 'ALL') return null;
  const start = new Date();
  start.setHours(12, 0, 0, 0);
  if (selectedPeriod === '1D') start.setDate(start.getDate());
  if (selectedPeriod === '7D') start.setDate(start.getDate() - 6);
  if (selectedPeriod === '30D') start.setDate(start.getDate() - 29);
  if (selectedPeriod === '1YR') start.setDate(start.getDate() - 364);
  if (selectedPeriod === 'YTD') start.setMonth(0, 1);
  return `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}-${String(start.getDate()).padStart(2, '0')}`;
}

function entriesInSelectedPeriod() {
  const startDate = selectedPeriodStart();
  const today = new Date();
  const endDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  return entries.filter(entry => entry.transaction_date <= endDate && (!startDate || entry.transaction_date >= startDate));
}

function updateSummary() {
  document.querySelector('#expense-period-label').textContent = periodLabels[selectedPeriod].toUpperCase();
}

function renderCategoryBreakdown(type, prefix) {
  const totals = entriesInSelectedPeriod().filter(entry => entry.type === type).reduce((byCategory, entry) => {
    const isPaycheque = type === 'income' && entry.category.trim().toLowerCase() === 'paycheque';
    const group = isPaycheque ? (entry.description?.trim() || 'Unlabelled paycheque') : entry.category;
    byCategory[group] = (byCategory[group] || 0) + Number(entry.amount);
    return byCategory;
  }, {});
  const items = Object.entries(totals).sort(([, left], [, right]) => right - left);
  const total = items.reduce((sum, [, amount]) => sum + amount, 0);
  const donut = document.querySelector(`#${prefix}-donut`);
  const legend = document.querySelector(`#${prefix}-legend`);
  document.querySelector(`#${prefix}-donut-total`).textContent = currency(total);
  if (!total) {
    donut.style.background = '#edf0ec';
    legend.innerHTML = `<p class="empty-state">No ${type} in this period.</p>`;
    return;
  }
  const colours = ['#4b9b68', '#aadf8d', '#f2b05d', '#ee8069', '#8fa7d6', '#b58ac7', '#89c8c2'];
  let start = 0;
  const segments = items.map(([, amount], index) => {
    const end = start + (amount / total) * 100;
    const segment = `${colours[index % colours.length]} ${start}% ${end}%`;
    start = end;
    return segment;
  });
  donut.style.background = `conic-gradient(${segments.join(', ')})`;
  legend.innerHTML = items.map(([category, amount], index) => `<p><i style="background:${colours[index % colours.length]}"></i>${escapeHtml(category)} <b>${currency(amount)} (${Math.round((amount / total) * 100)}%)</b></p>`).join('');
}

function renderExpenseBreakdown() {
  renderCategoryBreakdown('expense', 'expense');
  renderCategoryBreakdown('income', 'income');
  document.querySelector('#income-period-label').textContent = periodLabels[selectedPeriod].toUpperCase();
}

function renderCashFlowChart() {
  const periodStart = selectedPeriodStart();
  const end = new Date();
  end.setHours(12, 0, 0, 0);
  const endDate = `${end.getFullYear()}-${String(end.getMonth() + 1).padStart(2, '0')}-${String(end.getDate()).padStart(2, '0')}`;
  const chartEntries = entries.filter(entry => entry.transaction_date <= endDate);
  const allDates = chartEntries.map(entry => entry.transaction_date).sort();
  let startDate = periodStart || allDates[0];
  if (!periodStart && smoothAllIncomes) {
    const firstIncome = chartEntries.filter(entry => entry.type === 'income').map(entry => entry.transaction_date).sort()[0];
    if (firstIncome && (!startDate || firstIncome <= startDate)) {
      const smoothingStart = new Date(`${firstIncome}T12:00:00`);
      smoothingStart.setDate(smoothingStart.getDate() - 13);
      startDate = `${smoothingStart.getFullYear()}-${String(smoothingStart.getMonth() + 1).padStart(2, '0')}-${String(smoothingStart.getDate()).padStart(2, '0')}`;
    }
  }
  const dateToString = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  const dailyTotals = {};
  chartEntries.forEach(entry => {
    const amount = entry.type === 'income' ? Number(entry.amount) : -Number(entry.amount);
    if (!smoothAllIncomes || entry.type !== 'income') {
      if (!startDate || entry.transaction_date >= startDate) dailyTotals[entry.transaction_date] = (dailyTotals[entry.transaction_date] || 0) + amount;
      return;
    }
    const paychequeDate = new Date(`${entry.transaction_date}T12:00:00`);
    for (let offset = 0; offset < 14; offset += 1) {
      const date = new Date(paychequeDate);
      date.setDate(date.getDate() - offset);
      const key = dateToString(date);
      if (!startDate || key >= startDate) dailyTotals[key] = (dailyTotals[key] || 0) + amount / 14;
    }
  });
  const periodEntries = Object.keys(dailyTotals);
  const total = Object.values(dailyTotals).reduce((sum, amount) => sum + amount, 0);
  const line = document.querySelector('#cash-flow-line');
  const area = document.querySelector('#cash-flow-area');
  const zeroLine = document.querySelector('#cash-flow-zero-line');
  const empty = document.querySelector('#cash-flow-empty');
  document.querySelector('#cash-flow-total').textContent = currency(total);
  if (!periodEntries.length) {
    line.setAttribute('points', '20,80 580,80');
    area.setAttribute('d', 'M20,80 L580,80 L580,140 L20,140 Z');
    zeroLine.setAttribute('visibility', 'hidden');
    empty.hidden = false;
    document.querySelector('#cash-flow-start').textContent = '';
    document.querySelector('#cash-flow-end').textContent = '';
    return;
  }
  empty.hidden = true;
  const dates = Object.keys(dailyTotals).sort();
  const day = new Date(`${startDate}T12:00:00`);
  const points = [];
  let cumulative = 0;
  while (day <= end) {
    const date = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;
    cumulative += dailyTotals[date] || 0;
    points.push({ date, value: cumulative });
    day.setDate(day.getDate() + 1);
  }
  const values = points.map(point => point.value);
  const low = Math.min(...values, 0);
  const high = Math.max(...values, 0);
  const spread = high - low || 1;
  const zeroY = 130 - ((0 - low) / spread) * 100;
  const coordinates = points.map((point, index) => {
    const x = 20 + (560 * index) / Math.max(points.length - 1, 1);
    const y = 130 - ((point.value - low) / spread) * 100;
    return { x, y };
  });
  const pointString = coordinates.map(point => `${point.x.toFixed(1)},${point.y.toFixed(1)}`).join(' ');
  line.setAttribute('points', pointString);
  area.setAttribute('d', `M${coordinates[0].x.toFixed(1)},140 L${pointString.replaceAll(' ', ' L')} L${coordinates[coordinates.length - 1].x.toFixed(1)},140 Z`);
  zeroLine.setAttribute('x1', '20');
  zeroLine.setAttribute('x2', '580');
  zeroLine.setAttribute('y1', zeroY.toFixed(1));
  zeroLine.setAttribute('y2', zeroY.toFixed(1));
  zeroLine.setAttribute('visibility', 'visible');
  const formatDate = date => new Date(`${date}T12:00:00`).toLocaleDateString('en-CA', { month: 'short', day: 'numeric', year: selectedPeriod === 'ALL' ? 'numeric' : undefined });
  document.querySelector('#cash-flow-start').textContent = formatDate(startDate);
  document.querySelector('#cash-flow-end').textContent = formatDate(endDate);
}

function renderTrendLineChart() {
  const categoryFilter = document.querySelector('#trend-category-filter');
  const selectedCategory = categoryFilter.value;
  const categoriesInChart = [...new Set(entries.map(entry => entry.category))].sort();
  categoryFilter.innerHTML = `<option value="">All categories</option>${categoriesInChart.map(category => `<option value="${escapeHtml(category)}">${escapeHtml(category)}</option>`).join('')}`;
  if (categoriesInChart.includes(selectedCategory)) categoryFilter.value = selectedCategory;
  const category = categoryFilter.value;
  const today = new Date();
  const start = new Date(today.getFullYear(), today.getMonth() - 11, 1, 12);
  const end = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 12);
  const dateKey = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  const dailyTotals = { income: {}, expense: {} };
  entries.filter(entry => (!category || entry.category === category)).forEach(entry => {
    if (entry.transaction_date >= dateKey(start) && entry.transaction_date <= dateKey(end)) dailyTotals[entry.type][entry.transaction_date] = (dailyTotals[entry.type][entry.transaction_date] || 0) + Number(entry.amount);
  });
  const points = { income: [], expense: [] };
  const cumulative = { income: 0, expense: 0 };
  for (const date = new Date(start); date <= end; date.setDate(date.getDate() + 1)) {
    const key = dateKey(date);
    for (const type of ['income', 'expense']) {
      cumulative[type] += dailyTotals[type][key] || 0;
      points[type].push({ key, value: cumulative[type] });
    }
  }
  const allValues = [...points.income, ...points.expense].map(point => point.value);
  const low = Math.min(...allValues, 0);
  const high = Math.max(...allValues, 0);
  const spread = high - low || 1;
  const coordinates = type => points[type].map((point, index) => ({ x: 20 + (560 * index) / Math.max(points[type].length - 1, 1), y: 130 - ((point.value - low) / spread) * 100 }));
  const setSeries = (type, pathId, areaId) => {
    const series = coordinates(type);
    const pointString = series.map(point => `${point.x.toFixed(1)},${point.y.toFixed(1)}`).join(' ');
    document.querySelector(`#${pathId}`).setAttribute('points', pointString);
    document.querySelector(`#${areaId}`).setAttribute('d', `M${series[0].x.toFixed(1)},140 L${pointString.replaceAll(' ', ' L')} L${series[series.length - 1].x.toFixed(1)},140 Z`);
  };
  setSeries('income', 'trend-income-path', 'trend-income-area');
  setSeries('expense', 'trend-expense-path', 'trend-expense-area');
  const zeroLine = document.querySelector('#trend-line-zero-line');
  const empty = document.querySelector('#trend-line-empty');
  const hasIncome = Object.keys(dailyTotals.income).length > 0;
  const hasExpenses = Object.keys(dailyTotals.expense).length > 0;
  document.querySelector('#trend-income-path').setAttribute('visibility', hasIncome ? 'visible' : 'hidden');
  document.querySelector('#trend-income-area').setAttribute('visibility', hasIncome ? 'visible' : 'hidden');
  document.querySelector('#trend-expense-path').setAttribute('visibility', hasExpenses ? 'visible' : 'hidden');
  document.querySelector('#trend-expense-area').setAttribute('visibility', hasExpenses ? 'visible' : 'hidden');
  const legendItems = document.querySelectorAll('.trends-line-card .bar-chart-legend span');
  if (legendItems[0]) legendItems[0].style.display = hasIncome ? 'flex' : 'none';
  if (legendItems[1]) legendItems[1].style.display = hasExpenses ? 'flex' : 'none';
  zeroLine.setAttribute('visibility', 'hidden');
  empty.hidden = hasIncome || hasExpenses;
  document.querySelector('#trend-line-start').textContent = start.toLocaleDateString('en-CA', { month: 'short', day: 'numeric', year: 'numeric' });
  document.querySelector('#trend-line-end').textContent = end.toLocaleDateString('en-CA', { month: 'short', day: 'numeric', year: 'numeric' });
}

function renderTrendPieBreakdowns() {
  const select = document.querySelector('#trend-pie-month');
  const today = new Date();
  const months = Array.from({ length: 12 }, (_, index) => {
    const date = new Date(today.getFullYear(), today.getMonth() - index, 1, 12);
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    return { key, label: date.toLocaleDateString('en-CA', { month: 'long', year: 'numeric' }) };
  });
  if (!months.some(month => month.key === trendPieMonth)) trendPieMonth = months[0].key;
  select.innerHTML = months.map(month => `<option value="${month.key}">${month.label}</option>`).join('');
  select.value = trendPieMonth;
  ['expense', 'income'].forEach(type => {
    const totals = entries.filter(entry => entry.type === type && entry.transaction_date.startsWith(trendPieMonth)).reduce((byCategory, entry) => {
      const category = type === 'income' && entry.category.trim().toLowerCase() === 'paycheque' ? (entry.description?.trim() || 'Unlabelled paycheque') : entry.category;
      byCategory[category] = (byCategory[category] || 0) + Number(entry.amount);
      return byCategory;
    }, {});
    const items = Object.entries(totals).sort(([, left], [, right]) => right - left);
    const total = items.reduce((sum, [, amount]) => sum + amount, 0);
    const donut = document.querySelector(`#trend-${type}-donut`);
    const legend = document.querySelector(`#trend-${type}-legend`);
    document.querySelector(`#trend-${type}-donut-total`).textContent = currency(total);
    if (!total) {
      donut.style.background = '#edf0ec';
      legend.innerHTML = `<p class="empty-state">No ${type} this month.</p>`;
      return;
    }
    const colours = ['#4b9b68', '#aadf8d', '#f2b05d', '#ee8069', '#8fa7d6', '#b58ac7', '#89c8c2'];
    let start = 0;
    donut.style.background = `conic-gradient(${items.map(([, amount], index) => { const end = start + (amount / total) * 100; const segment = `${colours[index % colours.length]} ${start}% ${end}%`; start = end; return segment; }).join(', ')})`;
    legend.innerHTML = items.map(([category, amount], index) => `<p><i style="background:${colours[index % colours.length]}"></i>${escapeHtml(category)} <b>${currency(amount)} (${Math.round((amount / total) * 100)}%)</b></p>`).join('');
  });
}

function renderTrendCategorySummary() {
  const trendsScreen = document.querySelector('#trends-screen');
  let section = document.querySelector('#trend-category-summary');
  if (!section) {
    section = document.createElement('section');
    section.id = 'trend-category-summary';
    section.className = 'panel trend-category-summary';
    trendsScreen.append(section);
  }

  const today = new Date();
  const monthCount = 12;
  const start = new Date(today.getFullYear(), today.getMonth() - (monthCount - 1), 1, 12);
  const dateKey = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  const startKey = dateKey(start);
  const endKey = dateKey(today);
  const previousMonth = new Date(today.getFullYear(), today.getMonth() - 1, 1, 12);
  const previousMonthKey = `${previousMonth.getFullYear()}-${String(previousMonth.getMonth() + 1).padStart(2, '0')}`;
  const periodEntries = entries.filter(entry => entry.transaction_date >= startKey && entry.transaction_date <= endKey);
  const earliestEntry = periodEntries.map(entry => entry.transaction_date).sort()[0];
  const earliestMonth = earliestEntry ? new Date(`${earliestEntry.slice(0, 7)}-01T12:00:00`) : start;
  const availableMonthCount = earliestEntry
    ? Math.min(monthCount, (today.getFullYear() - earliestMonth.getFullYear()) * 12 + today.getMonth() - earliestMonth.getMonth() + 1)
    : monthCount;
  const categoryNames = [...new Set([...categories.map(category => category.name), ...entries.map(entry => entry.category)])].sort((left, right) => left.localeCompare(right));
  const totals = categoryNames.reduce((result, category) => {
    result[category] = { income: 0, expense: 0, previousIncome: 0, previousExpense: 0 };
    return result;
  }, {});

  periodEntries.forEach(entry => {
    const category = entry.category;
    if (!totals[category]) totals[category] = { income: 0, expense: 0, previousIncome: 0, previousExpense: 0 };
    const amount = Number(entry.amount);
    totals[category][entry.type] += amount;
    if (entry.transaction_date.startsWith(previousMonthKey)) totals[category][`previous${entry.type[0].toUpperCase()}${entry.type.slice(1)}`] += amount;
  });

  const totalValues = Object.values(totals).reduce((result, values) => {
    result.income += values.income;
    result.expense += values.expense;
    result.previousIncome += values.previousIncome;
    result.previousExpense += values.previousExpense;
    return result;
  }, { income: 0, expense: 0, previousIncome: 0, previousExpense: 0 });
  const rowData = [
    ...Object.entries(totals).flatMap(([category, values]) => ['income', 'expense'].filter(type => {
      const previous = values[`previous${type[0].toUpperCase()}${type.slice(1)}`];
      return values[type] > 0 || previous > 0;
    }).map(type => ({ category, type, values }))),
    ...['income', 'expense'].filter(type => totalValues[type] > 0 || totalValues[`previous${type[0].toUpperCase()}${type.slice(1)}`] > 0).map(type => ({ category: 'All categories', type, values: totalValues }))
  ];
  const rows = rowData.map(({ category, type, values }) => {
    const average = values[type] / availableMonthCount;
    const previous = values[`previous${type[0].toUpperCase()}${type.slice(1)}`];
    const difference = average ? ((previous - average) / average) * 100 : null;
    const differenceText = previous === 0 || difference === null ? '-' : `${difference > 0 ? '+' : ''}${difference.toFixed(1)}%`;
    const differenceClass = previous === 0 || difference === null ? 'muted' : difference > 0 ? 'trend-increase' : difference < 0 ? 'trend-decrease' : 'muted';
    return { category, type, html: `<tr class="${category === 'All categories' ? 'trend-summary-total' : ''}"><td class="trend-category ${type}">${escapeHtml(category)}</td><td>${currency(average)}</td><td>${currency(previous)} <span class="trend-previous-diff ${differenceClass}">(${differenceText})</span></td></tr>` };
  }).sort((left, right) => {
    const typeOrder = { income: 0, expense: 1 };
    return typeOrder[left.type] - typeOrder[right.type] || left.category.localeCompare(right.category);
  }).map(row => row.html).join('');

  section.innerHTML = `<div class="panel-heading"><div><p class="eyebrow">CATEGORY SUMMARY</p><h2>Monthly averages</h2></div><p class="trend-summary-note">${availableMonthCount} month${availableMonthCount === 1 ? '' : 's'} available</p></div><div class="trend-summary-table-wrap"><table class="trend-summary-table"><thead><tr><th scope="col">Category</th><th scope="col">Avg.</th><th scope="col">Prev.</th></tr></thead><tbody>${rows || '<tr><td colspan="3" class="empty-state">No transactions in the last 12 months.</td></tr>'}</tbody></table></div>`;
}

function showTrends(show) {
  document.body.classList.toggle('show-trends', show);
  document.querySelector('#trends-screen').hidden = !show;
  if (show) {
    document.body.classList.remove('show-settings');
    document.querySelector('#settings-screen').hidden = true;
    showTrips(false);
    renderTrendLineChart();
    renderTrendPieBreakdowns();
    renderTrendCategorySummary();
  }
}

function showSettings(show) {
  document.body.classList.toggle('show-settings', show);
  document.querySelector('#settings-screen').hidden = !show;
  if (show) {
    document.body.classList.remove('show-trends');
    document.querySelector('#trends-screen').hidden = true;
    showTrips(false);
    document.querySelector('#category-message').textContent = '';
  }
}

function showTrips(show) {
  document.body.classList.toggle('show-trips', show);
  document.querySelector('#trips-screen').hidden = !show;
  if (show) {
    document.body.classList.remove('show-trends', 'show-settings');
    document.querySelector('#trends-screen').hidden = true;
    document.querySelector('#settings-screen').hidden = true;
    document.querySelector('#trip-message').textContent = '';
    renderTrips();
  }
}

const tripName = id => trips.find(trip => trip.id === id)?.name;
const tripExpenses = id => entries.filter(entry => entry.type === 'expense' && entry.trip_id === id);
const tripTotal = id => tripExpenses(id).reduce((sum, entry) => sum + Number(entry.amount), 0);

function tripDates(trip) {
  if (trip.start_date && trip.end_date) return trip.start_date === trip.end_date ? dateText(trip.start_date) : `${dateText(trip.start_date)} – ${dateText(trip.end_date)}`;
  if (trip.start_date) return `From ${dateText(trip.start_date)}`;
  if (trip.end_date) return `Until ${dateText(trip.end_date)}`;
  return 'No dates set';
}

function renderTripOptions(selectedTrip = '') {
  const select = document.querySelector('#entry-form select[name="trip"]');
  select.innerHTML = `<option value="">No trip</option>${trips.map(trip => `<option value="${trip.id}">${escapeHtml(trip.name)}</option>`).join('')}`;
  select.value = trips.some(trip => trip.id === selectedTrip) ? selectedTrip : '';
  updateTripFieldVisibility();
}

function updateTripFieldVisibility() {
  const form = document.querySelector('#entry-form');
  document.querySelector('#trip-field').hidden = !tripsAvailable || !trips.length || form.elements.type.value !== 'expense';
}

function renderTrips() {
  document.querySelector('#trips-unavailable').hidden = tripsAvailable;
  document.querySelector('#trip-form').hidden = !tripsAvailable;
  const list = document.querySelector('#trip-list');
  const detail = document.querySelector('#trip-detail');
  if (!trips.some(trip => trip.id === selectedTripId)) selectedTripId = trips[0]?.id || null;
  list.innerHTML = trips.length ? trips.map(trip => {
    const count = tripExpenses(trip.id).length;
    return `<button type="button" class="trip-row" data-id="${trip.id}" aria-pressed="${trip.id === selectedTripId}"><span><strong>${escapeHtml(trip.name)}</strong><small>${tripDates(trip)} · ${count} expense${count === 1 ? '' : 's'}</small></span><b>${currency(tripTotal(trip.id))}</b></button>`;
  }).join('') : `<p class="empty-state">${tripsAvailable ? 'No trips yet. Add one below.' : 'Trips are not set up yet.'}</p>`;

  const trip = trips.find(item => item.id === selectedTripId);
  if (!trip) { detail.innerHTML = '<p class="empty-state">Select a trip to see its expenses.</p>'; return; }
  const expenses = tripExpenses(trip.id);
  const total = tripTotal(trip.id);
  const byCategory = Object.entries(expenses.reduce((totals, entry) => { totals[entry.category] = (totals[entry.category] || 0) + Number(entry.amount); return totals; }, {})).sort(([, left], [, right]) => right - left);
  detail.innerHTML = `<div class="panel-heading"><div><p class="eyebrow">${escapeHtml(tripDates(trip).toUpperCase())}</p><h2>${escapeHtml(trip.name)}</h2></div><div class="trip-actions"><button type="button" class="text-button" id="add-trip-expense">＋ Add expense</button><button type="button" class="text-button" id="edit-trip">Edit</button><button type="button" class="text-button remove-trip" id="delete-trip">Delete</button></div></div>
    <div class="trip-total"><span>Total cost</span><strong>${currency(total)}</strong><small>${expenses.length} expense${expenses.length === 1 ? '' : 's'}</small></div>
    ${byCategory.length ? `<div class="trip-categories">${byCategory.map(([category, amount]) => `<p>${escapeHtml(category)} <b>${currency(amount)} (${Math.round((amount / total) * 100)}%)</b></p>`).join('')}</div>` : ''}
    <div class="trip-expenses">${expenses.length ? expenses.map(entry => `<div class="transaction"><span>${escapeHtml(entry.description || entry.category)}</span><span>${escapeHtml(entry.category)}</span><span>${dateText(entry.transaction_date)}</span><span class="amount expense">−${currency(entry.amount)}</span><button class="edit-entry" data-id="${entry.id}" aria-label="Edit ${escapeHtml(entry.description || entry.category)}">Edit</button></div>`).join('') : '<p class="empty-state">No expenses on this trip yet. Add a new one here, or edit an existing expense and choose this trip.</p>'}</div>`;
}

async function loadTrips() {
  if (!currentUser) { trips = []; renderTripOptions(); return; }
  const { data, error } = await supabaseClient.from('trips').select('*').order('start_date', { ascending: false, nullsFirst: true }).order('created_at', { ascending: false });
  if (error) { console.error(error); tripsAvailable = false; trips = []; renderTripOptions(); return; }
  tripsAvailable = true;
  trips = data || [];
  renderTripOptions(document.querySelector('#entry-form select[name="trip"]').value);
}

function resetAuthForm() {
  passwordRecovery = false;
  const form = document.querySelector('#auth-form');
  form.reset();
  form.querySelector('#auth-title').textContent = 'Sign in';
  form.querySelector('#email-field').hidden = false;
  form.elements.email.required = true;
  form.querySelector('.auth-secondary').hidden = false;
  form.querySelector('.auth-link').hidden = false;
  form.querySelector('.save').textContent = 'Sign in';
  document.querySelector('#auth-message').textContent = '';
}

function renderCategoryOptions(selectedCategory) {
  const select = document.querySelector('#entry-form select[name="category"]');
  const selected = selectedCategory || select.value;
  const hasSelection = selected && categories.some(category => category.name === selected);
  select.innerHTML = `<option value="" disabled selected>Choose category</option>${categories.map(category => `<option value="${escapeHtml(category.name)}">${escapeHtml(category.name)}</option>`).join('')}`;
  if (hasSelection) select.value = selected;
}

function renderCategoryFilter() {
  const select = document.querySelector('#transaction-category-filter');
  const selected = select.value;
  const names = [...new Set([...categories.map(category => category.name), ...entries.map(entry => entry.category)])].sort();
  select.innerHTML = `<option value="">All categories</option>${names.map(name => `<option value="${escapeHtml(name)}">${escapeHtml(name)}</option>`).join('')}`;
  if (names.includes(selected)) select.value = selected;
}

function renderCategories() {
  const list = document.querySelector('#category-list');
  list.innerHTML = categories.map(category => `<div class="category-row"><input data-id="${category.id}" value="${escapeHtml(category.name)}" maxlength="40" aria-label="Category name" /><button type="button" class="save-category" data-id="${category.id}">Save</button><button type="button" class="remove-category" data-id="${category.id}">Remove</button></div>`).join('');
  renderCategoryOptions();
  renderCategoryFilter();
}

async function loadCategories() {
  if (!currentUser) { categories = []; renderCategories(); return; }
  let { data, error } = await supabaseClient.from('categories').select('*').order('name');
  if (error) { console.error(error); return; }
  if (!data.length) {
    const seeded = await supabaseClient.from('categories').insert(defaultCategories.map(name => ({ user_id: currentUser.id, name })));
    if (seeded.error) { console.error(seeded.error); return; }
    ({ data, error } = await supabaseClient.from('categories').select('*').order('name'));
    if (error) { console.error(error); return; }
  }
  categories = data || [];
  renderCategories();
}

function render() {
  const list = document.querySelector('#transaction-list');
  const loadMoreButton = document.querySelector('#load-more-transactions');
  loadMoreButton.classList.add('text-button');
  renderCategoryFilter();
  const selectedCategory = document.querySelector('#transaction-category-filter').value;
  const filteredEntries = selectedCategory ? entries.filter(entry => entry.category === selectedCategory) : entries;
  const visibleEntries = filteredEntries.slice(0, ledgerVisibleCount);
  list.innerHTML = visibleEntries.length ? visibleEntries.map(entry => {
    const description = escapeHtml(entry.description || entry.category);
    const category = escapeHtml(entry.category);
    const trip = entry.trip_id && tripName(entry.trip_id);
    return `<div class="transaction"><span>${description}${trip ? `<small class="trip-tag">✈ ${escapeHtml(trip)}</small>` : ''}</span><span>${category}</span><span>${dateText(entry.transaction_date)}</span><span class="amount ${entry.type}">${entry.type === 'income' ? '+' : '−'}${currency(entry.amount)}</span><button class="edit-entry" data-id="${entry.id}" aria-label="Edit ${description}">Edit</button></div>`;
  }).join('') : `<p class="empty-state">${selectedCategory ? 'No transactions in this category yet.' : 'No entries yet. Add your first transaction to get started.'}</p>`;
  loadMoreButton.hidden = visibleEntries.length >= filteredEntries.length;
  updateSummary();
  renderExpenseBreakdown();
  renderCashFlowChart();
  renderTrendLineChart();
  renderTrendPieBreakdowns();
  if (!document.querySelector('#trips-screen').hidden) renderTrips();
}

async function loadTransactions() {
  if (!currentUser) { entries = []; render(); return; }
  const { data, error } = await supabaseClient.from('transactions').select('*').order('transaction_date', { ascending: false }).order('created_at', { ascending: false });
  if (error) { console.error(error); return; }
  entries = data || [];
  ledgerVisibleCount = initialLedgerEntryCount;
  render();
}

async function updateSession() {
  const { data: { session } } = await supabaseClient.auth.getSession();
  currentUser = session?.user || null;
  const accountButton = document.querySelector('#open-auth');
  accountButton.textContent = currentUser ? currentUser.email.slice(0, 2).toUpperCase() : 'Sign in';
  accountButton.classList.toggle('signed-in', Boolean(currentUser));
  document.querySelector('#open-dashboard').hidden = !currentUser;
  document.querySelector('#open-settings').hidden = !currentUser;
  document.querySelector('#open-trends').hidden = !currentUser;
  document.querySelector('#open-trips').hidden = !currentUser;
  if (!currentUser) { showTrends(false); showSettings(false); showTrips(false); }
  await loadCategories();
  await loadTrips();
  await loadTransactions();
}

function openNewEntry(tripId = '') {
  if (!currentUser) { authModal.classList.add('show'); return; }
  editingEntry = null;
  document.querySelector('#entry-form').reset();
  renderTripOptions(tripId);
  document.querySelector('#entry-form input[name="date"]').value = new Date().toISOString().slice(0, 10);
  document.querySelector('#entry-form h2').textContent = 'Add an entry';
  document.querySelector('#entry-form .save').textContent = 'Save entry';
  document.querySelector('#delete-entry').hidden = true;
  modal.classList.add('show');
}
document.querySelector('#open-modal').onclick = () => openNewEntry();
document.querySelectorAll('#entry-form input[name="type"]').forEach(input => input.onchange = updateTripFieldVisibility);
document.querySelector('#close-modal').onclick = () => modal.classList.remove('show');
document.querySelector('#open-settings').onclick = () => showSettings(true);
document.querySelector('#open-trends').onclick = () => showTrends(true);
document.querySelector('#open-trips').onclick = () => showTrips(true);
document.querySelector('#open-dashboard').onclick = () => { showTrends(false); showSettings(false); showTrips(false); };
document.querySelector('#dark-mode-toggle').onchange = event => setDarkMode(event.target.checked);
document.querySelector('#smooth-all-incomes-toggle').onchange = event => setSmoothAllIncomes(event.target.checked);
document.querySelector('#open-auth').onclick = () => {
  if (currentUser) { supabaseClient.auth.signOut(); return; }
  resetAuthForm();
  authModal.classList.add('show');
};
document.querySelector('#close-auth').onclick = () => { resetAuthForm(); authModal.classList.remove('show'); };
[modal, authModal].forEach(layer => layer.onclick = event => {
  if (event.target !== layer) return;
  if (layer === authModal) resetAuthForm();
  layer.classList.remove('show');
});

document.querySelector('#entry-form').onsubmit = async event => {
  event.preventDefault();
  const form = new FormData(event.target);
  let amount;
  try { amount = calculateAmount(form.get('amount')); } catch (error) { alert(error.message); return; }
  const payload = { type: form.get('type'), amount, category: form.get('category'), transaction_date: form.get('date'), description: form.get('description') || null };
  if (tripsAvailable) payload.trip_id = payload.type === 'expense' ? (form.get('trip') || null) : null;
  const { error } = editingEntry
    ? await supabaseClient.from('transactions').update(payload).eq('id', editingEntry.id)
    : await supabaseClient.from('transactions').insert({ ...payload, user_id: currentUser.id });
  if (error) { alert('Your entry could not be saved. Please try again.'); console.error(error); return; }
  event.target.reset(); modal.classList.remove('show'); await loadTransactions();
};

function openEditEntry(event) {
  const button = event.target.closest('.edit-entry');
  if (!button) return;
  editingEntry = entries.find(entry => entry.id === button.dataset.id);
  if (!editingEntry) return;
  const form = document.querySelector('#entry-form');
  form.elements.type.value = editingEntry.type;
  form.elements.amount.value = editingEntry.amount;
  form.elements.category.value = editingEntry.category;
  form.elements.date.value = editingEntry.transaction_date;
  form.elements.description.value = editingEntry.description || '';
  renderTripOptions(editingEntry.trip_id || '');
  form.querySelector('h2').textContent = 'Edit entry';
  form.querySelector('.save').textContent = 'Save changes';
  document.querySelector('#delete-entry').hidden = false;
  modal.classList.add('show');
}
document.querySelector('#transaction-list').onclick = openEditEntry;

document.querySelector('#trip-list').onclick = event => {
  const row = event.target.closest('.trip-row');
  if (!row) return;
  selectedTripId = row.dataset.id;
  renderTrips();
};

document.querySelector('#trip-detail').onclick = async event => {
  if (event.target.closest('.edit-entry')) { openEditEntry(event); return; }
  const trip = trips.find(item => item.id === selectedTripId);
  if (!trip) return;
  if (event.target.closest('#add-trip-expense')) { openNewEntry(trip.id); return; }
  if (event.target.closest('#edit-trip')) {
    const form = document.querySelector('#trip-form');
    form.dataset.editing = trip.id;
    form.elements['trip-name'].value = trip.name;
    form.elements['trip-start'].value = trip.start_date || '';
    form.elements['trip-end'].value = trip.end_date || '';
    form.querySelector('.save').textContent = 'Save trip';
    form.elements['trip-name'].focus();
    return;
  }
  if (event.target.closest('#delete-trip')) {
    if (!confirm(`Delete "${trip.name}"? Its expenses stay in your ledger, they just won't belong to a trip any more.`)) return;
    const { error } = await supabaseClient.from('trips').delete().eq('id', trip.id);
    if (error) { alert('This trip could not be deleted. Please try again.'); console.error(error); return; }
    selectedTripId = null;
    resetTripForm();
    await loadTrips();
    await loadTransactions();
  }
};

function resetTripForm() {
  const form = document.querySelector('#trip-form');
  form.reset();
  delete form.dataset.editing;
  form.querySelector('.save').textContent = 'Add trip';
}

document.querySelector('#trip-form').onsubmit = async event => {
  event.preventDefault();
  const form = event.target;
  const message = document.querySelector('#trip-message');
  const name = form.elements['trip-name'].value.trim();
  const start_date = form.elements['trip-start'].value || null;
  const end_date = form.elements['trip-end'].value || null;
  if (!name) { message.textContent = 'A trip name is required.'; return; }
  if (start_date && end_date && end_date < start_date) { message.textContent = 'The end date must be on or after the start date.'; return; }
  const payload = { name, start_date, end_date };
  const editingId = form.dataset.editing;
  const { data, error } = editingId
    ? await supabaseClient.from('trips').update(payload).eq('id', editingId).select().single()
    : await supabaseClient.from('trips').insert({ ...payload, user_id: currentUser.id }).select().single();
  if (error) { message.textContent = error.message; return; }
  message.textContent = '';
  selectedTripId = data.id;
  resetTripForm();
  await loadTrips();
  render();
  renderTrips();
};

document.querySelector('#transaction-category-filter').onchange = () => {
  ledgerVisibleCount = initialLedgerEntryCount;
  render();
};
document.querySelector('#load-more-transactions').onclick = () => {
  ledgerVisibleCount += ledgerPageSize;
  render();
};
document.querySelector('#trend-category-filter').onchange = renderTrendLineChart;
document.querySelector('#trend-pie-month').onchange = event => { trendPieMonth = event.target.value; renderTrendPieBreakdowns(); };
document.querySelector('.period-selector').onclick = event => {
  const button = event.target.closest('button[data-period]');
  if (!button) return;
  selectedPeriod = button.dataset.period;
  document.querySelectorAll('.period-selector button').forEach(option => option.setAttribute('aria-pressed', String(option === button)));
  render();
};

document.querySelector('#delete-entry').onclick = async () => {
  if (!editingEntry || !confirm('Delete this entry permanently?')) return;
  const { error } = await supabaseClient.from('transactions').delete().eq('id', editingEntry.id);
  if (error) { alert('Your entry could not be deleted. Please try again.'); console.error(error); return; }
  editingEntry = null;
  modal.classList.remove('show');
  await loadTransactions();
};

document.querySelector('#auth-form').onsubmit = async event => {
  event.preventDefault();
  const form = new FormData(event.target);
  const message = document.querySelector('#auth-message');
  const action = event.submitter?.value || 'sign-in';
  const email = form.get('email');
  const password = form.get('password');
  if (passwordRecovery) {
    if (!password) { message.textContent = 'Enter a new password to continue.'; return; }
    message.textContent = 'Updating your password…';
    const { error } = await supabaseClient.auth.updateUser({ password });
    if (error) { message.textContent = error.message; return; }
    resetAuthForm();
    authModal.classList.remove('show');
    await updateSession();
    return;
  }
  if (action === 'reset-password') {
    message.textContent = 'Sending password-reset email…';
    const { error } = await supabaseClient.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin });
    message.textContent = error ? error.message : 'If an account exists for that email, a reset link is on its way.';
    return;
  }
  if (!password) { message.textContent = 'Enter your password to continue.'; return; }
  message.textContent = action === 'sign-up' ? 'Creating your account…' : 'Signing you in…';
  const { data, error } = action === 'sign-up'
    ? await supabaseClient.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin } })
    : await supabaseClient.auth.signInWithPassword({ email, password });
  if (error) { message.textContent = error.message; return; }
  if (action === 'sign-up' && !data.session) { message.textContent = 'Check your email to confirm your account, then sign in.'; return; }
  event.target.reset(); authModal.classList.remove('show'); await updateSession();
};

document.querySelector('#category-form').onsubmit = async event => {
  event.preventDefault();
  const input = event.target.elements['category-name'];
  const name = input.value.trim();
  const message = document.querySelector('#category-message');
  const { error } = await supabaseClient.from('categories').insert({ user_id: currentUser.id, name });
  if (error) { message.textContent = error.code === '23505' ? 'That category already exists.' : error.message; return; }
  input.value = ''; message.textContent = ''; await loadCategories();
};

document.querySelector('#category-list').onclick = async event => {
  const button = event.target.closest('button');
  if (!button) return;
  const id = button.dataset.id;
  const message = document.querySelector('#category-message');
  if (button.classList.contains('remove-category')) {
    if (categories.length === 1) { message.textContent = 'Keep at least one category.'; return; }
    const { error } = await supabaseClient.from('categories').delete().eq('id', id);
    if (error) { message.textContent = error.message; return; }
  }
  if (button.classList.contains('save-category')) {
    const input = document.querySelector(`#category-list input[data-id="${id}"]`);
    const name = input.value.trim();
    if (!name) { message.textContent = 'A category name is required.'; return; }
    const { error } = await supabaseClient.from('categories').update({ name }).eq('id', id);
    if (error) { message.textContent = error.code === '23505' ? 'That category already exists.' : error.message; return; }
  }
  message.textContent = ''; await loadCategories();
};

supabaseClient.auth.onAuthStateChange(event => {
  if (event === 'PASSWORD_RECOVERY') {
    passwordRecovery = true;
    document.querySelector('#auth-title').textContent = 'Choose a new password';
    document.querySelector('#email-field').hidden = true;
    document.querySelector('#auth-form').elements.email.required = false;
    document.querySelector('.auth-secondary').hidden = true;
    document.querySelector('.auth-link').hidden = true;
    document.querySelector('#auth-form .save').textContent = 'Update password';
    document.querySelector('#auth-message').textContent = 'Choose a strong new password for your account.';
    authModal.classList.add('show');
  }
  updateSession();
});
setDarkMode(localStorage.getItem('ledgerly-dark-mode') === 'true');
setSmoothAllIncomes(localStorage.getItem('ledgerly-smooth-all-incomes') === 'true' || localStorage.getItem('ledgerly-smooth-paycheques') === 'true');
updateSession();
