# Ledgerly

A personal income and expense tracker. It's a static site (plain HTML, CSS and JavaScript, no build step) backed by [Supabase](https://supabase.com) for sign-in and storage.

## Features

- **Welcome page** for signed-out visitors, with sign-in and create-account.
- **Ledger:** your net change over 1D, 7D, 30D, YTD, 1Y or all time, with a chart you can hover, touch or arrow through for exact values. Expense and income breakdowns for the same period, and a transaction list grouped by day, with upcoming entries kept separate. Filter the list by category and by date (this month, last month, this year, last year or a custom range) to see the matching entries and their totals.
- **Trends:** your average saved per month and savings rate over 6M, 12M, YTD or all time; income vs spending bars for each month; and which spending categories changed most last month, each with a sparkline and a tap-through monthly chart. An "Exclude trips" switch keeps one-off travel from skewing the picture.
- **Quick entry:** a large amount field that accepts sums such as `52.50 / 2` or `3 × 12.99`, with inline validation.
- **Spread entries:** count one payment evenly across a date range, like a ski pass over the season. The ledger still lists it on the day you paid; charts, breakdowns and Trends count a share each day.
- **Needs and wants:** mark each category as a need or a want in Settings to see your spending split in the Ledger's expense breakdown and as an average month in Trends.
- **Trips:** group expenses into a trip to see its total cost and a breakdown by category, plus what all your trips cost over 6M, 12M, YTD or all time and their share of your spending.
- **Settings:** your account and sign-out, a Light / Dark / System theme, optional income smoothing and trip shading on the net change chart, and private categories you can rename or remove.
- Works on phones, with a bottom tab bar and bottom-sheet forms, and with the keyboard throughout.
- Opens straight to your Ledger when you're signed in, filling in figures as they load.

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
| `AGENTS.md` | Guidelines for anyone (people or AI agents) working on the code: architecture, conventions, verifying changes |
| `DESIGN.md` | Visual direction, colour, typography, components, writing and accessibility |
| `ROADMAP.md` | Planned features and things to look after |

### Scripts (`js/`)

`main.js` starts each part of the app. Modules change the shared `state` object and then call `renderAll()`, which runs every registered screen renderer; renderers for hidden screens skip themselves.

| Module | Purpose |
| --- | --- |
| `main.js` | Entry point; initialises every module |
| `state.js` | Shared app state and constants |
| `render.js` | Renderer registry: `onRender()` and `renderAll()` |
| `supabase.js` | Supabase client and keys |
| `data.js` | Every database read and write |
| `auth.js` | Sign-in, sign-up, password reset, sign-out, session changes |
| `navigation.js` | Switching between the welcome, Ledger, Trends, Trips and Settings screens, with slide-in and loading states |
| `ledger.js` | Net change hero and chart, period breakdowns |
| `trip-bands.js` | Grey bands on the net change chart for the days you were on a trip |
| `transaction-list.js` | Ledger: date-grouped transaction list with category and date filters |
| `trends.js` | Trends screen: average saved, monthly bars, what's changing, category sheet |
| `category-flow.js` | Trends: one category's running income, spending and net over time |
| `trends-data.js` | Trends calculations: month ranges, monthly totals, savings, needs and wants, category changes and category over time |
| `month-chart.js` | Monthly bar chart (click to select a month), its readout, and sparklines |
| `trips.js` | Trips list, detail with category bars, and the new/edit trip modal |
| `trip-summary.js` | Trips: total trip cost over 6M, 12M, YTD or all time |
| `categories.js` | Tap-to-edit category list on the Settings screen |
| `app-version.js` | Latest commit id and date on `main` (from GitHub), shown in Settings |
| `preferences.js` | Theme (light, dark or system), breakdown chart style, income smoothing and trip shading, stored per device |
| `entry-form.js` | Add/edit transaction modal |
| `spread-field.js` | The entry form's "Spread over a date range" switch and dates |
| `needs-wants.js` | Splits spending by each category's need or want mark, and draws the split bar |
| `spread.js` | Splits spread entries into daily shares; `countedEntries()` is what charts and totals count |
| `calculator.js` | Amount field arithmetic |
| `charts.js` | Donut, line chart and chart readout helpers |
| `transaction-row.js` | Shared transaction row markup |
| `modal.js` | Accessible modals: focus, Esc, inert background |
| `utils.js` | Dates, currency, HTML escaping, select helpers, safe `storage` |
