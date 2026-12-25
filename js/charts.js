// Shared chart pieces: category donuts, SVG line/area series and the hover readout.
import { $, currency, escapeHtml, percent } from './utils.js';

const breakdownColours = ['#4b9b68', '#aadf8d', '#f2b05d', '#ee8069', '#8fa7d6', '#b58ac7', '#89c8c2'];
export const chartColour = index => breakdownColours[index % breakdownColours.length];

// Totals by category. Income in the "Paycheque" category is grouped by its description (e.g. employer).
export function breakdownTotals(entries, type) {
  return entries.filter(entry => entry.type === type).reduce((byCategory, entry) => {
    const isPaycheque = type === 'income' && entry.category.trim().toLowerCase() === 'paycheque';
    const group = isPaycheque ? (entry.description?.trim() || 'Unlabelled paycheque') : entry.category;
    byCategory[group] = (byCategory[group] || 0) + Number(entry.amount);
    return byCategory;
  }, {});
}

export const sortedTotals = totals => Object.entries(totals).sort(([, left], [, right]) => right - left);

// Expects #<prefix>-donut, #<prefix>-legend and #<prefix>-donut-total in the page.
export function renderDonut(prefix, totals, emptyText) {
  const items = sortedTotals(totals);
  const total = items.reduce((sum, [, amount]) => sum + amount, 0);
  const donut = $(`#${prefix}-donut`);
  const legend = $(`#${prefix}-legend`);
  $(`#${prefix}-donut-total`).textContent = currency(total);
  if (!total) {
    // Clear the inline style so the stylesheet's light or dark empty colour applies.
    donut.style.background = '';
    legend.innerHTML = `<p class="empty-state">${emptyText}</p>`;
    return;
  }
  let start = 0;
  const segments = items.map(([, amount], index) => {
    const end = start + (amount / total) * 100;
    const segment = `${chartColour(index)} ${start}% ${end}%`;
    start = end;
    return segment;
  });
  donut.style.background = `conic-gradient(${segments.join(', ')})`;
  legend.innerHTML = items.map(([category, amount], index) => `<p><i style="background:${chartColour(index)}"></i><span class="legend-name">${escapeHtml(category)}</span><b>${currency(amount)} <small>${percent(amount, total)}%</small></b></p>`).join('');
}

// Filled bars for a category breakdown, one row per category, in the chart palette.
export function categoryBarsHtml(totals) {
  const items = sortedTotals(totals);
  const total = items.reduce((sum, [, amount]) => sum + amount, 0);
  return items.map(([category, amount], index) => `<div class="bar-row">
    <div class="bar-row-head"><span>${escapeHtml(category)}</span><b>${currency(amount)} <small>${percent(amount, total)}%</small></b></div>
    <div class="bar-track"><i style="width:${(amount / total) * 100}%;background:${chartColour(index)}"></i></div>
  </div>`).join('');
}

// Shows either the donut or the bars for a breakdown. Expects #<prefix>-bars next to the donut.
export function renderBreakdown(prefix, totals, emptyText, style) {
  const bars = $(`#${prefix}-bars`);
  const showBars = style === 'bars';
  $(`#${prefix}-donut`).hidden = showBars;
  $(`#${prefix}-legend`).hidden = showBars;
  bars.hidden = !showBars;
  if (!showBars) { renderDonut(prefix, totals, emptyText); return; }
  const hasData = Object.values(totals).some(amount => amount > 0);
  bars.innerHTML = hasData ? categoryBarsHtml(totals) : `<p class="empty-state">${emptyText}</p>`;
}

// Charts draw into a 600×160 viewBox: x from 20 to 580, values between y=130 (low) and y=30 (high).
const viewBox = { width: 600, height: 160, left: 20, plotWidth: 560 };

export function chartScale(values) {
  const low = Math.min(...values, 0);
  const high = Math.max(...values, 0);
  const spread = high - low || 1;
  return { y: value => 130 - ((value - low) / spread) * 100 };
}

