# Ledgerly design guidelines

How Ledgerly should look, read and feel. Follow this for any UI change. Code conventions are in [AGENTS.md](AGENTS.md).

## Direction

Ledgerly aims for the calm, premium feel of modern Canadian consumer-finance apps such as Wealthsimple. We borrow the **qualities**, not the brand: never copy another company's logo, illustrations, proprietary fonts, exact colours or copy.

The qualities we're after:

- **Calm.** Mostly neutral surfaces, one accent colour, nothing shouting. Money is stressful; the interface shouldn't be.
- **Editorial.** A refined serif for headlines and the numbers that matter, paired with a clean sans-serif for everything else. It should feel more like a well-set magazine than a dashboard.
- **Generous space.** Let content breathe. When unsure, add space rather than another border or colour.
- **Numbers first.** The amount is the hero of every view: big, clear and easy to scan.
- **Plain language.** Friendly, short and human. No jargon, no exclamation marks.
- **Restraint.** Every element earns its place. Remove before you add.

## Colour

Colours are CSS variables. The core palette is on `:root` in `styles.css` and redefined for dark mode on `body.dark-mode` in `cloud.css`; the surface and field tokens are in `theme-overrides.css`. Always use the variables, never raw hex, for anything that changes between themes.

The theme is Light, Dark or System (the default, following the device). `js/preferences.js` resolves it and toggles `body.dark-mode`, so CSS only ever needs that one class.

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `--cream` | `#f7f8f4` | `#101712` | Page background. A warm off-white, never pure white. |
| `--ink` | `#14231d` | `#edf5ef` | Primary text, primary buttons, hero cards. A deep green-black, never pure `#000`. |
| `--muted` | `#718078` | `#a8b8ad` | Secondary text, labels, captions, inactive controls. |
| `--line` | `#e6eae5` | `#304037` | Hairline borders and dividers. |
| `--green` | `#2c8b57` | `#74ca91` | The single accent: links, text buttons, income, positive change, toggles. |
| `--coral` | `#ee8069` | `#f28c78` | Expenses where they need emphasis, destructive actions, negative change. |
| `--mint` | `#d9f5d3` | — | Soft positive tint for highlights. Use sparingly. |
| `--surface` | `#fff` | `#17221c` | Panels, modals, the tab bar. Cards sit on this above the cream page. |
| `--surface-muted` | `#edf0ec` | `#26342c` | Segmented-control tracks, the current nav link, row hover, bar tracks. |
| `--field-bg` / `--field-border` | `#fff` / `#dce3dd` | `#101712` / `#3b4c42` | Text inputs and selects. |

Rules:

- **About 90% neutral.** Accent colours mark meaning (income, actions, change), not decoration. Never fill a large area with green or coral.
- **Colour follows meaning, not direction.** Green means good for the user and coral means bad. Expenses going *up* is bad, so it's coral, even though the number rose.
- **Don't rely on colour alone.** Pair it with a sign (`+` / `−`), a label or a position, so the meaning is clear in greyscale and to colour-blind users.
- **Contrast:** body text must meet WCAG AA (4.5:1) against its background. `--muted` on `--cream` is close to the limit, so don't put it on tinted surfaces.
- **The dark hero card** (`.hero-card`) uses `--ink` as its background (`#0a100c` in dark mode), `#adc0b5` for secondary text, white for the headline figure and a bright green (`#8ee287`) for the chart line. Keep one hero card per screen at most.

### Chart palette

Category donuts cycle through this fixed order (`js/charts.js`). The order matters: the largest category always gets the deepest green.

`#4b9b68` · `#aadf8d` · `#f2b05d` · `#ee8069` · `#8fa7d6` · `#b58ac7` · `#89c8c2`

- On the dark hero card, lines are bright green (`#8ee287`) with an area fill in the same colour at about 13% alpha (`…22`). If an expense series returns, use coral (`#ee8069`) the same way.
- Bars (`.bar-row`) use the palette in the same order as the donuts.
- Empty chart states use the neutral `#edf0ec` (dark: `#26342c`) and must come from the stylesheet, never an inline style.

## Typography

Two typefaces, both free on Google Fonts and already loaded in `index.html`:

- **Fraunces** (serif, weight 600) is the display face: the brand wordmark, page titles (`h1`), panel titles (`h2`), and large hero figures where the number is the headline.
- **DM Sans** (400 / 500 / 600 / 700) is the text face for everything else: body copy, labels, buttons, tables and amounts in lists.

Don't add more typefaces or weights. If a design seems to need a third font, it needs better hierarchy instead.

| Role | Font | Size (desktop / ≤700px) | Weight | Tracking | Notes |
| --- | --- | --- | --- | --- | --- |
| Wordmark | Fraunces | 26px / 22px at ≤420px | 700 | -1.3px | Lowercase `ledgerly` with a green full stop. |
| Page title (`h1`) | Fraunces | 34px / 28px | 600 | -0.7px | One per screen. |
| Modal title | Fraunces | 27px | 600 | -0.7px | |
| Panel title (`h2`) | Fraunces | 20–21px | 600 | -0.7px | |
| Welcome title | Fraunces | 52px / 38px (34px at ≤420px) | 600 | -1.4px | Signed-out landing page only. |
| Hero figure | Fraunces | 44px / 36px | 600 | -1.2px | The net change; trip totals use 36px / 30px. |
| Amount input | Fraunces | 46px | 600 | -1px | Centred in the entry form, with a 30px muted `$`. |
| Eyebrow | DM Sans | 10px | 700 | 1.2px, uppercase | Short label above a title, e.g. `NET CHANGE · LAST 30 DAYS`. |
| Group heading | DM Sans | 11px | 700 | 0.6px, uppercase | Date groups in the transaction list (`TODAY`, `FRI, NOV 13`). |
| Body | DM Sans | 14px | 400 | 0 | Line height about 1.5 for paragraphs. |
| List row | DM Sans | 14px title (600), 12px meta | 400–700; 700 for amounts | 0 | Two lines, each truncated with an ellipsis. |
| Label, button | DM Sans | 12–13px | 600–700 | 0 | |
| Caption, hint, axis | DM Sans | 11px | 400–700 | 0 to 0.5px | |

Rules:

- **Tighten big type, loosen small caps.** Large serif headings get negative letter spacing; small uppercase eyebrows get positive tracking.
- **Write titles in sentence case** ("Expense breakdown", not "Expense Breakdown"). Only eyebrows are uppercase, and that's done in markup today. Prefer `text-transform: uppercase` for new ones.
- **Use tabular figures for money** (`font-variant-numeric: tabular-nums`) in tables, lists and anything that updates, so digits line up and don't jitter.
- **Use weight for hierarchy before size or colour.** One bold element per row is plenty.

## Layout and spacing

