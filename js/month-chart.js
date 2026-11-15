// Monthly bar chart (HTML/CSS bars, so dots stay round at any width) and sparklines.
import { escapeHtml } from './utils.js';

const monthLabel = (key, options) => new Date(`${key}-01T12:00:00`).toLocaleDateString('en-CA', options);
export const monthName = key => monthLabel(key, { month: 'long', year: 'numeric' });

// months: [{ key, income, expense, net }]. series: ['income', 'expense'] or ['expense'].
export function renderMonthChart(chart, months, { series, showNet = false, partialKey = null }) {
  const values = months.flatMap(month => series.map(type => month[type]));
  const nets = showNet ? months.map(month => month.net) : [];
  const high = Math.max(...values, ...nets, 0);
  const low = Math.min(...nets, 0);
  const span = high - low || 1;
  const fromBottom = value => ((value - low) / span) * 100;
  const barWidth = 76 / series.length;
  const labelEvery = Math.ceil(months.length / 12);
  const spansYears = months.length && months[0].key.slice(0, 4) !== months.at(-1).key.slice(0, 4);

  const columns = months.map((month, index) => {
    const bars = series.map((type, position) => `<span class="month-bar ${type}" style="left:${12 + position * barWidth}%;width:${barWidth - 2}%;height:${(month[type] / span) * 100}%"></span>`).join('');
    const net = showNet ? `<span class="month-net" style="bottom:${fromBottom(month.net)}%"></span>` : '';
    return `<div class="month-col${month.key === partialKey ? ' is-partial' : ''}" data-index="${index}">${bars}${net}</div>`;
  }).join('');
  const labels = months.map((month, index) => {
    const show = index % labelEvery === 0 || index === months.length - 1;
    const isJanuaryOrFirst = month.key.endsWith('-01') || index === 0;
    const text = monthLabel(month.key, { month: 'short', year: spansYears && isJanuaryOrFirst ? '2-digit' : undefined });
    const soFar = month.key === partialKey ? '<small>so far</small>' : '';
    return `<span>${show ? escapeHtml(text) + soFar : ''}</span>`;
  }).join('');

  chart.innerHTML = `<div class="month-plot" style="--zero:${fromBottom(0)}%"><span class="month-zero"></span>${columns}</div><div class="month-labels" aria-hidden="true">${labels}</div>`;
  const active = Number(chart.dataset.index);
  if (Number.isInteger(active) && active < months.length) chart.querySelectorAll('.month-col')[active]?.classList.add('is-active');
}

// Hover, touch and arrow keys pick a month; onSelect(index) gets null when the pointer leaves.
export function bindMonthChart(chart, onSelect) {
  const columns = () => chart.querySelectorAll('.month-col');
  const select = index => {
    const all = columns();
    if (!all.length) return;
    const clamped = index === null ? null : Math.min(all.length - 1, Math.max(0, index));
    all.forEach((column, position) => column.classList.toggle('is-active', position === clamped));
    if (clamped === null) delete chart.dataset.index;
    else chart.dataset.index = clamped;
    onSelect(clamped);
  };
  const fromEvent = event => { const column = event.target.closest('.month-col'); if (column) select(Number(column.dataset.index)); };
  chart.addEventListener('pointermove', fromEvent);
  chart.addEventListener('pointerdown', fromEvent);
  chart.addEventListener('pointerleave', () => select(null));
  chart.addEventListener('blur', () => select(null));
  chart.addEventListener('keydown', event => {
    const last = columns().length - 1;
    const current = chart.dataset.index === undefined ? null : Number(chart.dataset.index);
    const moves = { ArrowLeft: (current ?? last + 1) - 1, ArrowRight: (current ?? -1) + 1, Home: 0, End: last };
    if (!(event.key in moves)) return;
    event.preventDefault();
    select(moves[event.key]);
  });
}

// A tiny trend line for list rows.
export function sparkline(values) {
  if (values.length < 2) return '<span class="sparkline"></span>';
  const high = Math.max(...values) || 1;
  const points = values.map((value, index) => `${((index / (values.length - 1)) * 100).toFixed(1)},${(27 - (value / high) * 24).toFixed(1)}`).join(' ');
  return `<svg class="sparkline" viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true"><polyline points="${points}"/></svg>`;
}
