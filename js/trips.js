// Trips screen: group expenses into a trip and see what it cost.
import { $, currency, dateText, escapeHtml, percent, plural } from './utils.js';
import { state } from './state.js';
import { deleteTrip, loadTransactions, loadTrips, refresh, saveTrip } from './data.js';
import { editButtonId, transactionRow } from './transaction-row.js';
import { openEditEntry, openNewEntry } from './entry-form.js';
import { isScreenVisible } from './navigation.js';
import { onRender } from './render.js';

export const tripName = id => state.trips.find(trip => trip.id === id)?.name;
const tripExpenses = id => state.entries.filter(entry => entry.type === 'expense' && entry.trip_id === id);
const sumAmounts = entries => entries.reduce((sum, entry) => sum + Number(entry.amount), 0);
const selectedTrip = () => state.trips.find(trip => trip.id === state.selectedTripId);

function tripDates(trip) {
  const { start_date: start, end_date: end } = trip;
  if (start && end) return start === end ? dateText(start) : `${dateText(start)} – ${dateText(end)}`;
  if (start) return `From ${dateText(start)}`;
  if (end) return `Until ${dateText(end)}`;
  return 'No dates set';
}

function renderTripList() {
  $('#trip-list').innerHTML = state.trips.length ? state.trips.map(trip => {
    const expenses = tripExpenses(trip.id);
    return `<button type="button" class="trip-row" data-id="${trip.id}" aria-pressed="${trip.id === state.selectedTripId}"><span><strong>${escapeHtml(trip.name)}</strong><small>${tripDates(trip)} · ${plural(expenses.length, 'expense')}</small></span><b>${currency(sumAmounts(expenses))}</b></button>`;
  }).join('') : `<p class="empty-state">${state.tripsAvailable ? 'No trips yet. Add one below.' : 'Trips are not set up yet.'}</p>`;
}

function renderTripDetail() {
  const detail = $('#trip-detail');
  const trip = selectedTrip();
  if (!trip) { detail.innerHTML = '<p class="empty-state">Select a trip to see its expenses.</p>'; return; }
  const expenses = tripExpenses(trip.id);
  const total = sumAmounts(expenses);
  const byCategory = Object.entries(expenses.reduce((totals, entry) => {
    totals[entry.category] = (totals[entry.category] || 0) + Number(entry.amount);
    return totals;
  }, {})).sort(([, left], [, right]) => right - left);
  const heading = `<div class="panel-heading"><div><p class="eyebrow">${escapeHtml(tripDates(trip).toUpperCase())}</p><h2>${escapeHtml(trip.name)}</h2></div><div class="trip-actions"><button type="button" class="text-button" id="add-trip-expense">＋ Add expense</button><button type="button" class="text-button" id="edit-trip">Edit</button><button type="button" class="text-button remove-trip" id="delete-trip">Delete</button></div></div>`;
  const summary = `<div class="trip-total"><span>Total cost</span><strong>${currency(total)}</strong><small>${plural(expenses.length, 'expense')}</small></div>`;
  const categories = byCategory.length ? `<div class="trip-categories">${byCategory.map(([category, amount]) => `<p>${escapeHtml(category)} <b>${currency(amount)} (${percent(amount, total)}%)</b></p>`).join('')}</div>` : '';
  const rows = expenses.length ? expenses.map(entry => transactionRow(entry)).join('') : '<p class="empty-state">No expenses on this trip yet. Add a new one here, or edit an existing expense and choose this trip.</p>';
  detail.innerHTML = `${heading}${summary}${categories}<div class="trip-expenses">${rows}</div>`;
}

function renderTrips() {
  $('#trips-unavailable').hidden = state.tripsAvailable;
  $('#trip-form').hidden = !state.tripsAvailable;
  if (!selectedTrip()) state.selectedTripId = state.trips[0]?.id || null;
  renderTripList();
  renderTripDetail();
}

function resetTripForm() {
  const form = $('#trip-form');
  form.reset();
  delete form.dataset.editing;
  form.querySelector('.save').textContent = 'Add trip';
}

function startEditingTrip(trip) {
  const form = $('#trip-form');
  form.dataset.editing = trip.id;
  form.elements['trip-name'].value = trip.name;
  form.elements['trip-start'].value = trip.start_date || '';
  form.elements['trip-end'].value = trip.end_date || '';
  form.querySelector('.save').textContent = 'Save trip';
  form.elements['trip-name'].focus();
}

async function removeTrip(trip) {
  if (!confirm(`Delete "${trip.name}"? Its expenses stay in your ledger, they just won't belong to a trip any more.`)) return;
  const { error } = await deleteTrip(trip.id);
  if (error) { alert('This trip could not be deleted. Please try again.'); console.error(error); return; }
  state.selectedTripId = null;
  resetTripForm();
  await refresh(loadTrips, loadTransactions);
}

async function submitTrip(event) {
  event.preventDefault();
  const form = event.target;
  const message = $('#trip-message');
  const name = form.elements['trip-name'].value.trim();
  const start_date = form.elements['trip-start'].value || null;
  const end_date = form.elements['trip-end'].value || null;
  if (!name) { message.textContent = 'A trip name is required.'; return; }
  if (start_date && end_date && end_date < start_date) { message.textContent = 'The end date must be on or after the start date.'; return; }
  const { data, error } = await saveTrip({ name, start_date, end_date }, form.dataset.editing);
  if (error) { message.textContent = error.message; return; }
  message.textContent = '';
  state.selectedTripId = data.id;
  resetTripForm();
  await refresh(loadTrips);
}

export function initTrips() {
  $('#trip-list').onclick = event => {
    const row = event.target.closest('.trip-row');
    if (!row) return;
    state.selectedTripId = row.dataset.id;
    renderTrips();
  };
  $('#trip-detail').onclick = event => {
    const entryId = editButtonId(event);
    if (entryId) { openEditEntry(entryId); return; }
    const trip = selectedTrip();
    if (!trip) return;
    if (event.target.closest('#add-trip-expense')) openNewEntry(trip.id);
    else if (event.target.closest('#edit-trip')) startEditingTrip(trip);
    else if (event.target.closest('#delete-trip')) removeTrip(trip);
  };
  $('#trip-form').onsubmit = submitTrip;
  onRender(() => { if (isScreenVisible('trips')) renderTrips(); });
}
