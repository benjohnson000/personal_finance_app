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

Colours are CSS variables on `:root` in `styles.css`, redefined for dark mode on `body.dark-mode` in `cloud.css`. Always use the variables, never raw hex, for anything that changes between themes.

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `--cream` | `#f7f8f4` | `#101712` | Page background. A warm off-white, never pure white. |
| `--ink` | `#14231d` | `#edf5ef` | Primary text, primary buttons, hero cards. A deep green-black, never pure `#000`. |
| `--muted` | `#718078` | `#a8b8ad` | Secondary text, labels, captions, inactive controls. |
| `--line` | `#e6eae5` | `#304037` | Hairline borders and dividers. |
| `--green` | `#2c8b57` | `#74ca91` | The single accent: links, text buttons, income, positive change, toggles. |
| `--coral` | `#ee8069` | `#f28c78` | Expenses where they need emphasis, destructive actions, negative change. |
| `--mint` | `#d9f5d3` | — | Soft positive tint for highlights. Use sparingly. |
| Card surface | `#fff` | — | Panels and modals sit on white above the cream page. |

Rules:

- **About 90% neutral.** Accent colours mark meaning (income, actions, change), not decoration. Never fill a large area with green or coral.
- **Colour follows meaning, not direction.** Green means good for the user and coral means bad. Expenses going *up* is bad, so it's coral, even though the number rose.
- **Don't rely on colour alone.** Pair it with a sign (`+` / `−`), a label or a position, so the meaning is clear in greyscale and to colour-blind users.
- **Contrast:** body text must meet WCAG AA (4.5:1) against its background. `--muted` on `--cream` is close to the limit, so don't put it on tinted surfaces.
- **The dark hero card** (`.cash-flow-card`) uses `--ink` as its background, `#adc0b5` for secondary text, and a bright green (`#8ee287` / `#9be48e`) for the line and headline figure. Keep one hero card per screen at most.

### Chart palette

Category donuts cycle through this fixed order (`js/charts.js`). The order matters: the largest category always gets the deepest green.

`#4b9b68` · `#aadf8d` · `#f2b05d` · `#ee8069` · `#8fa7d6` · `#b58ac7` · `#89c8c2`

- Income lines are green (`#8ee287`) and expense lines coral (`#ee8069`). Area fills use the same colour at about 13% alpha (`…22`).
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
| Hero figure | Fraunces or DM Sans 700 | 36–40px / 30px | 600–700 | -0.7 to -1.8px | Totals and balances. |
| Eyebrow | DM Sans | 10px | 700 | 1.2px, uppercase | Short label above a title, e.g. `CASH FLOW`, `LAST 30 DAYS`. |
| Body | DM Sans | 14px | 400 | 0 | Line height about 1.5 for paragraphs. |
| Table and list text | DM Sans | 13–14px | 400; 700 for amounts | 0 | |
| Label, button | DM Sans | 12–13px | 600–700 | 0 | |
| Caption, hint, axis | DM Sans | 11px | 400–700 | 0 to 0.5px | |

Rules:

- **Tighten big type, loosen small caps.** Large serif headings get negative letter spacing; small uppercase eyebrows get positive tracking.
- **Write titles in sentence case** ("Expense breakdown", not "Expense Breakdown"). Only eyebrows are uppercase, and that's done in markup today. Prefer `text-transform: uppercase` for new ones.
- **Use tabular figures for money** (`font-variant-numeric: tabular-nums`) in tables, lists and anything that updates, so digits line up and don't jitter.
- **Use weight for hierarchy before size or colour.** One bold element per row is plenty.

## Layout and spacing

- **Page:** `.shell` is max 1180px wide and centred, with padding `28px 32px 60px` on desktop and `20px 16px 40px` on phones.
- **Spacing rhythm:** use multiples of 4px. The common steps are 4, 8, 12, 16, 18, 24, 32 and 48–64px. Use 17–18px for the gap between cards and about 25px for padding inside a card. Use 54–62px of space above a screen's title.
- **Grids:** two-column card grids (`.content-grid`) collapse to one column at 700px or less.
- **Breakpoints:** `700px` (phones) and `420px` (small phones). Design for 375px wide first and make sure nothing scrolls sideways, apart from intentionally scrollable tables.
- **Alignment:** amounts are right-aligned. Labels and descriptions are left-aligned. Column headers match their column's alignment.

## Surfaces and shape

| Element | Radius | Border | Shadow |
| --- | --- | --- | --- |
| Hero card | 20–22px | none | none |
| Panel or card | 18px | 1px `--line` | none |
| Modal | 20px | none | `0 18px 60px #0004` (the only drop shadow) |
| List row button (e.g. trip) | 12px | 1px `--line` | none; selected state uses an inset 3px `--green` bar |
| Input, select | 8–9px | 1px `#dce3dd` | none |
| Buttons, pills, toggles | 100px (fully round) | — | none |
| Dots and avatar | 50% | — | none |

