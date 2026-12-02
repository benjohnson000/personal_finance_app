// Entry point: wires up each part of the app. Auth goes last because it starts loading data.
import { initPreferences } from './preferences.js';
import { initNavigation } from './navigation.js';
import { initLedger } from './ledger.js';
import { initTrends } from './trends.js';
import { initTrips } from './trips.js';
import { initCategories } from './categories.js';
import { initAppVersion } from './app-version.js';
import { initEntryForm } from './entry-form.js';
import { initAuth } from './auth.js';

initPreferences();
initNavigation();
initLedger();
initTrends();
initTrips();
initCategories();
initAppVersion();
initEntryForm();
initAuth();
