// All database reads and writes. Loaders update `state`; callers decide when to render.
import { supabaseClient } from './supabase.js';
import { state, defaultCategories, fetchPageSize, ledgerInitialCount } from './state.js';
import { renderAll } from './render.js';

const isStale = load => load !== state.sessionLoad;
const userId = () => state.currentUser.id;

export async function loadCategories(load = state.sessionLoad) {
  if (!state.currentUser) { state.categories = []; return; }
  const fetchCategories = () => supabaseClient.from('categories').select('*').order('name');
  let { data, error } = await fetchCategories();
  if (error) { console.error(error); return; }
  if (!data.length) {
    // ignoreDuplicates makes seeding safe if two loads race on a brand-new account.
    const seeded = await supabaseClient.from('categories').upsert(defaultCategories.map(name => ({ user_id: userId(), name })), { onConflict: 'user_id,name', ignoreDuplicates: true });
    if (seeded.error) { console.error(seeded.error); return; }
    ({ data, error } = await fetchCategories());
    if (error) { console.error(error); return; }
  }
  if (isStale(load)) return;
  state.categories = data || [];
  // Rows include every column, so a missing kind means the schema update hasn't been run.
  if (data.length) state.needsWantsAvailable = 'kind' in data[0];
}

export async function loadTrips(load = state.sessionLoad) {
  if (!state.currentUser) { state.trips = []; return; }
  const { data, error } = await supabaseClient.from('trips').select('*').order('start_date', { ascending: false, nullsFirst: true }).order('created_at', { ascending: false });
  if (isStale(load)) return;
  // A missing trips table means the schema update hasn't been run yet.
  if (error) { console.error(error); state.tripsAvailable = false; state.trips = []; return; }
  state.tripsAvailable = true;
  state.trips = data || [];
}

// Supabase returns at most 1,000 rows per request, so fetch in pages until every row is loaded.
async function fetchAllTransactions() {
  const rows = [];
  for (let from = 0; ; from += fetchPageSize) {
    const { data, error } = await supabaseClient
      .from('transactions')
      .select('*')
      .order('transaction_date', { ascending: false })
      .order('created_at', { ascending: false })
      .order('id')
      .range(from, from + fetchPageSize - 1);
    if (error) return { error };
    rows.push(...data);
    if (data.length < fetchPageSize) return { data: rows };
  }
}

export async function loadTransactions(load = state.sessionLoad) {
  if (!state.currentUser) { state.entries = []; return; }
  const { data, error } = await fetchAllTransactions();
  if (error) { console.error(error); return; }
  if (isStale(load)) return;
  state.entries = data;
  // Rows include every column, so a missing spread_start means the schema update hasn't been run.
  if (data.length) state.spreadAvailable = 'spread_start' in data[0];
  state.ledgerVisibleCount = ledgerInitialCount;
}

// Runs the given loaders in order, then redraws.
export async function refresh(...loaders) {
  for (const loader of loaders) await loader();
  renderAll();
}

export const saveEntry = (payload, id) => id
  ? supabaseClient.from('transactions').update(payload).eq('id', id)
  : supabaseClient.from('transactions').insert({ ...payload, user_id: userId() });
export const deleteEntry = id => supabaseClient.from('transactions').delete().eq('id', id);

export const addCategory = name => supabaseClient.from('categories').insert({ user_id: userId(), name });
// changes: { name } and, once the schema has it, { kind: 'need' | 'want' | null }.
export const updateCategory = (id, changes) => supabaseClient.from('categories').update(changes).eq('id', id);
export const deleteCategory = id => supabaseClient.from('categories').delete().eq('id', id);

export const saveTrip = (payload, id) => (id
  ? supabaseClient.from('trips').update(payload).eq('id', id)
  : supabaseClient.from('trips').insert({ ...payload, user_id: userId() })
).select().single();
export const deleteTrip = id => supabaseClient.from('trips').delete().eq('id', id);
