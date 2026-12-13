# DESIGN.md — Studio OS visual system

Single source of truth for look and feel. New screens (Day 10 on) follow this file. Light mode only.
Everything is built from our own shadcn/Base UI components, lucide icons and our own copy. The product is "Studio OS"; the studio name always comes from the database.

All values below live as CSS variables in `src/app/globals.css` (`:root` + `@theme inline`), so shadcn components pick them up. Do not hard-code hex values in components; use the token class (`bg-primary`, `text-muted-foreground`, `bg-card`, `rounded-card`, …).

## Golden hour redesign (in progress, batch by batch)

The app is being restyled batch by batch (dashboard and shell first). **Where this section and the older sections below disagree, this section wins**; the older ones are updated as each batch lands. The look is matched to the calm feel of two third-party references in `docs/design/` (git-ignored, never committed). Our own name, mark, icons, copy and information design; no copied assets, no photos.

### Palette rules (the owner's: "subtle, balanced and calm")
1. **White cards on a warm off-white canvas**, a 1px warm-grey hairline and a very soft shadow. Most cards are plain white.
2. **One accent: gold** (`--gold`). Only for the highlighted bar, the active ring, the "now" marker, the aperture glow and small status dots.
3. **Tint only on the hero.** At most one card per screen (revenue) gets the barely-there `--gold-tint`. No other card is tinted and **no card has a gradient**. Meaning is carried by a small icon chip or a dot, never by the card fill.
4. **Status colours are muted and small**: pills, dots and small text only, never card fills.
5. **Charts are neutral** (`--chart-neutral` bars, `--chart-grid` lines) with the single highlighted element in gold. The heatmap is one hue, lightest step `#F1EDE5` (visible on white).
6. **Dot-matrix numerals and all text are ink** on light surfaces.
7. No rainbow: rose, sage and lavender tokens, gradient cards, the mesh and the grain are removed. `goldenHour.test.ts` fails if they come back, and checks every pair below.

| Token | Value | Use / contrast |
|---|---|---|
| `--background` | `#F8F5EF` | Canvas |
| `--card` | `#FFFFFF` | Every card (plus `--border` `#E9E4DA` hairline) |
| `--subcard` | `#F7F4EE` | Rows inside a white card |
| `--foreground` | `#1B1713` | Text, Doto, dark primary button, dark aperture; 7:1+ on every surface |
| `--muted-foreground` | `#6A6259` | Secondary text; 4.5:1+ on every surface |
| `--gold` | `#C27A12` | The accent, for fills and graphics (3:1+ on white, canvas and tint) |
| `--gold-deep` | `#7F4F0B` | The rare accent text (AA) |
| `--gold-tint` | `#FAF3E4` | Hero card and the top of Studio Pulse only |
| `--gold-glow` | `rgba(194,122,18,.16)` | Faint glow behind the lens |
| `--chart-neutral` / `--chart-track` / `--chart-grid` | `#DDD6CA` / `#F1EDE5` / `#EEE9E0` | Bars, tracks, gridlines |
| `--chart-ring-1..4` | `#C27A12` `#8A8176` `#B9B1A4` `#DDD6CA` | Ring charts: gold plus warm greys |
| `--chart-heat-0..4` | `#F1EDE5` `#F4E3BF` `#EBC77F` `#D9A042` `#C27A12` | Heatmap, one hue |
| Status pills | grey `#F0ECE4`/`#57504A`, amber `#FBF0D9`/`#7A4B00`, blue `#E8EDF7`/`#2D4780`, green `#EAF3E6`/`#2F5E24`, red `#FBE9E6`/`#A3261B`, purple `#EEE9F8`/`#55309E` | bg / text, 4.5:1+. Dots: `--dot-green` `#3E9A5B`, `--dot-red` `#C4483A`, amber = gold |

