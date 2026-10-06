const supabaseClient = window.supabase.createClient(
  'https://bkgltvuhciyoyzsfisyr.supabase.co',
  'sb_publishable_yzIXbMF5cNDJO1CH0_xHmg_lmtCfvlN'
);

let entries = [];
let categories = [];
let currentUser = null;
let editingEntry = null;
let passwordRecovery = false;
let selectedPeriod = '30D';
let velocityPeriod = '90D';
let velocityAverageDays = 7;
let ignoredGraphCategories = JSON.parse(localStorage.getItem('ledgerly-ignored-graph-categories') || '[]');
let smoothPaycheques = false;
let trendPieMonth = '';
let trendCashFlowPeriod = '1YR';
const modal = document.querySelector('#modal');
const authModal = document.querySelector('#auth-modal');
const defaultCategories = ['Food', 'Rent & home', 'Car', 'Entertainment', 'Shopping', 'Paycheque', 'Other'];
const periodLabels = { '1D': 'today', '7D': 'last 7 days', '30D': 'last 30 days', YTD: 'year to date', '1YR': 'last year', ALL: 'all time' };
const isIncludedInAllCategoryGraph = entry => !ignoredGraphCategories.includes(categories.find(category => category.name === entry.category)?.id);

function setDarkMode(enabled) {
  document.body.classList.toggle('dark-mode', enabled);
  document.querySelector('#dark-mode-toggle').checked = enabled;
  localStorage.setItem('ledgerly-dark-mode', String(enabled));
}

