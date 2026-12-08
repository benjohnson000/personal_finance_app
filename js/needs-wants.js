// Needs and wants: each category can be marked as a need or a want, and expenses are split by that mark.
// Entries carry the category name as text, so the mark is looked up by name. Expenses in unmarked or
// removed categories are left out of the split entirely.
import { currency, percent } from './utils.js';
import { state } from './state.js';

export const kindLabels = { need: 'Needs', want: 'Wants' };

const categoryKinds = () => Object.fromEntries(state.categories.map(category => [category.name, category.kind]));

// True once at least one category has been marked, so the split only appears when it means something.
export const hasMarkedCategories = () => state.needsWantsAvailable && state.categories.some(category => category.kind);

// Spending by mark: { need, want }. Expenses without a mark aren't counted.
export function needsWantsTotals(entries) {
  const kinds = categoryKinds();
  return entries.filter(entry => entry.type === 'expense').reduce((totals, entry) => {
    const kind = kinds[entry.category];
    if (kind in totals) totals[kind] += Number(entry.amount);
    return totals;
  }, { need: 0, want: 0 });
}

// A stacked bar with a legend underneath. `suffix` follows each amount (e.g. " / month").
// Returns '' when there is nothing to split.
export function needsWantsHtml(totals, { suffix = '' } = {}) {
  const total = totals.need + totals.want;
  if (!total) return '';
  const parts = ['need', 'want'].filter(kind => totals[kind] > 0);
  const label = parts.map(kind => `${kindLabels[kind]} ${percent(totals[kind], total)}%`).join(', ');
  return `<div class="split-track" role="img" aria-label="${label}">${parts.map(kind => `<i class="${kind}" style="width:${(totals[kind] / total) * 100}%"></i>`).join('')}</div>
    <div class="split-legend">${parts.map(kind => `<p><i class="${kind}"></i><span>${kindLabels[kind]}</span><b>${currency(totals[kind])}${suffix} <small>${percent(totals[kind], total)}%</small></b></p>`).join('')}</div>`;
}