Separate content with whitespace first, then hairline borders. Avoid stacked borders, nested cards and heavy shadows. Cards should look like paper laid on the page, not tiles floating above it.

## Components

- **Primary button** (`.add-button`, `.save`): a fully round pill, `--ink` fill with white text (`.save` uses `--green`), DM Sans 600 at 13–14px, about 13px × 19px of padding. Use one per view. In modals it spans the full width.
- **Text button** (`.text-button`, `.settings-button`, `.edit-entry`): no background, `--green`, 11–12px, weight 700. Use for secondary actions.
- **Destructive action:** a text button in `--coral`, always behind a `confirm()`, and never the most prominent control.
- **Segmented pills** (`.period-selector`): white pills with a `--line` border and `--muted` text. The active pill is filled with `--ink` (dark mode: `--green` with dark text). Show state with `aria-pressed`.
- **Toggle** (`.theme-toggle`): a 39 × 22px track that turns `--green` when on, with a 0.2s knob slide. Use for on/off settings, never checkboxes.
- **Inputs:** a label above each field (12px, weight 700), a full-width field and an optional hint below it (`.field-hint`, 11px, `--muted`). Never use placeholder text as the only label.
- **Transaction row:** description, category, date, amount and edit, on a 15px vertical rhythm with hairline dividers. Show income as `+$1,234.56` in `--green` and expenses as `−$12.34` in `--ink` (use the real minus sign `−`, not a hyphen). On phones, hide the date column and the table header.
- **Donut and legend:** a 147px ring with a 103px hole, the total in the centre, and the legend on the right with a colour dot, name, then amount and percent pushed right.
- **Line chart:** draw in a 600×160 SVG viewBox, with a 3px round-capped line, a soft area fill and a dashed zero line at about 45% opacity. Show start and end dates only. Don't add gridlines.
- **Empty state:** one calm sentence in `--muted` at 14px that says what to do next ("No entries yet. Add your first transaction to get started."). Don't use illustrations or emoji.
- **Status messages:** inline text under the related form (`role="status"`), not toasts. Keep `alert()` for blocking errors in the entry form only.

## Motion

Keep motion minimal and purposeful: 150–250ms ease for state changes such as toggles, hover and selection. Don't animate on page load, bounce or make things decorative. Respect `prefers-reduced-motion` for anything longer than a simple fade.

## Writing and formatting

- **Voice:** warm, direct and brief, in second person ("your ledger"). Explain consequences before destructive actions ("Its expenses stay in your ledger…").
- **Spelling:** Canadian (cheque, colour, labelled). Currency is CAD, formatted with `Intl` `en-CA` (`$1,234.56`). Don't write "CAD" unless it's ambiguous.
- **Dates:** `Nov 15, 2026` in lists. Drop the year in charts where it's obvious. Spell months out in pickers (`November 2026`).
- **Numbers:** always show two decimals for money, round percentages to whole numbers in legends, and use one decimal for change figures (`+12.4%`).
- **Buttons** are verbs ("Add entry", "Save changes"). **Titles** are nouns ("Monthly overview").

## Accessibility

- Every interactive element must be a real `<button>`, `<a>`, `<input>` or `<select>`, with an accessible name (visible text or `aria-label`).
- Keep a visible keyboard focus state. Add `:focus-visible` outlines (2px `--green`, 2px offset) to any new control. The current app lacks these; see below.
- Tap targets should be at least 40px tall on phones, using padding rather than larger text.
- Charts need a text equivalent nearby (a total, legend or table) and an `aria-label` on the chart container.

## Dark mode

Every new component must be checked in both themes. Swap surfaces to the dark tokens (`--cream` becomes the page, and cards use roughly `#17221c` / `#26342c`). Brighten accents rather than reusing the light-mode hex values, and keep text contrast at AA. Put dark overrides next to the light rule in `theme-overrides.css`, as `body.dark-mode .thing { … }`.

## Known gaps

These are where the current UI falls short of these guidelines. Fix them when you touch the relevant code:

- **Hard-coded hex values** (the hero card greys, chart colours, input borders, `#fff` cards) should become variables, so themes stay consistent.
- **Increases always show green.** `.trend-increase` is green even for expense rows. It should follow meaning: expenses going up should be coral.
- **No focus styles.** There are no `:focus-visible` styles anywhere yet.
- **Money doesn't use tabular figures**, so digits don't line up in tables and lists.
- **Duplicate heading styles.** `.trends-heading` and `.page-heading` style the same thing. Use `.page-heading` for new screens.
- **Leftover prototype styles.** Old rules in `styles.css` (`.balance-card`, `.metrics`, `.mini-chart`, `.line-chart`) aren't used by the current markup.
- **Small tap targets.** Text buttons such as Edit and Save are only about 11–12px tall.
