// The category list on the Settings screen.
import { $, escapeHtml } from './utils.js';
import { state } from './state.js';
import { addCategory, deleteCategory, loadCategories, refresh, renameCategory } from './data.js';
import { isScreenVisible } from './navigation.js';
import { onRender } from './render.js';

const message = () => $('#category-message');
const errorText = error => error.code === '23505' ? 'That category already exists.' : error.message;

function renderCategoryList() {
  $('#category-list').innerHTML = state.categories.map(category => `<div class="category-row"><input data-id="${category.id}" value="${escapeHtml(category.name)}" maxlength="40" aria-label="Category name" /><button type="button" class="save-category" data-id="${category.id}">Save</button><button type="button" class="remove-category" data-id="${category.id}">Remove</button></div>`).join('');
}

async function submitNewCategory(event) {
  event.preventDefault();
  const input = event.target.elements['category-name'];
  const { error } = await addCategory(input.value.trim());
  if (error) { message().textContent = errorText(error); return; }
  input.value = '';
  message().textContent = '';
  await refresh(loadCategories);
}

// Returns an error message, or nothing on success.
async function applyCategoryAction(button) {
  const id = button.dataset.id;
  if (button.classList.contains('remove-category')) {
    if (state.categories.length === 1) return 'Keep at least one category.';
    const { error } = await deleteCategory(id);
    return error?.message;
  }
  if (button.classList.contains('save-category')) {
    const name = $(`#category-list input[data-id="${id}"]`).value.trim();
    if (!name) return 'A category name is required.';
    const { error } = await renameCategory(id, name);
    return error && errorText(error);
  }
}

export function initCategories() {
  $('#category-form').onsubmit = submitNewCategory;
  $('#category-list').onclick = async event => {
    const button = event.target.closest('button');
    if (!button) return;
    const failure = await applyCategoryAction(button);
    message().textContent = failure || '';
    if (!failure) await refresh(loadCategories);
  };
  onRender(() => { if (isScreenVisible('settings')) renderCategoryList(); });
}
