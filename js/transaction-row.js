import { entryAmount, escapeHtml } from './utils.js';

// One clickable transaction row, shared by the ledger and the trip detail view.
// `meta` is plain text shown under the description, e.g. "Food · Nov 12, 2026".
export function transactionRow(entry, { meta = entry.category, upcoming = false } = {}) {
  const description = escapeHtml(entry.description || entry.category);
  return `<button type="button" class="entry-row${upcoming ? ' is-upcoming' : ''}" data-id="${entry.id}">
    <span class="entry-main"><span class="entry-title">${description}</span><span class="entry-meta">${escapeHtml(meta)}</span></span>
    <span class="entry-amount ${entry.type}">${entryAmount(entry)}</span>
  </button>`;
}

// Returns the entry id when a click landed on a transaction row.
export const clickedEntryId = event => event.target.closest('.entry-row')?.dataset.id;
