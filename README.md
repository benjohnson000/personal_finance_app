# Ledgerly

A personal income and expense tracker. It's a static site (plain HTML, CSS and JavaScript, no build step) backed by [Supabase](https://supabase.com) for sign-in and storage.

## Features

- Log income and expenses. The amount field accepts simple sums such as `52.50 / 2` or `3 × 12.99`.
- Ledger: net cash flow chart and expense/income breakdowns over 1D, 7D, 30D, YTD, 1YR or all time.
- Trends: 12-month income and expense chart, monthly breakdowns, and per-category monthly averages.
- Trips: group expenses into a trip to see its total cost.
- Private categories per account, dark mode, and optional income smoothing on the cash flow chart.

## Setup

1. Create a Supabase project.
2. In the SQL Editor, run [`supabase_schema.sql`](supabase_schema.sql). It is safe to re-run after pulling changes.
3. Put your project URL and publishable key in [`js/supabase.js`](js/supabase.js). The publishable key is meant to be public; the database access rules in the schema keep each person's data private.
4. Serve the folder with any static web server, for example `npx serve .` or `python -m http.server`, and open it in a browser. The scripts are ES modules, so opening `index.html` directly from disk won't work.

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Page markup for every screen and modal |
| `styles.css`, `cloud.css`, `theme-overrides.css` | Base styles, signed-in app styles, and later overrides (including dark mode) |
| `supabase_schema.sql` | Tables, indexes, trigger and access rules |
| `AGENTS.md` | Guidelines for working on the code |
| `DESIGN.md` | Visual style, typography and UI guidelines |

### Scripts (`js/`)

`main.js` starts each part of the app. Modules change the shared `state` object and then call `renderAll()`, which runs every registered screen renderer; renderers for hidden screens skip themselves.

| Module | Purpose |
| --- | --- |
| `main.js` | Entry point; initialises every module |
| `state.js` | Shared app state and constants |
| `render.js` | Renderer registry: `onRender()` and `renderAll()` |
| `supabase.js` | Supabase client and keys |
| `data.js` | Every database read and write |
| `auth.js` | Sign-in, sign-up, password reset, session changes |
| `navigation.js` | Switching between Ledger, Trends, Trips and Settings |
| `ledger.js` | Transaction list, period breakdowns, net cash flow chart |
| `trends.js` | 12-month chart, monthly donuts, category averages |
| `trips.js` | Trips list and detail |
| `categories.js` | Category list on the Settings screen |
| `preferences.js` | Dark mode and income smoothing (stored per device) |
| `entry-form.js` | Add/edit transaction modal |
| `calculator.js` | Amount field arithmetic |
| `charts.js` | Donut and SVG line chart helpers |
| `transaction-row.js` | Shared transaction row markup |
| `modal.js` | Open/close helpers for modals |
| `utils.js` | Dates, currency, HTML escaping, select helpers |