- **Form fields on touch screens:** text inputs and selects are 16px (the last rule in `theme-overrides.css`). Anything smaller makes iOS zoom the page when a field is focused. Keep it that way for new fields.
- **Page:** `.shell` is max 1180px wide and centred, with padding `28px 32px 60px` on desktop and `20px 16px 40px` on phones. When signed in on phones, the bottom padding grows to 120px so the floating tab bar never covers content.
- **Spacing rhythm:** use multiples of 4px. The common steps are 4, 8, 12, 16, 18, 24, 32 and 48–64px. Use 17–18px for the gap between cards and about 25px for padding inside a card. Screens start 54px below the top bar on desktop and 32px on phones (the welcome page uses 72px / 40px).
- **Grids:** two-column card grids (`.content-grid`) collapse to one column at 700px or less.
- **Breakpoints:** `700px` (phones) and `420px` (small phones). Design for 375px wide first and make sure nothing scrolls sideways, apart from intentionally scrollable tables.
- **Alignment:** amounts are right-aligned. Labels and descriptions are left-aligned. Lists use two-line rows rather than tables with column headers.
- **Screen layouts:** Ledger stacks the hero card, a two-column breakdown grid and the transactions panel. Trends stacks the average-saved hero (with average income and average spending under the figure), the monthly bars panel, needs and wants (once a category is marked), the change list and the category over time chart, with "Exclude trips" in the page heading. Trips starts with a "Total trip cost" hero (the Trends hero's look and 6M / 12M / YTD / All pills; trip expenses by the day they were paid, up to today, with their share of all spending), hidden until there's a trip, then a list beside a detail panel (1 : 2). Settings is a two-column grid with Account and Theme on the left and Categories on the right. All collapse to one column on phones.

## Surfaces and shape

| Element | Radius | Border | Shadow |
| --- | --- | --- | --- |
| Hero card | 20–22px | none | none |
| Panel or card | 18px | 1px `--line` | none |
| Modal | 20px (22px top corners as a phone sheet) | none | `0 18px 60px #0004` |
| Phone tab bar | 24px | 1px `--line` | `0 10px 30px #14231d1f`, the only other shadow, because it floats over content |
| List row button (e.g. trip) | 12px | 1px `--line` | none; selected state uses an inset 3px `--green` bar |
| Input, select | 8–9px | 1px `--field-border` | none |
| Buttons, pills, toggles | 100px (fully round) | — | none |
| Dots and avatar | 50% | — | none |

Separate content with whitespace first, then hairline borders. Avoid stacked borders, nested cards and heavy shadows. Cards should look like paper laid on the page, not tiles floating above it.

## Components

- **Primary button** (`.add-button`, `.save`): a fully round pill, `--ink` fill with white text (`.save` uses `--green`, with dark text in dark mode, where the green is too bright for white), DM Sans 600 at 13–14px, about 13px × 19px of padding. Use one per view. In modals it spans the full width.
- **Secondary button** (`.secondary-button`): a fully round pill with a 1px `--line` border, transparent fill and `--ink` text, at least 42px tall. Use beside a primary button, or alone for "Sign out" and "Show more".
- **Text button** (`.text-button`): no background, `--green`, 12px, weight 700, at least 40px tall through padding. Add `.danger` for destructive actions and `.muted` for "Cancel".
- **Destructive action:** a `.text-button.danger` in `--coral`, always behind a `confirm()`, and never the most prominent control.
- **Navigation:** on desktop, pill-shaped `.nav-link`s in the top bar; the current one has a `--surface-muted` fill. On phones (700px or less) they're replaced by a floating bottom tab bar (`.tab-bar`): Ledger, Trends, a raised add button in the centre, Trips and Settings. Every nav button carries `data-screen`, and the current one gets `aria-current="page"`. The avatar opens Settings, which holds the account section and Sign out.
- **Hero card** (`.hero-card`): the eyebrow label ("NET CHANGE · LAST 30 DAYS") sits above a 44px Fraunces figure (36px on phones). The period pills live inside the card, top right on desktop and full width under the figure on phones. Use one per screen at most.
- **Segmented control** (`.segmented`): a `--surface-muted` track with fully round segments; the selected segment is a raised `--surface` pill. Build it from real radio inputs that are visually hidden, so it works with the keyboard. Used for Expense/Income, Light/Dark/System and Pie charts/Bars. The hero's period pills are the dark-card version, with `aria-pressed`.
- **Toggle** (`.theme-toggle`): a 39 × 22px track that turns `--green` when on, with a 0.2s knob slide. Use for on/off settings, never checkboxes.
- **Inputs:** a label above each field (12px, weight 700), a full-width field and an optional hint below it (`.field-hint`, 11px, `--muted`). Never use placeholder text as the only label. Show problems in a `.field-error` under the field (coral, 12px) and set `aria-invalid="true"` on the field.
- **Amount field:** the hero of the entry form: centred, Fraunces 46px on every screen (its rule uses the field's id so the 16px no-zoom rule can't shrink it on phones), with a muted `$` and a 2px underline that turns green on focus and coral on error.
- **Entry form layout:** Description, then Category and Date side by side (`.form-row`, stacking only below 340px), then Trip when there are trips. Selects and date fields in modals are 46px tall with `appearance: none`, so iOS draws them like the text fields; selects get a drawn chevron in `--muted`. On phones the sheet's height uses `dvh` so Safari's toolbar never hides the Save button.
- **Transaction row** (`.entry-row`, from `transactionRow()`): the whole row is one button that opens the entry. Description on top (14px, 600), then a muted meta line ("Category · trip"), with the amount on the right. The trip name gets a small inline SVG plane (`.trip-icon`) filled with `currentColor`. Never use emoji or symbol characters such as ✈ for icons: iPhones draw them as colour emoji. Both lines truncate with an ellipsis rather than wrapping. Show income as `+$1,234.56` in `--green` and expenses as `−$12.34` in `--ink` (use the real minus sign `−`, not a hyphen); amounts never wrap.
- **Spread entries:** the entry form has a "Spread over a date range" toggle under Date. Under it, a "Use the 14 days up to this date" text button turns spreading on and fills From with 13 days before the entry's date and To with that date, for a two-week paycheque. Turning it on shows From and To dates side by side (From starts as the entry's date) and a hint such as "About $8.09 a day over 136 days. Your ledger still lists it on the date above." In lists, the row's meta line adds "Spread Nov 28, 2026 – Apr 12, 2027" (years only when the range spans years or isn't this year).
- **Transaction filters:** Category and Date selects sit side by side at the right of the Transactions heading (a two-column row under the title on phones). Date offers All dates, This month, Last month, This year, Last year and Custom range; Custom range shows From and To date fields below, starting at this month so far. When any filter is on, a muted line above the list sums the matches ("3 entries · In $2,650.00 · Out $1,930.00"), leaving upcoming entries out of the totals. An end date before the start date gets a `.field-error`.
- **Date groups:** the ledger groups rows under small uppercase headings: "Upcoming" first (muted, with "not counted in totals yet"), then "Today", "Yesterday", then "Fri, Nov 13". Add the year only for earlier years.
- **Donut and legend:** a 147px ring with a 103px hole, the total in the centre, and the legend on the right with a colour dot, name, then amount and a muted percent pushed right. On phones the legend stacks under the donut.
- **Bar list** (`.bar-row`): for small category breakdowns (trips): name and amount on one line, a 6px rounded bar beneath in the chart palette.
- **Monthly bars** (`renderMonthChart()` in `js/month-chart.js`): HTML/CSS bars rather than SVG, so the net dots stay round. Income is `--green`, spending `--coral`, side by side; the month's net is a small `--ink` dot with a `--surface` ring. The current month is faded to 40% and labelled "so far". A readout line above the chart shows the clicked, tapped or arrow-key month (it stays selected until you tap it again; text selection and the tap highlight are turned off on the chart) ("October 2026 · In $5,300.00 · Out $4,120.00 · Saved $1,180.00"), defaulting to the last complete month. Labels thin out to about 12; add a two-digit year only when the range spans years.
- **Change list** (`.change-row`): grouped under small "Income" and "Spending" headings (a group with nothing in it is left out). One button per category with its name and "Usually $X", a muted 12-month sparkline, then last month's amount with a change badge. The badge follows meaning: spending up is coral and down is green, income the other way round, within 1% is "About usual". Sort by the biggest change in dollars. Tapping a row opens a bottom sheet with that category's monthly bars.
- **Needs and wants** (`needsWantsHtml()` in `js/needs-wants.js`): a 10px stacked bar split into Needs (`#4b9b68`) and Wants (`#f2b05d`), with a one-line legend under it: dot, muted label, bold amount and muted percent. It sits under the Ledger's "Expense breakdown" title for the selected period, and in its own Trends panel as an average complete month ("$2,326.00 / month"). Wants aren't coral: a want isn't bad, just optional. Hidden until at least one category is marked. In Settings, a marked category shows a small dot and "Need" or "Want" after its name, and editing a category adds a Need / Want / Not set segmented control.
- **Category over time** (`js/category-flow.js`, bottom of Trends): a line chart on a normal panel with a category picker in the heading. Running totals day by day over the Trends range: In (`--green`), Out (`--coral`) and Net (`--ink`, slightly thicker), with a dashed zero line and no area fill. A line with nothing in it (e.g. In for an expense-only category) is hidden along with its legend item. Values show in a readout line above the chart, like the monthly bars: the range totals by default ("Since Dec 1, 2025 · In … · Out … · Net …"), or the running totals at the hovered or arrow-key day ("By Jul 11, 2026 · …"). The picker defaults to the category with the most money through it, and the choice is remembered on the device.
- **Line chart:** draw in a 600×160 SVG viewBox, with a 3px round-capped line, a soft area fill and a dashed zero line at about 45% opacity. Show start and end dates only, and no gridlines. Exact values come from the hover, touch and arrow-key readout (`attachChartReadout()`): a guide line, a dot and a small white tooltip with the date and value. With "Show trips on the chart" on in Settings (off by default), the net change chart shades trip days with a grey band (`#adc0b5` at 20%) clipped to the area fill under the line, never above it, and the tooltip adds the trip's name.
- **Modals:** a centred 440px card on desktop and a bottom sheet with a grab handle on phones. Always open them through `js/modal.js` for focus handling and Esc.
- **Empty state:** one calm sentence in `--muted` at 14px that says what to do next ("No entries yet. Add your first transaction to get started."). Don't use illustrations or emoji.
- **Status messages:** inline text in the form (`.form-message`, `role="status"`), never toasts or `alert()`.

