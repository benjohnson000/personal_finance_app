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
3. Put your project URL and publishable key at the top of [`app.js`](app.js). The publishable key is meant to be public; the database access rules in the schema keep each person's data private.
4. Serve the folder with any static web server, for example `npx serve .`, and open it in a browser.

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Page markup for every screen and modal |
| `app.js` | All app logic: data loading, charts, forms |
| `styles.css`, `cloud.css`, `theme-overrides.css` | Base styles, signed-in app styles, and later overrides (including dark mode) |
| `supabase_schema.sql` | Tables, indexes, trigger and access rules |
