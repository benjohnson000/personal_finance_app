# AGENTS.md

Guidance for AI coding agents (and humans) working on Ledgerly, a personal income and expense tracker. See [README.md](README.md) for features, setup and a file-by-file map, and [ROADMAP.md](ROADMAP.md) for planned work. When you finish a roadmap item, update or remove it there.

## Project at a glance

- Static site: `index.html`, three stylesheets and ES modules in `js/`. **No build step, no package manager, no framework.** Don't add one (npm, bundlers, React, TypeScript, Tailwind, etc.) unless the user asks.
- Backend is Supabase (auth + Postgres). The only third-party script is `@supabase/supabase-js`, loaded from jsDelivr in `index.html`, pinned to an exact version with an `integrity` hash.
- Currency is CAD and dates display in `en-CA` format.

## Running the app

Modules don't load from `file://`, so serve the folder:

```bash
python -m http.server 5173
```

Then open http://localhost:5173. There are no automated tests or linters yet; see "Verifying changes" below.

`http.server` lets the browser cache modules, so after editing a file a normal reload can still run the old code. Hard-reload, or refetch the changed files with `fetch(url, { cache: 'reload' })` before reloading.

## Architecture

- `js/main.js` initialises every module. `initAuth()` runs last because it starts loading data.
- **Screens today:** `welcome` (signed out), `ledger` (hero, breakdowns, transactions), `trends` (average saved, monthly bars, needs and wants, what's changing, category over time), `trips` (total trip cost over a range, trip list and detail) and `settings` (account and latest version, theme, categories).
- **Trends rules:** averages use complete months only, starting from the first fully logged month (a first entry after the 3rd of a month skips that month). The current month is shown faded as "so far" but never averaged. "Exclude trips" removes trip expenses from the whole Trends page. Calculations live in `js/trends-data.js` with no DOM access; keep them that way so they stay easy to check.
- **State:** `js/state.js` exports one mutable `state` object plus constants. Read and write `state.*` directly; don't keep copies of shared data in module-level variables.
- **Rendering:** after changing state, call `renderAll()` from `js/render.js`. Each screen registers a renderer with `onRender()`, and renderers for hidden screens return early (`isScreenVisible()`). For a change that only affects one part of a screen, calling that part's render function directly is fine.
- **Data:** every Supabase query and mutation lives in `js/data.js`. Feature modules call those functions and never use `supabaseClient` directly. The one exception is auth calls in `js/auth.js`. Reload with `await refresh(loadX, loadY)`, which runs the loaders and then `renderAll()`.
- **Sessions:** `onAuthStateChange` in `js/auth.js` is the only place a sign-in change triggers a full data load. Don't add extra `updateSession()` calls after sign-in or sign-out; the auth event already handles it. Loaders take a `load` token (`state.sessionLoad`) so results from an older session are discarded.
- **Startup:** a screen is always visible from the first paint. If Supabase has a stored session in localStorage (`sb-…-auth-token`), the Ledger opens straight away in a loading state; otherwise the welcome page does. `setLoading(true)` from `js/navigation.js` sets `aria-busy` on `<main>`, which fades out figures and lists until data arrives, so the page never flashes `$0.00` or "No entries". Never leave every screen hidden while waiting on the network.
- **Screens:** switch with `showScreen('welcome' | 'ledger' | 'trends' | 'trips' | 'settings')` from `js/navigation.js`. `welcome` is the signed-out landing page. A new screen needs an entry in `screens` there, a `<section hidden>` in `index.html`, and a nav button with `data-screen="<name>"` (top nav, plus the phone tab bar if it's a main destination). The active button gets `aria-current="page"` automatically. Signed-in screens are listed in tab order in `screenOrder`; the slide direction follows it, so add a new main screen there too.
- **Modals:** use `openModal(layer, focusTarget)`, `closeModal(layer)` and `setupModal(layer, closeButton, onClose)` from `js/modal.js`. They handle focus, Esc, backdrop clicks and making the page behind inert. A new modal needs `role="dialog"`, `aria-modal="true"` and `aria-labelledby` on its `.modal` element. On phones every modal becomes a bottom sheet automatically.
- **Errors:** show form errors inline (`.field-error` under the field, `.form-message` for the whole form), never with `alert()`. `confirm()` is still used before destructive actions.
- **Avoid circular imports.** Dependencies flow `main → feature modules → shared modules (data, render, navigation, modal, charts, spread, trip-bands, needs-wants, transaction-row, utils, state)`. Feature modules may import from each other only one way: `ledger → transaction-list → trips → entry-form → auth`, with `transaction-list` used only by `ledger`, `trip-summary` used only by `trips`, and `spread-field` used only by `entry-form`. Nothing later in that chain may import something earlier. `trends` imports no other feature module apart from its own `category-flow` panel; they use `trends-data`, `month-chart`, `needs-wants` and `charts`.
- **Needs and wants:** `categories.kind` is `'need'`, `'want'` or null (not set). Entries store the category name as text, so `js/needs-wants.js` looks the mark up by name; entries in unmarked or removed categories are left out of the split and its percentages entirely. The split stays hidden until at least one category is marked, and until the schema has the column (`state.needsWantsAvailable`).
- Keep modules focused. If a file grows past roughly 150 lines or starts mixing concerns, split it.

## Coding conventions

- Plain modern JavaScript (ES2022) with named exports. Use `const` where possible, and give functions descriptive names, not abbreviations.
- Use the shared helpers rather than rewriting them:
  - `js/utils.js`: `$`/`$$`, `currency`, `signedCurrency` (true minus sign), `entryAmount`, `dateText`, `plural`, `percent`, `escapeHtml`, `optionHtml`, `fillSelect`, `uniqueSorted`.
  - `js/charts.js`: `renderDonut`, `breakdownTotals`, `sortedTotals`, `chartColour`, `chartScale`, `seriesGeometry`, `cumulativeSeries`, `attachChartReadout` (one dot and a tooltip, or several dots via `dotYs` with values shown through `onChange`).
  - `js/transaction-row.js`: `transactionRow(entry, { meta, upcoming })` and `clickedEntryId(event)` for every transaction list.
  - `js/month-chart.js`: `renderMonthChart`, `bindMonthChart` and `sparkline` for anything shown month by month.
  - `storage` in `js/utils.js` for per-device settings (`get`, `set`, `remove`, never throws).
- **Dates:** transaction dates are `YYYY-MM-DD` strings in the user's local time. Use `toDateKey`, `parseDateKey`, `toMonthKey` and `todayKey`. **Never use `toISOString()` for dates.** It converts to UTC and gives the wrong day in the evening in North America. Compare date keys as strings.
- **Future-dated entries** are kept in the ledger list but excluded from charts and breakdowns.
- **Spread entries** (`spread_start` and `spread_end` set) are listed once, on the day they were paid, but counted evenly per day across their range. For any chart, breakdown or Trends figure, start from `countedEntries()` in `js/spread.js`: it turns spread entries into daily shares (marked `isSpreadShare`) and drops anything dated after today. Trip totals and the transaction lists use `state.entries` as they are.
- **HTML strings:** wrap every user-supplied value in `escapeHtml()` before putting it in a template string. That includes descriptions, category names and trip names. IDs from the database are UUIDs and can be used as is.
- **Amounts** come back from Postgres `numeric` as strings, so wrap them in `Number()` before doing maths.
- Show user-facing errors inline: a `.field-error` under the field (set `aria-invalid="true"` on it), or the form's `.form-message` (`#entry-message`, `#auth-message`, `#trip-message`, `#category-message`). Also `console.error` the raw error. The only remaining `alert()` is a failed trip delete, which has no form to show it in.
- Write UI text in plain, friendly sentence case, matching the existing copy.
- Use `storage` from `js/utils.js` instead of `localStorage` directly. Use it only for per-device preferences, never for financial data.

## Styling

**Read [DESIGN.md](DESIGN.md) before any UI change.** It covers the visual direction, colour, type, spacing, components and copy. The rules below are only the mechanics.

- `styles.css` and `cloud.css` are minified onto one line. **Don't reformat them.** Put new or changed rules in `theme-overrides.css`, which is readable and loads last, under a `/* Section */` comment.
- Use the colour variables: `--ink`, `--muted`, `--green`, `--coral`, `--line`, `--cream`, `--mint`, plus the surface tokens `--surface`, `--surface-muted`, `--field-bg` and `--field-border`, which switch with the theme on their own.
- Dark mode is the `body.dark-mode` class, set by `js/preferences.js` from the Light / Dark / System choice. Prefer tokens; add a `body.dark-mode` rule only when a token can't express it. Every element must work at 420px and 700px widths, the existing breakpoints.
- `[hidden] { display: none !important; }` is global, so the `hidden` attribute always wins. Don't fight it with another `!important` display.
- Fixed layers: the phone tab bar is `z-index: 20` and modals are `50`. Anything new that floats must fit between or below these.
- Don't set colours with inline styles that the stylesheet should own. The empty-donut dark-mode bug came from one.

## Database

- `supabase_schema.sql` is the single source of truth and must stay **safe to re-run**: `create table if not exists`, `add column if not exists`, `drop policy if exists` before `create policy`, and `create or replace function`.
- Every table has `user_id` and row level security, with policies limited to `auth.uid() = user_id`. New tables must follow the same pattern. A foreign key to another user-owned table must check ownership in the policy, as `transactions.trip_id` does.
- Schema changes don't apply themselves. After editing the SQL, tell the user to run it in the Supabase SQL Editor. Where practical, make the app degrade gracefully until they do (see `state.tripsAvailable`).
- Supabase returns at most 1,000 rows per request. Any query that can return more must page with `.range()`, like `fetchAllTransactions()`.
- The publishable key in `js/supabase.js` is meant to be public. Never add a `service_role` or secret key anywhere in this repo.

## Dependencies

- Add a CDN script only if it's really needed. Pin an exact version that's at least two weeks old and add an `integrity="sha384-…"` hash with `crossorigin="anonymous"`. To compute the hash:

```bash
curl -sL <url> | openssl dgst -sha384 -binary | openssl base64 -A
```

## Verifying changes

There's no test suite, so check changes by hand:

1. Syntax-check every module: `for f in js/*.js; do node --check "$f"; done`.
2. Serve the app and load it in a browser with the console open. There should be no errors on load.
3. Without signing in, you can still exercise the signed-in UI from the page console: import modules, fill `state`, call `setSignedInLayout(true)` and then `showScreen('ledger')` (both from `/js/navigation.js`). Renderers skip hidden screens, so `renderAll()` alone won't draw a screen that isn't showing. For example: `const { state } = await import('/js/state.js')`. Check every screen and modal in light and dark mode, at desktop and phone width (375px), and make sure nothing scrolls sideways.
4. Check keyboard use for anything interactive: Tab reaches it with a visible focus outline, Esc closes modals and focus returns to where it was.
5. Testing that needs real data requires signing in to the user's Supabase project. Ask the user to do that. Never enter or guess their credentials.

Tell the user plainly what you verified and what you couldn't, such as anything that needed a signed-in account or an un-run schema change.

## Git workflow

- Commit only when the user asks. The history has many experiments that were committed and later reverted on `main`. For anything exploratory or multi-step, suggest a branch first.
- One logical change per commit, with an imperative summary line under about 60 characters and a bulleted body for multi-part changes.
- Don't rewrite pushed history, and don't push unless asked.
- The user sometimes commits while an agent is working. Check `git status` and `git log` before large edits, and build on any new commits rather than overwriting them.
