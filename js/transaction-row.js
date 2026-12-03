import { entryAmount, escapeHtml } from './utils.js';
import { isSpread, spreadLabel } from './spread.js';

// An inline plane icon in the text colour. The ✈ character isn't used because
// iPhones draw it as a colour emoji.
const tripIcon = '<svg class="trip-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 15.5v-2l-8-5V3.8a1.5 1.5 0 0 0-3 0v4.7l-8 5v2l8-2.5v5.2l-2 1.5V21l3.5-1 3.5 1v-1.3l-2-1.5V13l8 2.5z"/></svg>';

// One clickable transaction row, shared by the ledger and the trip detail view.
// `meta` is plain text shown under the description, e.g. "Food · Nov 12, 2026";
// `trip` adds the trip's name with a plane icon. Spread entries also show their range.
export function transactionRow(entry, { meta = entry.category, trip = '', upcoming = false } = {}) {
  const description = escapeHtml(entry.description || entry.category);
  const spreadPart = isSpread(entry) ? ` · Spread ${escapeHtml(spreadLabel(entry))}` : '';
  const tripPart = trip ? ` · <span class="entry-trip">${tripIcon}<span class="visually-hidden">Trip: </span>${escapeHtml(trip)}</span>` : '';
  return `<button type="button" class="entry-row${upcoming ? ' is-upcoming' : ''}" data-id="${entry.id}">
    <span class="entry-main"><span class="entry-title">${description}</span><span class="entry-meta">${escapeHtml(meta)}${spreadPart}${tripPart}</span></span>
    <span class="entry-amount ${entry.type}">${entryAmount(entry)}</span>
  </button>`;
}

// Returns the entry id when a click landed on a transaction row.
export const clickedEntryId = event => event.target.closest('.entry-row')?.dataset.id;
