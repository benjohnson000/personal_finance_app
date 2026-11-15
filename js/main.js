// Entry point: wires up each part of the app. Auth goes last because it starts loading data.
import { initPreferences } from './preferences.js';
import { initNavigation } from './navigation.js';
import { initLedger } from './ledger.js';
import { initTrends } from './trends.js';
import { initTrips } from './trips.js';
import { initCategories } from './categories.js';
import { initEntryForm } from './entry-form.js';
import { initAuth } from './auth.js';
import { renderAll } from './render.js';

initPreferences();
initNavigation();
initLedger();
initTrends();
initTrips();
initCategories();
initEntryForm();
initAuth();
renderAll();
