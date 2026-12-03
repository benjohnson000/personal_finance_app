// The add/edit transaction modal.
import { $, $$, escapeHtml, optionHtml, todayKey } from './utils.js';
import { state } from './state.js';
import { calculateAmount } from './calculator.js';
import { deleteEntry, loadTransactions, refresh, saveEntry } from './data.js';
import { closeModal, openModal, setupModal } from './modal.js';
import { openAuthModal } from './auth.js';
import { clearSpreadErrors, fillSpreadField, initSpreadField, readSpreadField } from './spread-field.js';

const modal = $('#modal');
const form = $('#entry-form');
const amountInput = $('#entry-amount');
const fieldErrors = { amount: '#amount-error', category: '#category-error', date: '#date-error' };

// When editing an entry whose category was renamed or removed, keep that name selectable.
function renderCategoryOptions(selected = '', keepMissing = false) {
  const select = form.elements.category;
  const exists = state.categories.some(category => category.name === selected);
  const missingOption = keepMissing && selected && !exists ? optionHtml(selected, `${selected} (removed)`) : '';
  select.innerHTML = `<option value="" disabled selected>Choose a category</option>${state.categories.map(category => optionHtml(category.name)).join('')}${missingOption}`;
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

function setFieldError(field, message = '') {
  $(fieldErrors[field]).textContent = message;
  form.elements[field].setAttribute('aria-invalid', String(Boolean(message)));
}

function clearMessages() {
  Object.keys(fieldErrors).forEach(field => setFieldError(field));
  clearSpreadErrors();
  $('#entry-message').textContent = '';
}

function setFormMode(editing) {
  $('#entry-eyebrow').textContent = editing ? 'TRANSACTION' : 'NEW TRANSACTION';
  $('#entry-modal-title').textContent = editing ? 'Edit entry' : 'Add an entry';
  form.querySelector('.save').textContent = editing ? 'Save changes' : 'Save entry';
  $('#delete-entry').hidden = !editing;
  clearMessages();
}

export function openNewEntry(tripId = '') {
  if (!state.currentUser) { openAuthModal(); return; }
  state.editingEntry = null;
  form.reset();
  renderCategoryOptions();
  renderTripOptions(tripId);
  form.elements.date.value = todayKey();
  fillSpreadField();
  setFormMode(false);
  openModal(modal, amountInput);
}

export function openEditEntry(id) {
  const entry = state.entries.find(item => item.id === id);
  if (!entry) return;
  state.editingEntry = entry;
  form.elements.type.value = entry.type;
  amountInput.value = Number(entry.amount).toFixed(2);
  form.elements.description.value = entry.description || '';
  renderCategoryOptions(entry.category, true);
  renderTripOptions(entry.trip_id || '');
  form.elements.date.value = entry.transaction_date;
  fillSpreadField(entry);
  setFormMode(true);
  openModal(modal, amountInput);
}

// Returns the payload to save, or null after showing what needs fixing.
function readForm() {
  clearMessages();
  const values = new FormData(form);
  const type = values.get('type');
  let amount = null;
  try { amount = calculateAmount(values.get('amount')); } catch (error) { setFieldError('amount', error.message); }
  if (!values.get('category')) setFieldError('category', 'Choose a category.');
  if (!values.get('date')) setFieldError('date', 'Choose a date.');
  const spread = state.spreadAvailable ? readSpreadField() : {};
  const firstInvalid = form.querySelector('[aria-invalid="true"]');
  if (firstInvalid) { firstInvalid.focus(); return null; }
  const payload = { type, amount, category: values.get('category'), transaction_date: values.get('date'), description: values.get('description')?.trim() || null };
  if (state.tripsAvailable) payload.trip_id = type === 'expense' ? (values.get('trip') || null) : null;
  return { ...payload, ...spread };
}

async function submitEntry(event) {
  event.preventDefault();
  const payload = readForm();
  if (!payload) return;
  const { error } = await saveEntry(payload, state.editingEntry?.id);
  if (error) {
    // The spread columns are missing until the schema update has been run.
    const needsSchema = payload.spread_start && /spread_/.test(error.message || '');
    $('#entry-message').textContent = needsSchema
      ? 'Spreading needs a quick database update. Run supabase_schema.sql in the Supabase SQL editor, then try again.'
      : 'Your entry could not be saved. Please try again.';
    console.error(error);
    return;
  }
  closeModal(modal);
  await refresh(loadTransactions);
}

async function deleteEditingEntry() {
  if (!state.editingEntry || !confirm('Delete this entry permanently?')) return;
  const { error } = await deleteEntry(state.editingEntry.id);
  if (error) { $('#entry-message').textContent = 'Your entry could not be deleted. Please try again.'; console.error(error); return; }
  state.editingEntry = null;
  closeModal(modal);
  await refresh(loadTransactions);
}

export function initEntryForm() {
  setupModal(modal, $('#close-modal'));
  $('#tab-add').onclick = () => openNewEntry();
  $$('#entry-form input[name="type"]').forEach(input => { input.onchange = updateTripFieldVisibility; });
  Object.keys(fieldErrors).forEach(field => form.elements[field].addEventListener('input', () => setFieldError(field)));
  initSpreadField();
  form.onsubmit = submitEntry;
  $('#delete-entry').onclick = deleteEditingEntry;
}
