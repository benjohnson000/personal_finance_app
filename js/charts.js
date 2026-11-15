// Shared chart pieces: category donuts and SVG line/area series.
import { $, currency, escapeHtml, percent } from './utils.js';

const breakdownColours = ['#4b9b68', '#aadf8d', '#f2b05d', '#ee8069', '#8fa7d6', '#b58ac7', '#89c8c2'];
const colour = index => breakdownColours[index % breakdownColours.length];

// Totals by category. Income in the "Paycheque" category is grouped by its description (e.g. employer).
export function breakdownTotals(entries, type) {
  return entries.filter(entry => entry.type === type).reduce((byCategory, entry) => {
    const isPaycheque = type === 'income' && entry.category.trim().toLowerCase() === 'paycheque';
    const group = isPaycheque ? (entry.description?.trim() || 'Unlabelled paycheque') : entry.category;
    byCategory[group] = (byCategory[group] || 0) + Number(entry.amount);
    return byCategory;
  }, {});
}

// Expects #<prefix>-donut, #<prefix>-legend and #<prefix>-donut-total in the page.
export function renderDonut(prefix, totals, emptyText) {
  const items = Object.entries(totals).sort(([, left], [, right]) => right - left);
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
    const segment = `${colour(index)} ${start}% ${end}%`;
    start = end;
    return segment;
  });
  donut.style.background = `conic-gradient(${segments.join(', ')})`;
  legend.innerHTML = items.map(([category, amount], index) => `<p><i style="background:${colour(index)}"></i>${escapeHtml(category)} <b>${currency(amount)} (${percent(amount, total)}%)</b></p>`).join('');
}

// Charts draw into a 600×160 viewBox: x from 20 to 580, values between y=130 (low) and y=30 (high).
export function chartScale(values) {
  const low = Math.min(...values, 0);
  const high = Math.max(...values, 0);
  const spread = high - low || 1;
  return { low, spread, y: value => 130 - ((value - low) / spread) * 100 };
}

export function seriesGeometry(series, scale) {
  const coordinates = series.map((value, index) => ({
    x: 20 + (560 * index) / Math.max(series.length - 1, 1),
    y: scale.y(value)
  }));
  const points = coordinates.map(point => `${point.x.toFixed(1)},${point.y.toFixed(1)}`).join(' ');
  const area = `M${coordinates[0].x.toFixed(1)},140 L${points.replaceAll(' ', ' L')} L${coordinates[coordinates.length - 1].x.toFixed(1)},140 Z`;
  return { points, area };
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
