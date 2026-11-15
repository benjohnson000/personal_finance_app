// Trips screen: group expenses into a trip and see what it cost.
import { $, currency, dateText, escapeHtml, percent, plural } from './utils.js';
import { state } from './state.js';
import { deleteTrip, loadTransactions, loadTrips, refresh, saveTrip } from './data.js';
import { chartColour, sortedTotals } from './charts.js';
import { clickedEntryId, transactionRow } from './transaction-row.js';
import { openEditEntry, openNewEntry } from './entry-form.js';
import { closeModal, openModal, setupModal } from './modal.js';
import { isScreenVisible } from './navigation.js';
import { onRender } from './render.js';

const tripModal = $('#trip-modal');
const tripForm = $('#trip-form');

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
  }).join('') : `<p class="empty-state">${state.tripsAvailable ? 'No trips yet. Use New trip to add one.' : 'Trips are not set up yet.'}</p>`;
}

function categoryBars(expenses, total) {
  const totals = expenses.reduce((byCategory, entry) => {
    byCategory[entry.category] = (byCategory[entry.category] || 0) + Number(entry.amount);
    return byCategory;
  }, {});
  return sortedTotals(totals).map(([category, amount], index) => `<div class="bar-row">
    <div class="bar-row-head"><span>${escapeHtml(category)}</span><b>${currency(amount)} <small>${percent(amount, total)}%</small></b></div>
    <div class="bar-track"><i style="width:${(amount / total) * 100}%;background:${chartColour(index)}"></i></div>
  </div>`).join('');
}

function renderTripDetail() {
  const detail = $('#trip-detail');
  const trip = selectedTrip();
  if (!trip) { detail.innerHTML = '<p class="empty-state">Select a trip to see its expenses.</p>'; return; }
  const expenses = tripExpenses(trip.id);
  const total = sumAmounts(expenses);
  const heading = `<div class="panel-heading"><div><p class="eyebrow">${escapeHtml(tripDates(trip).toUpperCase())}</p><h2>${escapeHtml(trip.name)}</h2></div><div class="trip-actions"><button type="button" class="text-button" id="add-trip-expense">＋ Add expense</button><button type="button" class="text-button" id="edit-trip">Edit</button><button type="button" class="text-button danger" id="delete-trip">Delete</button></div></div>`;
  const summary = `<div class="trip-total"><span>Total cost</span><strong>${currency(total)}</strong><small>${plural(expenses.length, 'expense')}</small></div>`;
  const bars = expenses.length ? `<div class="trip-categories">${categoryBars(expenses, total)}</div>` : '';
  const rows = expenses.length
    ? expenses.map(entry => transactionRow(entry, { meta: `${entry.category} · ${dateText(entry.transaction_date)}` })).join('')
    : '<p class="empty-state">No expenses on this trip yet. Add one here, or open an existing expense and choose this trip.</p>';
  detail.innerHTML = `${heading}${summary}${bars}<div class="trip-expenses entry-list">${rows}</div>`;
}

function renderTrips() {
  $('#trips-unavailable').hidden = state.tripsAvailable;
  $('#new-trip').hidden = !state.tripsAvailable;
  if (!selectedTrip()) state.selectedTripId = state.trips[0]?.id || null;
  renderTripList();
  renderTripDetail();
}

function openTripModal(trip = null) {
  tripForm.reset();
  tripForm.dataset.editing = trip?.id || '';
  $('#trip-modal-title').textContent = trip ? 'Edit trip' : 'New trip';
  tripForm.querySelector('.save').textContent = trip ? 'Save trip' : 'Add trip';
  $('#trip-message').textContent = '';
  if (trip) {
    tripForm.elements['trip-name'].value = trip.name;
    tripForm.elements['trip-start'].value = trip.start_date || '';
    tripForm.elements['trip-end'].value = trip.end_date || '';
  }
  openModal(tripModal);
}

async function removeTrip(trip) {
  if (!confirm(`Delete "${trip.name}"? Its expenses stay in your ledger, they just won't belong to a trip any more.`)) return;
  const { error } = await deleteTrip(trip.id);
  if (error) { alert('This trip could not be deleted. Please try again.'); console.error(error); return; }
  state.selectedTripId = null;
  await refresh(loadTrips, loadTransactions);
}

async function submitTrip(event) {
  event.preventDefault();
  const message = $('#trip-message');
  const name = tripForm.elements['trip-name'].value.trim();
  const start_date = tripForm.elements['trip-start'].value || null;
  const end_date = tripForm.elements['trip-end'].value || null;
  if (!name) { message.textContent = 'Give the trip a name.'; tripForm.elements['trip-name'].focus(); return; }
  if (start_date && end_date && end_date < start_date) { message.textContent = 'The end date must be on or after the start date.'; return; }
  const { data, error } = await saveTrip({ name, start_date, end_date }, tripForm.dataset.editing || undefined);
  if (error) { message.textContent = error.message; return; }
  state.selectedTripId = data.id;
  closeModal(tripModal);
  await refresh(loadTrips);
}

export function initTrips() {
  setupModal(tripModal, $('#close-trip'));
  tripForm.onsubmit = submitTrip;
  $('#new-trip').onclick = () => openTripModal();
  $('#trip-list').onclick = event => {
    const row = event.target.closest('.trip-row');
    if (!row) return;
    state.selectedTripId = row.dataset.id;
    renderTrips();
  };
  $('#trip-detail').onclick = event => {
    const entryId = clickedEntryId(event);
    if (entryId) { openEditEntry(entryId); return; }
    const trip = selectedTrip();
    if (!trip) return;
    if (event.target.closest('#add-trip-expense')) openNewEntry(trip.id);
    else if (event.target.closest('#edit-trip')) openTripModal(trip);
    else if (event.target.closest('#delete-trip')) removeTrip(trip);
  };
  onRender(() => { if (isScreenVisible('trips')) renderTrips(); });
}
