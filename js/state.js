export const ledgerInitialCount = 20;
export const ledgerPageSize = 100;
export const fetchPageSize = 1000;
export const defaultCategories = ['Food', 'Rent & home', 'Car', 'Entertainment', 'Shopping', 'Paycheque', 'Other'];
export const periodLabels = { '1D': 'today', '7D': 'last 7 days', '30D': 'last 30 days', YTD: 'year to date', '1YR': 'last year', ALL: 'all time' };

// Shared, mutable app state. Modules read and write these fields directly,
// then call renderAll() (render.js) to redraw.
export const state = {
  currentUser: null,
  // Incremented on every sign-in change so loads from an older session are ignored.
  sessionLoad: 0,
  entries: [],
  categories: [],
  trips: [],
  tripsAvailable: true,
  // False until supabase_schema.sql adds the spread_start and spread_end columns.
  spreadAvailable: true,
  // False until supabase_schema.sql adds the categories.kind column (need or want).
  needsWantsAvailable: true,
  selectedTripId: null,
  editingEntry: null,
  passwordRecovery: false,
  selectedPeriod: '30D',
  ledgerVisibleCount: ledgerInitialCount,
  smoothAllIncomes: false,
  showTripBands: false,
  chartStyle: 'pie',
  trendsRange: '12M',
  tripsRange: '12M',
  trendsExcludeTrips: false,
  trendsFlowCategory: null
};