## Motion

Keep motion minimal and purposeful: 150–250ms ease for state changes such as toggles, hover and selection. The two larger movements are the phone bottom sheet sliding up (250ms ease-out) and screens sliding in by 28px from the side they sit on in the tab order (220ms ease-out). Don't animate on page load, bounce or make things decorative. Respect `prefers-reduced-motion` for anything longer than a simple fade; the sheet, screen-slide and segment transitions already switch off.

**Loading:** while data loads, figures, charts and lists fade to invisible (`main[aria-busy="true"]`) and fade back in when it arrives. Don't show placeholder zeros or "No entries" before data has loaded, and don't add spinners for loads this short.

## Writing and formatting

- **Voice:** warm, direct and brief, in second person ("your ledger"). Explain consequences before destructive actions ("Its expenses stay in your ledger…").
- **Spelling:** Canadian (cheque, colour, labelled). Currency is CAD, formatted with `Intl` `en-CA` (`$1,234.56`). Don't write "CAD" unless it's ambiguous.
- **Dates:** in the ledger, rows sit under day headings ("Today", "Yesterday", "Fri, Nov 13", adding the year only for earlier years). Elsewhere use `Nov 15, 2026` (row meta lines, trip dates, the chart readout). Chart axis labels drop the year unless the range spans years. Spell months out in pickers (`November 2026`).
- **Periods:** short pill labels (`1D`, `7D`, `30D`, `YTD`, `1Y`, `All`), spelled out in eyebrows (`LAST 30 DAYS`, `YEAR TO DATE`).
- **Numbers:** always show two decimals for money, round percentages to whole numbers in legends and bars, and use one decimal for change figures (`+12.4%`). Totals that can go either way show their sign (`+$2,327.00`, `−$90.00`); use `signedCurrency()` and `entryAmount()` from `js/utils.js`.
- **Buttons** are verbs ("Add entry", "Save changes"). **Titles** are nouns ("Your ledger").