### Everything else
| Thing | Value |
|---|---|
| Fonts | Plus Jakarta Sans (UI and headings, tabular numerals in tables and KPIs). Doto 700/900 for exactly **four headline numbers** (revenue received, balance due, new enquiries, events) and **no Doto anywhere else**; 44px, **digits only** (the ₹ sign and units are set beside it in Plus Jakarta Sans); the dots are `aria-hidden` and the real number is `sr-only` text (`DotNumber`). Every headline number sits in the same fixed 44px row (`DotNumber`), so 0, 5, 590 and 1,555,300 share one ink height and one baseline (measured in `e2e/headline-numbers.spec.ts`: Doto's digits are all 31px tall at 44px, so the single-digit look is optical, not a metrics bug). The enquiry conversion is words, never a bare percent: "1 of 4 won · 30 days", or "No enquiries yet". Fraunces stays on `/q` and `/p`. All through `next/font`. |
| Shape | Cards 24px radius (`--radius-card`), sub-cards 16px, pills fully round, soft shadow (`--shadow-card`). Primary is ink (dark button, dark active nav pill); focus ring is gold. |
| Glass | `.glass` chips (Studio Pulse): white, hairline border; solid white where `backdrop-filter` is missing or transparency is reduced. |
| Motion | CSS only: bars and rings grow in, card hover lift (`.lift`), pulsing live dot, iris breath and orbit drift on the lens, a client `CountUp` tween (the server renders the final number, so no layout shift). One `prefers-reduced-motion` block turns all of it off. |
| Components | `src/components/app/viz/`: `KpiCard` (white; `hero` adds the tint), `DotNumber`, `CountUp`, `Sparkline` (gold, 2px+), `RingGauge`. `BrandMark` (our aperture mark). Dashboard: `StudioPulse`, `Aperture`, `DashboardKpis`. Link-styled buttons stay `LinkButton` (never `role="button"` on a link). |
| Tables and lists | One white card (`table-card`: white, hairline border, soft shadow, `overflow: hidden`; also used for the calendar, team member cards and crew schedule cards); rows are white with hairline dividers, hover uses `--subcard`. Status never fills a card or a row (an overdue payment is red text and a pill). Names and titles wrap; nothing is truncated with an ellipsis. The enquiries table needs 1,100px, so it shows from 1,400px up and cards below that. Cards never stretch to a neighbour (`items-start`). Project tabs wrap from `md` up instead of scrolling sideways. |
| Sizing | Small stat tiles (KPIs, overview and post-production tiles) are equal height within a row. Big cards (lists, charts, calendar, member cards) keep their natural height and never stretch to a neighbour. |
| Calendar | Month grid and week view sit in one white `table-card`. **Today** is an ink digit on a `--gold-tint` circle with a `--gold` ring (never a white digit on gold: 3.4:1). The selected day has a thin gold ring, no fill. Event chips are muted pills with a status dot; **clash is the only red chip** (the overdue pill is the only other red). Week view is seven columns from 1280px, one row per day below; empty days are one line. Crew "My schedule" is a two-column grid from 768px. `goldenHour.test.ts` checks the today pair. |
| ScrollRow | `src/components/app/ScrollRow.tsx`: a row of controls (filters). Under 640px it is one row that scrolls sideways with an edge fade on the side that has more; from 640px it wraps onto tidy rows, nothing hidden or faded. `TabNav` is the same idea for tabs and never wraps. |
| Money colours | Expenses are plain ink with a minus sign (`-₹35,000`). Money received is green (`status-green-fg`). A loss (negative project profit) is muted red text (`status-red-fg`, medium weight). Overdue stays red. A pill that only carries an amount loses its fill and becomes text; fills are for statuses. |
| Sidebar | Our mark and name, the studio as a pill card with a cream badge, grouped nav (Main, Operations, Money) with a dark active pill, Settings and the user card at the bottom. No global search in the top bar (each list has its own search); a global one would need a new query. |

### Studio Pulse (dashboard)
A dark camera-aperture SVG (breathing gold iris, orbit ring with a few drifting dots) on a cream-to-white surface with a faint warm glow, four white glass callouts joined to it by hairlines, and a day strip with a gold "now" marker (hour labels sit under the strip). Callout text wraps; it is never truncated. Uses only what the dashboard already loads, plus `venue` on the week's events and the next delivery due derived from the post-production rows already read (no new query, RPC or migration). Owner and manager: next event, crew on site today (distinct assigned crew), balance due, next delivery due. **Crew: only their own events and deliverables, never money.** The "Live" pill shows the time the page was rendered (IST), not a stream.

## Foundations

| Token | Value | Use |
|---|---|---|
| Font | Inter, 16px base | UI everywhere (Fraunces stays for client-facing headings on `/q`, `/p`) |
| `--foreground` | `#0A0A0A` | Page text |
| `--muted-foreground` | `#6B6B6B` | Labels: 14px, weight 500 |
| Big numbers | 24px, weight 500 | KPI values, page title |
| `--background` | `#FFFFFF` | Page background |
| Content padding | 24px (16px on phones) | `<main>` |
| `--primary` | `#2F6BFF` | Primary buttons, active nav, links, focus ring |
| `--primary-foreground` | `#FFFFFF` | |
| `--border` | `#E6E6E6` | Hairline borders, outline buttons, inputs |

Spacing is Tailwind's 4px scale. Prefer 16px gaps inside cards and 12px between cards.

## Radii

| Token | Value | Use |
|---|---|---|
| `--radius` | 10px | Buttons, inputs, nav items, dropdown items (`rounded-lg`) |
| `--radius-card` | 16px | Cards (`rounded-card`) |
| `--radius-subcard` | 12px | White sub-cards inside a grey card (`rounded-subcard`) |
| `--radius-pill` | 6px | Status / delta pills (`rounded-pill`) |
| `--radius-sidebar` | 24px | Floating sidebar |

## Cards

- Background `--card` `#F7F7F7`, radius 16px, padding 16px (12px bottom), 16px gap inside.
- No border, no shadow.
- Inner sub-cards: white, radius 12px (`.subcard`).
- Inputs and selects inside a card are white with a 1px `--border`.
- Card label: 14px / 500 / `--muted-foreground`; value under it: 24px / 500.

## Sidebar (desktop ≥1024px)

Floating card, fixed, 260px wide, 12px from the screen edges (top, bottom, left), radius 24px, padding 5px, 1px white border.
Shadow: `0 1px 12px rgba(0,0,0,.06), 0 0 1px rgba(0,0,0,.32)` (`--shadow-sidebar`).
Contents, top to bottom: studio row (studio name from the database, role), nav list, Settings, account card at the very bottom (user, email, sign out menu).
Main content is offset by 260 + 12 + 12 = 284px.
On phones the same panel opens as a left drawer (floating, 12px inset, same radius), triggered from the top bar.

### Nav items

36px high, radius 10px, padding 8px, 14px / 500, icon 16px. Idle: `--muted-foreground`, hover grey `#F1F1F1`.
**Active:** solid `--primary` background, white text, 1px primary ring, faint white inner top highlight (`--shadow-nav-active`). A count badge on the right only where a real count exists.

## Buttons

- Height 36px, radius 10px, 14px / 500, tiny shadow `0 1px 2px rgba(0,0,0,.05)`.
- **Primary:** solid `--primary`, white text. One per page, top right.
- **Secondary / outline:** white, 1px `--border`, same size.
- Ghost: no fill, grey hover. Destructive: pale red fill, dark red text.
- Touch screens keep the 44px minimum (see `@media (pointer: coarse)` in globals.css).

## Pills (status, delta, category)

Radius 6px, padding 2px 6px, 14px / 500. Colours are pairs of pale background + dark text:

| Tone | Background | Text | Meaning (CLAUDE.md status colours) |
|---|---|---|---|
| green (lime) | `#E3F6B4` | `#2E5A0B` | done, paid, accepted, positive delta |
| amber (yellow) | `#FFF1BD` | `#7A5600` | in progress, pending, waiting |
| blue (cyan) | `#D2F1FA` | `#0B5C73` | review, sent, confirmed, info |
| red | `#FFE0DD` | `#A3261B` | overdue, lost, negative delta, **calendar clash** |
| purple | `#EADFFF` | `#5B2BB3` | category |
| grey | `#EFEFEF` | `#55554F` | new, not started, neutral |

A calendar clash stays clearly red (`status-red`) and is never reused for anything but a negative state.

## Segmented toggle (Weekly / Monthly / Yearly)

Soft grey track (`#F1F1F1`, radius 10px, padding 2px), active segment is a white pill with the tiny button shadow.

## Forms, dropdowns, dialogs, sheets

- Inputs and select triggers: 36px, radius 10px, 1px `--border`, white, tiny shadow; blue focus ring (3px at 30%).
- Dropdown / select popups: white, radius 12px, 1px hairline ring, soft shadow; items radius 8px.
- Dialogs: white, radius 16px, padding 24px, soft overlay (black 10%, light blur).
- Sheets: white; the left nav drawer is floating (12px inset, radius 24px).

## Tables

White rows inside the grey card, ~46px row height, 14px text, header row in 14px / 500 grey, hairline row dividers, hover `#F7F7F7`. Checkbox column where rows are selectable, avatar + name, inline status dropdown, tinted category pills, amounts in a small grey rounded chip, rounded pagination (Previous, 1 2 3 … N, Next).

## App shell

- Top bar: breadcrumb (studio › page), big page title (24px / 500), one blue primary action per page on the right. Notification bell and Filters only where they do something.
- Dashboard grid: one full-width card, two half-width cards, a row of small stat tiles, then the table card.
- Charts: capsule bars (grey track behind lime-green bars), smooth gradient area line, concentric ring bars, heatmap (events per day). No Sankey, bubble scatter or contribution grid.

## Rules that outlive the design

- Crew never sees money, rates, phone or email. Styling never changes what a role can see (`noMoney.test.ts` stays green).
- Client- and crew-facing pages stay mobile-first at 375px; the studio app must work at 375, 1024 and 1440.
- Calendar column rules stay: 7 week columns from 1280px, 2–3 between 640px and 1280px.

## Reference screenshots → our screens

| Reference screen | Our screen |
|---|---|
| Home | Dashboard: recent enquiries as the people cards; monthly revenue capsule bars; events-per-day heatmap; stat tiles; overdue payments and upcoming events tables |
| Finance | Finances page and the project Payments, Expenses and Payouts tabs |
| Project board (kanban) | Enquiries pipeline now; Post-production board on Day 10 |
| Calendar | Our Calendar: grey out-of-month cells, coloured chips, "+N more", header month switcher. Keep the clash red / amber / green / grey chip rules and the 1280 / 1024 / 640 week rules |
| Medical profile | Table styling only (avatar, status pill, inline dropdown, action icons) for Projects, Team and other tables |
| Profile | Studio profile in Settings (cover image, logo, a few real stats); later the team member page |
| Settings modal + Team sidebar tab | Our Settings: modal with left nav and toggle rows. Hide Billing and Integrations until they exist |
| Marketing, Chat sidebar tab | No matching page. Do not build |

## Chart palette (tokens in globals.css)

One palette for every chart. No chart library: charts are plain SVG / CSS.

| Token | Value | Use |
|---|---|---|
| `--chart-fill` | `#C27A12` | Capsule and progress bars (fill) |
| `--chart-track` | `#E9E9E9` | Capsule track behind the bar |
| `--chart-ring-1` … `-4` | amber `#F5B800`, pink `#F25CC1`, purple `#9B5CF6`, green `#84CC16` | Concentric ring segments (expense categories) |
| `--chart-heat-0` … `-4` | `#EAF0FD`, `#C3D6FB`, `#8FB2F8`, `#5B8EF4`, `#2F6BFF` | Heatmap, least to most |

## Motion

Seen in the reference: nothing. The screenshots are static, so there is no motion to copy.
Guessed: nothing. We add no motion of our own. Charts render without entry animations.
What exists is the stock shadcn / tw-animate-css fade and zoom on dialogs, sheets and popups, plus colour transitions on hover. Do not add more without a design decision.

## Phase log

1. Tokens + app shell (sidebar, top bar, buttons, cards, pills, forms, dropdowns, dialogs, sheets, tables).
2. Dashboard (read-only queries in `features/dashboard`, no schema change). 3. Finances page (period toggle incl. Indian FY, ring chart, receipts table) + project Payments / Expenses & payouts tabs. Net on the Finances page is cash basis: received − expenses − payouts marked paid, for the period. By-project / company-expenses / all-transactions tabs and CSV export stay Day 11. 4. Remaining pages: Enquiries (list + board toggle), Projects, project tabs, Calendar chips, Team, Settings (left nav + studio profile header), sign-in card, in-app 404. Avatars (`components/app/Avatar.tsx`) on Enquiries, Projects, Team and project crew rows.

## Not matched on purpose (from the reference screenshots)

- View switcher row, Quick Search field, Support link, notification bell and the Filters button in the shell: they would be dead UI because the features do not exist yet.
- Count badges on nav items: no real counts are available without new queries.
- Settings is a left-nav panel on lg+ (tabs on phones), not a modal: the routes cannot change. Billing and Integrations do not exist, so nothing is hidden.
- Studio profile cover is a token gradient: no image upload exists. Stats are real counts (projects, clients, team).
- Enquiries board shows the current page only (50 rows, same filters) and has no drag and drop: status changes stay in the drawer.
- Post-production board and Client requests pages are not built (Day 10); the nav links lead to the 404 page.
- Team rows switch to the single-line layout from 1280px; between 768 and 1280 they wrap.
- Day 10: Post-production is a table only (no board view yet). Cards below 1280px, a table row from 1280px. Deliverable status labels follow the PRD (Not started, Editing, Review, Ready) and map to the enum values in the database.
- Day 11: the client portal (/p) uses the Fraunces serif for headings (loaded by the /p, /q and /e layouts only), soft grey cards with white subcards, a lime capsule progress bar and one primary action (Pay with UPI). One column up to 576px, centred beyond that. Finances has three tabs (By project, Company expenses, All transactions) under the stat tiles, with a segmented period bar that scrolls sideways on phones.