export function seriesGeometry(series, scale) {
  const coordinates = series.map((value, index) => ({
    x: viewBox.left + (viewBox.plotWidth * index) / Math.max(series.length - 1, 1),
    y: scale.y(value)
  }));
  const points = coordinates.map(point => `${point.x.toFixed(1)},${point.y.toFixed(1)}`).join(' ');
  const area = `M${coordinates[0].x.toFixed(1)},140 L${points.replaceAll(' ', ' L')} L${coordinates[coordinates.length - 1].x.toFixed(1)},140 Z`;
  return { points, area, coordinates };
}

// Running totals for each day from startDate to endDate (inclusive). dailyTotals is keyed by toKey(day).
export function cumulativeSeries(dailyTotals, startDate, endDate, toKey) {
  const values = [];
  let running = 0;
  for (const day = new Date(startDate); day <= endDate; day.setDate(day.getDate() + 1)) {
    running += dailyTotals[toKey(day)] || 0;
    values.push(running);
  }
  return values;
}

// Hover, touch and arrow-key readout for a chart. getData() returns
// { coordinates, label(index), value(index) } or null when there's nothing to read.
// An optional note(index) fills .chart-tooltip-note, which is hidden while it's empty.
// For several lines, add dotYs(index): one y per .chart-dot, in order. A chart without a
// .chart-tooltip can show the values elsewhere through onChange(index), which gets null on hide.
export function attachChartReadout(chart, getData, { onChange } = {}) {
  const svg = chart.querySelector('svg');
  const readout = chart.querySelector('.chart-readout');
  const tooltip = readout.querySelector('.chart-tooltip');
  let index = null;

  const hide = () => { readout.hidden = true; index = null; onChange?.(null); };
  const show = nextIndex => {
    const data = getData();
    if (!data || !data.coordinates.length) { hide(); return; }
    index = Math.min(data.coordinates.length - 1, Math.max(0, nextIndex));
    const point = data.coordinates[index];
    const chartBox = chart.getBoundingClientRect();
    const svgBox = svg.getBoundingClientRect();
    const left = svgBox.left - chartBox.left + (point.x / viewBox.width) * svgBox.width;
    const toTop = y => svgBox.top - chartBox.top + (y / viewBox.height) * svgBox.height;
    const dotYs = data.dotYs ? data.dotYs(index) : [point.y];
    readout.hidden = false;
    readout.style.setProperty('--x', `${left}px`);
    readout.style.setProperty('--plot-top', `${svgBox.top - chartBox.top}px`);
    readout.style.setProperty('--plot-height', `${svgBox.height}px`);
    readout.querySelectorAll('.chart-dot').forEach((dot, position) => {
      if (dotYs[position] !== undefined) dot.style.setProperty('--y', `${toTop(dotYs[position])}px`);
    });
    if (tooltip) {
      tooltip.classList.toggle('flip', left > chartBox.width / 2);
      readout.querySelector('.chart-tooltip-label').textContent = data.label(index);
      readout.querySelector('.chart-tooltip-value').textContent = data.value(index);
      const note = readout.querySelector('.chart-tooltip-note');
      note.textContent = data.note?.(index) || '';
      note.hidden = !note.textContent;
    }
    onChange?.(index);
  };
  const indexAt = clientX => {
    const data = getData();
    if (!data) return 0;
    const svgBox = svg.getBoundingClientRect();
    const viewX = ((clientX - svgBox.left) / svgBox.width) * viewBox.width;
    return Math.round(((viewX - viewBox.left) / viewBox.plotWidth) * (data.coordinates.length - 1));
  };

  chart.addEventListener('pointermove', event => show(indexAt(event.clientX)));
  chart.addEventListener('pointerdown', event => show(indexAt(event.clientX)));
  chart.addEventListener('pointerleave', hide);
  chart.addEventListener('blur', hide);
  chart.addEventListener('keydown', event => {
    const data = getData();
    if (!data) return;
    const last = data.coordinates.length - 1;
    const moves = { ArrowLeft: (index ?? last + 1) - 1, ArrowRight: (index ?? -1) + 1, Home: 0, End: last };
    if (!(event.key in moves)) return;
    event.preventDefault();
    show(moves[event.key]);
  });
  return { hide };
}
