// The add/edit transaction modal.
import { $, $$, escapeHtml, optionHtml, todayKey } from './utils.js';
import { state } from './state.js';
import { calculateAmount } from './calculator.js';
import { deleteEntry, loadTransactions, refresh, saveEntry } from './data.js';
import { closeModal, openModal, setupModal } from './modal.js';
import { openAuthModal } from './auth.js';

const modal = $('#modal');
const form = $('#entry-form');

// When editing an entry whose category was renamed or removed, keep that name selectable.
function renderCategoryOptions(selected = '', keepMissing = false) {
  const select = form.elements.category;
  const exists = state.categories.some(category => category.name === selected);
  const missingOption = keepMissing && selected && !exists ? optionHtml(selected, `${selected} (removed)`) : '';
  select.innerHTML = `<option value="" disabled selected>Choose category</option>${state.categories.map(category => optionHtml(category.name)).join('')}${missingOption}`;
  if (exists || missingOption) select.value = selected;
}

function updateTripFieldVisibility() {
  $('#trip-field').hidden = !state.tripsAvailable || !state.trips.length || form.elements.type.value !== 'expense';
}

function renderTripOptions(selected = '') {
  const select = form.elements.trip;
  select.innerHTML = `<option value="">No trip</option>${state.trips.map(trip => `<option value="${trip.id}">${escapeHtml(trip.name)}</option>`).join('')}`;
  select.value = state.trips.some(trip => trip.id === selected) ? selected : '';
  updateTripFieldVisibility();
}

function setFormMode(editing) {
  form.querySelector('h2').textContent = editing ? 'Edit entry' : 'Add an entry';
  form.querySelector('.save').textContent = editing ? 'Save changes' : 'Save entry';
  $('#delete-entry').hidden = !editing;
}

export function openNewEntry(tripId = '') {
  if (!state.currentUser) { openAuthModal(); return; }
  state.editingEntry = null;
  form.reset();
  renderCategoryOptions();
  renderTripOptions(tripId);
  form.elements.date.value = todayKey();
  setFormMode(false);
  openModal(modal);
}

export function openEditEntry(id) {
  const entry = state.entries.find(item => item.id === id);
  if (!entry) return;
  state.editingEntry = entry;
  form.elements.type.value = entry.type;
  form.elements.amount.value = entry.amount;
  renderCategoryOptions(entry.category, true);
  form.elements.date.value = entry.transaction_date;
  form.elements.description.value = entry.description || '';
  renderTripOptions(entry.trip_id || '');
  setFormMode(true);
  openModal(modal);
}

async function submitEntry(event) {
  event.preventDefault();
  const values = new FormData(form);
  let amount;
  try { amount = calculateAmount(values.get('amount')); } catch (error) { alert(error.message); return; }
  const type = values.get('type');
  const payload = { type, amount, category: values.get('category'), transaction_date: values.get('date'), description: values.get('description') || null };
  if (state.tripsAvailable) payload.trip_id = type === 'expense' ? (values.get('trip') || null) : null;
  const { error } = await saveEntry(payload, state.editingEntry?.id);
  if (error) { alert('Your entry could not be saved. Please try again.'); console.error(error); return; }
  form.reset();
  closeModal(modal);
  await refresh(loadTransactions);
}

async function deleteEditingEntry() {
  if (!state.editingEntry || !confirm('Delete this entry permanently?')) return;
  const { error } = await deleteEntry(state.editingEntry.id);
  if (error) { alert('Your entry could not be deleted. Please try again.'); console.error(error); return; }
  state.editingEntry = null;
  closeModal(modal);
  await refresh(loadTransactions);
}

export function initEntryForm() {
  setupModal(modal, $('#close-modal'));
  $('#open-modal').onclick = () => openNewEntry();
  $$('#entry-form input[name="type"]').forEach(input => { input.onchange = updateTripFieldVisibility; });
  form.onsubmit = submitEntry;
  $('#delete-entry').onclick = deleteEditingEntry;
}
