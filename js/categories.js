// The category list on the Settings screen. Rows show the name; tapping one makes it editable.
import { $, escapeHtml } from './utils.js';
import { state } from './state.js';
import { addCategory, deleteCategory, loadCategories, refresh, renameCategory } from './data.js';
import { isScreenVisible } from './navigation.js';
import { onRender } from './render.js';

let editingId = null;
const message = text => { $('#category-message').textContent = text; };
const errorText = error => error.code === '23505' ? 'That category already exists.' : error.message;

function categoryItem(category) {
  const name = escapeHtml(category.name);
  if (category.id !== editingId) {
    return `<li class="category-item"><button type="button" class="category-name" data-action="edit" data-id="${category.id}" aria-label="Edit ${name}"><span>${name}</span><span class="category-edit-hint" aria-hidden="true">Edit</span></button></li>`;
  }
  return `<li class="category-item is-editing">
    <input data-id="${category.id}" value="${name}" maxlength="40" aria-label="Category name" />
    <div class="category-actions">
      <button type="button" class="text-button" data-action="save" data-id="${category.id}">Save</button>
      <button type="button" class="text-button muted" data-action="cancel">Cancel</button>
      <button type="button" class="text-button danger" data-action="remove" data-id="${category.id}">Remove</button>
    </div>
  </li>`;
}

function renderCategoryList() {
  $('#category-list').innerHTML = state.categories.map(categoryItem).join('');
  const input = $('#category-list input');
  if (input) { input.focus(); input.select(); }
}

function startEditing(id) {
  editingId = id;
  message('');
  renderCategoryList();
}

function stopEditing() {
  const id = editingId;
  editingId = null;
  renderCategoryList();
  $(`#category-list [data-action="edit"][data-id="${id}"]`)?.focus();
}

async function saveCategory(id) {
  const name = $(`#category-list input[data-id="${id}"]`).value.trim();
  if (!name) { message('A category name is required.'); return; }
  const { error } = await renameCategory(id, name);
  if (error) { message(errorText(error)); return; }
  editingId = null;
  message('');
  await refresh(loadCategories);
}

async function removeCategory(id) {
  const category = state.categories.find(item => item.id === id);
  if (state.categories.length === 1) { message('Keep at least one category.'); return; }
  if (!confirm(`Remove "${category.name}"? Existing transactions keep this category name.`)) return;
  const { error } = await deleteCategory(id);
  if (error) { message(error.message); return; }
  editingId = null;
  message('');
  await refresh(loadCategories);
}

async function submitNewCategory(event) {
  event.preventDefault();
  const input = event.target.elements['category-name'];
  const name = input.value.trim();
  if (!name) { message('Enter a category name.'); return; }
  const { error } = await addCategory(name);
  if (error) { message(errorText(error)); return; }
  input.value = '';
  message('');
  await refresh(loadCategories);
}

export function initCategories() {
  $('#category-form').onsubmit = submitNewCategory;
  const list = $('#category-list');
  list.onclick = event => {
    const button = event.target.closest('button[data-action]');
    if (!button) return;
    const { action, id } = button.dataset;
    if (action === 'edit') startEditing(id);
    else if (action === 'cancel') stopEditing();
    else if (action === 'save') saveCategory(id);
    else if (action === 'remove') removeCategory(id);
  };
  list.onkeydown = event => {
    if (!event.target.matches('input')) return;
    if (event.key === 'Enter') { event.preventDefault(); saveCategory(event.target.dataset.id); }
    if (event.key === 'Escape') { event.preventDefault(); stopEditing(); }
  };
  onRender(() => {
    if (!isScreenVisible('settings')) { editingId = null; return; }
    // Don't redraw over a name that is being edited.
    if (!editingId) renderCategoryList();
  });
}
