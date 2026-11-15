import { currency, dateText, escapeHtml } from './utils.js';

// One ledger row, shared by the ledger and the trip detail view.
export function transactionRow(entry, tripLabel = '') {
  const description = escapeHtml(entry.description || entry.category);
  const sign = entry.type === 'income' ? '+' : '−';
  const tripTag = tripLabel ? `<small class="trip-tag">✈ ${escapeHtml(tripLabel)}</small>` : '';
  return `<div class="transaction"><span>${description}${tripTag}</span><span>${escapeHtml(entry.category)}</span><span>${dateText(entry.transaction_date)}</span><span class="amount ${entry.type}">${sign}${currency(entry.amount)}</span><button class="edit-entry" data-id="${entry.id}" aria-label="Edit ${description}">Edit</button></div>`;
}

// Returns the entry id when a click landed on a row's Edit button.
export const editButtonId = event => event.target.closest('.edit-entry')?.dataset.id;