## Accessibility

- Every interactive element must be a real `<button>`, `<a>`, `<input>` or `<select>`, with an accessible name (visible text or `aria-label`).
- Keep a visible keyboard focus state. A global `:focus-visible` outline (2px `--green`, 2px offset) is in `theme-overrides.css`; don't remove it with `outline: none` unless you give the control another visible focus style.
- Modals must move focus in, return it on close, close on Esc and make the page behind inert. `js/modal.js` does all of this.
- Tap targets should be at least 40px tall on phones, using padding rather than larger text.
- Charts need a text equivalent nearby (a total, legend or table) and an `aria-label` on the chart container. Interactive charts should be focusable and readable with the arrow keys, announcing values through an `aria-live` region, as the net change chart does.

## Dark mode

Every new component must be checked in both themes. Use the surface tokens (`--surface`, `--surface-muted`, `--field-bg`, `--field-border`), which switch automatically. Brighten accents rather than reusing the light-mode hex values, and keep text contrast at AA. Where a token isn't enough, put dark overrides next to the light rule in `theme-overrides.css`, as `body.dark-mode .thing { … }`. Check the System theme too, by switching your device's appearance.

## Known gaps

These are where the current UI falls short of these guidelines. Fix them when you touch the relevant code:

- **Hard-coded hex values** remain in the older minified CSS (hero card greys, chart colours, `#fff` cards). New rules should use the tokens; move old ones over when you touch them.
- **Leftover prototype styles.** Old rules in `styles.css` and `cloud.css` (`.balance-card`, `.metrics`, `.mini-chart`, `.line-chart`, `.transaction`, `.table-head`, `.welcome`, `.category-form`) aren't used by the current markup.
