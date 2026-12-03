// Spread entries: one payment counted evenly across a range of days (a ski pass over the season).
// The ledger list keeps each entry on the day it was paid; charts, breakdowns and Trends use the
// daily shares from countedEntries() instead.
import { parseDateKey, toDateKey, todayKey } from './utils.js';
import { state } from './state.js';

export const isSpread = entry => Boolean(entry.spread_start && entry.spread_end);

// Every date key from startKey to endKey, inclusive.
export function daysBetween(startKey, endKey) {
  const days = [];
  for (const day = parseDateKey(startKey); toDateKey(day) <= endKey; day.setDate(day.getDate() + 1)) days.push(toDateKey(day));
  return days;
}

// Splits an amount into whole cents over the days, so the shares add up exactly.
// The first few days take the leftover cents.
export function dailyShares(amount, dayCount) {
  const cents = Math.round(Number(amount) * 100);
  const base = Math.floor(cents / dayCount);
  const leftover = cents - base * dayCount;
  return Array.from({ length: dayCount }, (_, index) => (base + (index < leftover ? 1 : 0)) / 100);
}

// A spread entry becomes one copy per day, dated that day, with that day's share as the amount.
// Other entries pass through unchanged.
export function expandSpreads(entries) {
  return entries.flatMap(entry => {
    if (!isSpread(entry)) return [entry];
    const days = daysBetween(entry.spread_start, entry.spread_end);
    const shares = dailyShares(entry.amount, days.length);
    return days.map((day, index) => ({ ...entry, transaction_date: day, amount: shares[index], isSpreadShare: true }));
  });
}

// What charts and totals count: spread entries as daily shares, and nothing dated after today.
export function countedEntries(entries = state.entries) {
  const today = todayKey();
  return expandSpreads(entries).filter(entry => entry.transaction_date <= today);
}

// "Dec 1 – Apr 15", adding years when the range spans years or isn't this year.
export function spreadLabel(entry) {
  const thisYear = todayKey().slice(0, 4);
  const startYear = entry.spread_start.slice(0, 4);
  const endYear = entry.spread_end.slice(0, 4);
  const withYear = startYear !== endYear || startYear !== thisYear;
  const format = (key, year) => parseDateKey(key).toLocaleDateString('en-CA', { month: 'short', day: 'numeric', year: year ? 'numeric' : undefined });
  return `${format(entry.spread_start, withYear && startYear !== endYear)} – ${format(entry.spread_end, withYear)}`;
}
