// Calculations for the Trends screen. Averages always use complete months only;
// the current month is shown as "so far" but never averaged.
import { parseDateKey, toDateKey, toMonthKey } from './utils.js';
import { state } from './state.js';
import { countedEntries } from './spread.js';
import { needsWantsTotals } from './needs-wants.js';

const rangeMonthCounts = { '6M': 6, '12M': 12 };
export const rangeLabels = { '6M': 'last 6 months', '12M': 'last 12 months', YTD: 'year to date', ALL: 'all time' };

const monthDate = (key, offset = 0) => {
  const [year, month] = key.split('-').map(Number);
  return new Date(year, month - 1 + offset, 1, 12);
};

// Every 'YYYY-MM' from startKey to endKey, inclusive.
function monthKeysBetween(startKey, endKey) {
  const keys = [];
  for (let key = startKey; key <= endKey; key = toMonthKey(monthDate(key, 1))) keys.push(key);
  return keys;
}

// Entries the Trends screen counts: spread entries as daily shares, nothing future-dated,
// and no trip expenses when excluded.
export function trendEntries() {
  return countedEntries().filter(entry => !(state.trendsExcludeTrips && entry.type === 'expense' && entry.trip_id));
}

// The first month that counts: the month of your first entry, unless that entry came after
// the first few days, in which case the month was only partly logged and the next one is used.
function firstFullMonth(entries, current) {
  const first = entries.map(entry => entry.transaction_date).sort()[0];
  if (!first) return current;
  const month = first.slice(0, 7);
  return Number(first.slice(8, 10)) <= 3 ? month : toMonthKey(monthDate(month, 1));
}

// Complete months in the selected range (never before your first full month), plus the current month.
export function trendMonths(range, entries) {
  const today = new Date();
  const current = toMonthKey(today);
  const lastComplete = toMonthKey(new Date(today.getFullYear(), today.getMonth() - 1, 1, 12));
  const earliest = firstFullMonth(entries, current);
  let start;
  if (range === 'YTD') start = `${today.getFullYear()}-01`;
  else if (range === 'ALL') start = earliest;
  else start = toMonthKey(new Date(today.getFullYear(), today.getMonth() - rangeMonthCounts[range], 1, 12));
  if (earliest > start) start = earliest;
  const complete = start <= lastComplete ? monthKeysBetween(start, lastComplete) : [];
  return { complete, current, all: [...complete, current] };
}

// Income, spending and net for each month key, optionally for one category of one type ({ type, category }).
export function monthlyTotals(entries, monthKeys, only = null) {
  const byMonth = Object.fromEntries(monthKeys.map(key => [key, { income: 0, expense: 0 }]));
  entries.forEach(entry => {
    if (only && (entry.type !== only.type || entry.category !== only.category)) return;
    const month = byMonth[entry.transaction_date.slice(0, 7)];
    if (month) month[entry.type] += Number(entry.amount);
  });
  return monthKeys.map(key => ({ key, ...byMonth[key], net: byMonth[key].income - byMonth[key].expense }));
}

export function savingsSummary(completeTotals) {
  if (!completeTotals.length) return null;
  const income = completeTotals.reduce((sum, month) => sum + month.income, 0);
  const expense = completeTotals.reduce((sum, month) => sum + month.expense, 0);
  return {
    averageIncome: income / completeTotals.length,
    averageSpending: expense / completeTotals.length,
    averageSaved: (income - expense) / completeTotals.length,
    savingsRate: income > 0 ? ((income - expense) / income) * 100 : null,
    months: completeTotals.length
  };
}

// For each category of one type ('expense' or 'income'): last complete month against the average of the complete months before it.
// Sorted by the biggest change in dollars, so the most meaningful moves come first.
export function categoryChanges(entries, completeKeys, type) {
  if (!completeKeys.length) return [];
  const keys = new Set(completeKeys);
  const byCategory = {};
  entries.forEach(entry => {
    const month = entry.transaction_date.slice(0, 7);
    if (entry.type !== type || !keys.has(month)) return;
    byCategory[entry.category] ||= Object.fromEntries(completeKeys.map(key => [key, 0]));
    byCategory[entry.category][month] += Number(entry.amount);
  });
  return Object.entries(byCategory).map(([category, months]) => {
    const series = completeKeys.map(key => months[key]);
    const last = series.at(-1);
    const earlier = series.slice(0, -1);
    const usual = earlier.length ? earlier.reduce((sum, value) => sum + value, 0) / earlier.length : null;
    const change = usual ? ((last - usual) / usual) * 100 : null;
    return { type, category, series, last, usual, change, difference: usual === null ? 0 : last - usual };
  }).sort((left, right) => Math.abs(right.difference) - Math.abs(left.difference) || right.last - left.last);
}

// Average spending per complete month on needs and wants (unmarked categories left out), or null with no complete months.
export function averageNeedsWants(entries, completeKeys) {
  if (!completeKeys.length) return null;
  const keys = new Set(completeKeys);
  const totals = needsWantsTotals(entries.filter(entry => keys.has(entry.transaction_date.slice(0, 7))));
  return Object.fromEntries(Object.entries(totals).map(([kind, amount]) => [kind, amount / completeKeys.length]));
}

const cents = value => Math.round(value * 100) / 100;

// Running income, spending and net for one category, one value per day from startKey to endKey.
export function categoryFlow(entries, category, startKey, endKey) {
  const byDay = {};
  const totals = { income: 0, expense: 0 };
  entries.forEach(entry => {
    const key = entry.transaction_date;
    if (entry.category !== category || key < startKey || key > endKey) return;
    byDay[key] ||= { income: 0, expense: 0 };
    byDay[key][entry.type] += Number(entry.amount);
    totals[entry.type] += Number(entry.amount);
  });
  const flow = { days: [], income: [], expense: [], net: [], totals: { income: cents(totals.income), expense: cents(totals.expense), net: cents(totals.income - totals.expense) } };
  const running = { income: 0, expense: 0 };
  for (const day = parseDateKey(startKey); toDateKey(day) <= endKey; day.setDate(day.getDate() + 1)) {
    const key = toDateKey(day);
    running.income += byDay[key]?.income ?? 0;
    running.expense += byDay[key]?.expense ?? 0;
    flow.days.push(key);
    flow.income.push(cents(running.income));
    flow.expense.push(cents(running.expense));
    flow.net.push(cents(running.income - running.expense));
  }
  return flow;
}

// The category with the most money through it (in and out) since startKey: the default choice.
export function busiestCategory(entries, startKey) {
  const totals = {};
  entries.forEach(entry => {
    if (entry.transaction_date >= startKey) totals[entry.category] = (totals[entry.category] || 0) + Number(entry.amount);
  });
  return Object.entries(totals).sort(([, left], [, right]) => right - left)[0]?.[0] ?? null;
}