function setSmoothPaycheques(enabled) {
  smoothPaycheques = enabled;
  document.querySelector('#smooth-paycheques-toggle').checked = enabled;
  localStorage.setItem('ledgerly-smooth-paycheques', String(enabled));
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
  return startDate ? entries.filter(entry => entry.transaction_date >= startDate) : entries;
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
  const allDates = entries.map(entry => entry.transaction_date).sort();
  let startDate = periodStart || allDates[0];
  if (!periodStart && smoothPaycheques) {
    const firstPaycheque = entries.filter(entry => entry.type === 'income' && entry.category.trim().toLowerCase() === 'paycheque').map(entry => entry.transaction_date).sort()[0];
    if (firstPaycheque && firstPaycheque <= startDate) {
      const smoothingStart = new Date(`${firstPaycheque}T12:00:00`);
      smoothingStart.setDate(smoothingStart.getDate() - 13);
      startDate = `${smoothingStart.getFullYear()}-${String(smoothingStart.getMonth() + 1).padStart(2, '0')}-${String(smoothingStart.getDate()).padStart(2, '0')}`;
    }
  }
  const end = new Date();
  end.setHours(12, 0, 0, 0);
  const endDate = `${end.getFullYear()}-${String(end.getMonth() + 1).padStart(2, '0')}-${String(end.getDate()).padStart(2, '0')}`;
  const dateToString = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  const dailyTotals = {};
  entries.filter(isIncludedInAllCategoryGraph).forEach(entry => {
    const amount = entry.type === 'income' ? Number(entry.amount) : -Number(entry.amount);
    const isPaycheque = smoothPaycheques && entry.type === 'income' && entry.category.trim().toLowerCase() === 'paycheque';
    if (!isPaycheque) {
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
  const controls = document.querySelector('.trends-line-card .trend-controls');
  if (!document.querySelector('#trend-cash-flow-period')) {
    const periodControl = document.createElement('nav');
    periodControl.id = 'trend-cash-flow-period';
    periodControl.className = 'period-selector trend-period-selector';
    periodControl.setAttribute('aria-label', 'Trend cash flow reporting period');
    periodControl.innerHTML = [['1D', '1D'], ['7D', '7D'], ['30D', '30D'], ['YTD', 'YTD'], ['1YR', '1YR'], ['ALL', 'All-Time']].map(([value, label]) => `<button type="button" data-period="${value}" aria-pressed="${value === trendCashFlowPeriod}">${label}</button>`).join('');
    periodControl.onclick = event => {
      const button = event.target.closest('button');
      if (!button) return;
      trendCashFlowPeriod = button.dataset.period;
      periodControl.querySelectorAll('button').forEach(option => option.setAttribute('aria-pressed', String(option === button)));
      renderTrendLineChart();
    };
    controls.parentElement.parentElement.prepend(periodControl);
  }
  const selectedCategory = categoryFilter.value;
  const categoriesInChart = [...new Set(entries.map(entry => entry.category))].sort();
  categoryFilter.innerHTML = `<option value="">All categories</option>${categoriesInChart.map(category => `<option value="${escapeHtml(category)}">${escapeHtml(category)}</option>`).join('')}`;
  if (categoriesInChart.includes(selectedCategory)) categoryFilter.value = selectedCategory;
  const category = categoryFilter.value;
  const today = new Date();
  const end = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 12);
  const start = new Date(end);
  const allDates = entries.map(entry => entry.transaction_date).sort();
  if (trendCashFlowPeriod === '1D') start.setDate(start.getDate());
  if (trendCashFlowPeriod === '7D') start.setDate(start.getDate() - 6);
  if (trendCashFlowPeriod === '30D') start.setDate(start.getDate() - 29);
  if (trendCashFlowPeriod === 'YTD') start.setMonth(0, 1);
  if (trendCashFlowPeriod === '1YR') start.setDate(start.getDate() - 364);
  if (trendCashFlowPeriod === 'ALL' && allDates.length) start.setTime(new Date(`${allDates[0]}T12:00:00`).getTime());
  const dateKey = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  const dailyTotals = { income: {}, expense: {} };
  entries.filter(entry => category ? entry.category === category : isIncludedInAllCategoryGraph(entry)).forEach(entry => {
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

function renderSpendingVelocity() {
  const container = document.querySelector('#spending-velocity-chart');
  const heading = document.querySelector('.velocity-card .trend-line-heading');
  if (!document.querySelector('#velocity-average')) {
    const control = document.createElement('label');
    control.className = 'velocity-period-selector';
    control.innerHTML = 'Moving average<select id="velocity-average"><option value="3">3 days</option><option value="7" selected>7 days</option><option value="14">14 days</option><option value="30">30 days</option></select>';
    control.querySelector('select').value = String(velocityAverageDays);
    control.querySelector('select').onchange = event => { velocityAverageDays = Number(event.target.value); renderSpendingVelocity(); };
    heading.append(control);
  }
  document.querySelector('.velocity-card .chart-note').textContent = `Daily expenses with a ${velocityAverageDays}-day moving average.`;
  const end = new Date(); end.setHours(12, 0, 0, 0);
  const allDates = entries.map(entry => entry.transaction_date).sort();
  const start = new Date(end);
  if (velocityPeriod === '30D') start.setDate(start.getDate() - 29);
  if (velocityPeriod === '90D') start.setDate(start.getDate() - 89);
  if (velocityPeriod === '1YR') start.setDate(start.getDate() - 364);
  if (velocityPeriod === 'YTD') start.setMonth(0, 1);
  if (velocityPeriod === 'ALL' && allDates.length) { const first = new Date(`${allDates[0]}T12:00:00`); start.setTime(first.getTime()); }
  const dayCount = Math.max(1, Math.floor((end - start) / 86400000) + 1);
  const days = Array.from({ length: dayCount }, (_, index) => {
    const date = new Date(start); date.setDate(start.getDate() + index);
    const key = date.toISOString().slice(0, 10);
    return { key, label: date.toLocaleDateString('en-CA', { month: 'short', day: 'numeric' }), amount: entries.filter(entry => entry.type === 'expense' && entry.transaction_date === key).reduce((sum, entry) => sum + Number(entry.amount), 0) };
  });
  const values = days.map((day, index) => ({ ...day, average: days.slice(Math.max(0, index - velocityAverageDays + 1), index + 1).reduce((sum, value) => sum + value.amount, 0) / Math.min(index + 1, velocityAverageDays) }));
  const barMaximum = Math.max(...values.map(day => day.amount), 1);
  const averageMaximum = Math.max(...values.map(day => day.average), 1);
  const x = index => (index * 1000) / Math.max(values.length - 1, 1);
  const yBar = value => 100 - (value / barMaximum) * 100;
  const yAverage = value => 100 - (value / averageMaximum) * 100;
  const bars = values.map((day, index) => `<rect class="velocity-bar" x="${x(index) - 2}" y="${yBar(day.amount)}" width="4" height="${100 - yBar(day.amount)}"><title>${day.label}: ${currency(day.amount)}</title></rect>`).join('');
  const points = values.map((day, index) => `${x(index).toFixed(1)},${yAverage(day.average).toFixed(1)}`).join(' ');
  const monthStartIndexes = values.reduce((indexes, day, index) => {
    if (day.key.endsWith('-01')) indexes.push(index);
    return indexes;
  }, []);
  const labelIndexes = [...new Set([0, ...monthStartIndexes, values.length - 1])].sort((left, right) => left - right);
  const labels = labelIndexes.map(index => `<span>${values[index].label}</span>`).join('');
  container.innerHTML = `<svg viewBox="0 0 1000 100" preserveAspectRatio="none" role="img" aria-label="Daily spending with moving average">${bars}<polyline class="velocity-average" points="${points}"/></svg><div class="cash-flow-labels">${labels}</div>`;
}

function showTrends(show) {
  if (show) { const selector = document.querySelector('#mobile-page-selector'); if (selector) selector.value = 'trends'; }
  document.body.classList.toggle('show-trends', show);
  if (show) document.body.classList.remove('show-monthly');
  document.querySelector('#trends-screen').hidden = !show;
  document.querySelector('#spending-velocity-panel').hidden = !show;
  if (show) {
    document.body.classList.remove('show-settings');
    document.querySelector('#settings-screen').hidden = true;
    document.querySelector('#monthly-screen').hidden = true;
    renderSpendingVelocity();
    renderTrendLineChart();
  }
}

function setupMonthlyPage() {
  if (document.querySelector('#monthly-screen')) return;
  const trends = document.querySelector('#trends-screen');
  const page = document.createElement('section');
  page.className = 'trends-screen'; page.id = 'monthly-screen'; page.hidden = true;
  page.innerHTML = '';
  page.append(document.querySelector('.trend-pie-toolbar'), document.querySelector('.trends-breakdown-grid'));
  trends.parentElement.insertBefore(page, trends);
  const button = document.createElement('button');
  button.className = 'settings-button'; button.id = 'open-monthly'; button.type = 'button'; button.hidden = !currentUser; button.textContent = 'Monthly';
  button.onclick = () => showMonthly(true);
  document.querySelector('.account-actions').insertBefore(button, document.querySelector('#open-settings'));
  const selector = document.createElement('select');
  selector.id = 'mobile-page-selector'; selector.className = 'mobile-page-selector'; selector.setAttribute('aria-label', 'Navigate to page'); selector.hidden = !currentUser;
  selector.innerHTML = '<option value="ledger">Ledger</option><option value="trends">Trends</option><option value="monthly">Monthly</option><option value="settings">Settings</option>';
  selector.onchange = event => {
    if (event.target.value === 'ledger') { showTrends(false); showMonthly(false); showSettings(false); }
    if (event.target.value === 'trends') showTrends(true);
    if (event.target.value === 'monthly') showMonthly(true);
    if (event.target.value === 'settings') showSettings(true);
  };
  document.querySelector('.account-actions').prepend(selector);
}

function showMonthly(show) {
  setupMonthlyPage();
  if (show) document.querySelector('#mobile-page-selector').value = 'monthly';
  document.body.classList.toggle('show-monthly', show);
  document.querySelector('#monthly-screen').hidden = !show;
  if (show) {
    showTrends(false); showSettings(false); renderTrendPieBreakdowns();
  }
}

function showSettings(show) {
  if (show) { const selector = document.querySelector('#mobile-page-selector'); if (selector) selector.value = 'settings'; }
  document.body.classList.toggle('show-settings', show);
  if (show) document.body.classList.remove('show-monthly');
  document.querySelector('#settings-screen').hidden = !show;
  if (show) {
    document.body.classList.remove('show-trends');
    document.querySelector('#trends-screen').hidden = true;
    document.querySelector('#monthly-screen').hidden = true;
    document.querySelector('#category-message').textContent = '';
  }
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
  list.innerHTML = categories.map(category => `<div class="category-row"><input data-id="${category.id}" value="${escapeHtml(category.name)}" maxlength="40" aria-label="Category name" /><label class="ignore-graph"><input type="checkbox" class="ignore-graph-category" data-id="${category.id}" ${ignoredGraphCategories.includes(category.id) ? 'checked' : ''} /> Ignore in all-category graphs</label><button type="button" class="save-category" data-id="${category.id}">Save</button><button type="button" class="remove-category" data-id="${category.id}">Remove</button></div>`).join('');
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
  setupMonthlyPage();
  const list = document.querySelector('#transaction-list');
  renderCategoryFilter();
  const selectedCategory = document.querySelector('#transaction-category-filter').value;
  const visibleEntries = selectedCategory ? entries.filter(entry => entry.category === selectedCategory) : entries;
  list.innerHTML = visibleEntries.length ? visibleEntries.map(entry => {
    const description = escapeHtml(entry.description || entry.category);
    const category = escapeHtml(entry.category);
    return `<div class="transaction"><span>${description}</span><span>${category}</span><span>${dateText(entry.transaction_date)}</span><span class="amount ${entry.type}">${entry.type === 'income' ? '+' : '−'}${currency(entry.amount)}</span><button class="edit-entry" data-id="${entry.id}" aria-label="Edit ${description}">Edit</button></div>`;
  }).join('') : `<p class="empty-state">${selectedCategory ? 'No transactions in this category yet.' : 'No entries yet. Add your first transaction to get started.'}</p>`;
  updateSummary();
  renderExpenseBreakdown();
  renderCashFlowChart();
  renderTrendLineChart();
  renderTrendPieBreakdowns();
}

async function loadTransactions() {
  if (!currentUser) { entries = []; render(); return; }
  const { data, error } = await supabaseClient.from('transactions').select('*').order('transaction_date', { ascending: false }).order('created_at', { ascending: false });
  if (error) { console.error(error); return; }
  entries = data || [];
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
  setupMonthlyPage();
  document.querySelector('#open-monthly').hidden = !currentUser;
  document.querySelector('#mobile-page-selector').hidden = !currentUser;
  if (!currentUser) { showTrends(false); showSettings(false); }
  await loadCategories();
  await loadTransactions();
}

document.querySelector('#open-modal').onclick = () => {
  if (!currentUser) { authModal.classList.add('show'); return; }
  editingEntry = null;
  document.querySelector('#entry-form').reset();
  document.querySelector('#entry-form input[name="date"]').value = new Date().toISOString().slice(0, 10);
  document.querySelector('#entry-form h2').textContent = 'Add an entry';
  document.querySelector('#entry-form .save').textContent = 'Save entry';
  document.querySelector('#delete-entry').hidden = true;
  modal.classList.add('show');
};
document.querySelector('#close-modal').onclick = () => modal.classList.remove('show');
document.querySelector('#open-settings').onclick = () => showSettings(true);
document.querySelector('#open-trends').onclick = () => showTrends(true);
document.querySelector('#open-dashboard').onclick = () => { showTrends(false); showMonthly(false); showSettings(false); };
document.querySelector('#dark-mode-toggle').onchange = event => setDarkMode(event.target.checked);
document.querySelector('#smooth-paycheques-toggle').onchange = event => setSmoothPaycheques(event.target.checked);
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
  const { error } = editingEntry
    ? await supabaseClient.from('transactions').update(payload).eq('id', editingEntry.id)
    : await supabaseClient.from('transactions').insert({ ...payload, user_id: currentUser.id });
  if (error) { alert('Your entry could not be saved. Please try again.'); console.error(error); return; }
  event.target.reset(); modal.classList.remove('show'); await loadTransactions();
};

document.querySelector('#transaction-list').onclick = event => {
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
  form.querySelector('h2').textContent = 'Edit entry';
  form.querySelector('.save').textContent = 'Save changes';
  document.querySelector('#delete-entry').hidden = false;
  modal.classList.add('show');
};

document.querySelector('#transaction-category-filter').onchange = render;
document.querySelector('#trend-category-filter').onchange = renderTrendLineChart;
document.querySelector('#trend-pie-month').onchange = event => { trendPieMonth = event.target.value; renderTrendPieBreakdowns(); };
document.querySelector('.period-selector').onclick = event => {
  const button = event.target.closest('button[data-period]');
  if (!button) return;
  selectedPeriod = button.dataset.period;
  document.querySelectorAll('.period-selector button').forEach(option => option.setAttribute('aria-pressed', String(option === button)));
  render();
};
document.querySelector('#velocity-period').onchange = event => {
  velocityPeriod = event.target.value;
  renderSpendingVelocity();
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
  const toggle = event.target.closest('.ignore-graph-category');
  if (toggle) {
    ignoredGraphCategories = toggle.checked ? [...new Set([...ignoredGraphCategories, toggle.dataset.id])] : ignoredGraphCategories.filter(id => id !== toggle.dataset.id);
    localStorage.setItem('ledgerly-ignored-graph-categories', JSON.stringify(ignoredGraphCategories));
    renderCashFlowChart(); renderTrendLineChart();
    return;
  }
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
setSmoothPaycheques(localStorage.getItem('ledgerly-smooth-paycheques') === 'true');
updateSession();
