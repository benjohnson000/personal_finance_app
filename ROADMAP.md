# Ledgerly roadmap

Ideas for where Ledgerly goes next, and things to look after along the way. It's a working list, not a commitment: reorder it as priorities change, and move items into a branch when you start on them. See [AGENTS.md](AGENTS.md) for how to build things and [DESIGN.md](DESIGN.md) for how they should look.

## Next up

1. **Installable app (PWA).**
2. **Recurring entries.**

## Features

### 1. Installable app (PWA)

Make Ledgerly behave like an app on a phone. It's used on an iPhone with a tab bar, so this would be noticed every day.

- A web manifest with name, colours and icons, so it can be added to the home screen and launches full screen without browser chrome.
- A service worker that caches the app's own files (HTML, CSS, JS, fonts), so it opens instantly and still loads with a poor connection. Financial data keeps coming from Supabase; don't cache it offline without thinking through sign-out and privacy.
- **Size:** small. No new libraries.

### 2. Recurring entries

Set an entry up once ("Paycheque, $2,650, every 2 weeks" or "Rent, $1,850, monthly on the 1st") and let the app add it.

- Needs a new `recurring_entries` table: amount, type, category, description, optional trip, frequency, next date and end date, with the usual `user_id` access rules.
- Upcoming occurrences can appear in the Ledger's existing "Upcoming" group, then become real entries when their date arrives.
- Makes Trends more accurate, because regular income and bills are never forgotten.
- **Size:** medium. Schema change, so remember to run the SQL in Supabase.

### 3. Monthly budgets per category

"Food: $500 a month", with a slim progress bar on the Ledger and a plain note such as "$120 left, 9 days to go".

- Builds on the "Usually $X" figure Trends already calculates, which could suggest a starting budget.
- Natural home for the parked "this month so far" idea.
- Use colour by meaning: green while on track, coral once over.
- **Size:** medium. Needs a `budgets` table.

### 4. Search

A search box on the transaction list that matches descriptions, categories, trips and amounts ("that $89 thing in September").

- Can run entirely in the browser on the entries already loaded.
- **Size:** small.

### 5. Export, then import

- **Export first:** download all entries, categories and trips as CSV. It's simple, gives you a personal backup, and keeps you in control of your data.
- **Import later:** read a bank's CSV export, map its columns, catch duplicates and preview before saving. It's the biggest time-saver if typing every entry gets tedious, but harder, because every bank's format differs.
- **Size:** export small, import medium to large.

### 6. Trip currencies

Trips like "Lisbon 2026" mean spending in another currency.

- Record the original amount and currency, plus the CAD amount actually charged, so trip totals match your bank statement.
- Keep CAD as the amount used everywhere else, so totals and Trends don't change.
- **Size:** medium. New columns on `transactions`.

### Later or maybe

- **"This month so far" on Trends:** spending to date against a typical month at the same point. Left out for now; budgets may cover it better.
- **Year in review:** totals, biggest categories and best months for a calendar year.
- **Receipt photos:** attach an image to an entry using Supabase Storage.
- **Account balances and net worth:** a much bigger step, from tracking cash flow to tracking what you own.

## Things to look after

### Quality

- **Tests for the maths.** `js/trends-data.js` and `js/calculator.js` contain no page code, so they can be tested with Node's built-in test runner (`node --test`), still with no npm. These are the parts where a silent mistake would show wrong numbers.
- **Failed saves.** If the connection drops mid-save, you get an error and have to retype. Keep the form open with your input, and offer a retry.

### Data

- **Categories are stored as plain text on each entry.** Renaming "Food" leaves older entries under "Food" and new ones under the new name, which splits history in Trends. Either offer "also rename past entries" or move to category IDs.
- **Scale.** The app loads every transaction on each visit. That's fine for years of personal use. If it ever gets slow, calculate Trends totals in the database (a view or function) instead.

### Privacy and security

- **Account deletion and data export.** For a finance app, people should be able to download their data and permanently delete their account. It's good practice, and expected under Canadian privacy law (PIPEDA) if anyone else ever uses it.
- **Supabase sign-in settings:** require email confirmation, set a sensible minimum password length, and consider two-factor sign-in. These are dashboard settings, not code.

### Hosting

- If it isn't deployed yet, GitHub Pages or Netlify suit a static site like this.
- Add the live address to Supabase's allowed redirect URLs, so sign-up confirmation and password-reset emails link to the right place.

### Housekeeping

- Remove the unused older CSS rules listed under "Known gaps" in [DESIGN.md](DESIGN.md).
- Split `js/ledger.js`, which is past the size limit in AGENTS.md. Moving the net change chart into its own module would do it.
- Keep using branches for experiments, rather than committing and reverting on `main`.
