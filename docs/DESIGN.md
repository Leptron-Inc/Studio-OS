# DESIGN.md — Studio OS visual system

Single source of truth for look and feel. New screens (Day 10 on) follow this file. Light mode only.
Everything is built from our own shadcn/Base UI components, lucide icons and our own copy. The product is "Studio OS"; the studio name always comes from the database.

All values below live as CSS variables in `src/app/globals.css` (`:root` + `@theme inline`), so shadcn components pick them up. Do not hard-code hex values in components; use the token class (`bg-primary`, `text-muted-foreground`, `bg-card`, `rounded-card`, …).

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

## Phase log

1. Tokens + app shell (sidebar, top bar, buttons, cards, pills, forms, dropdowns, dialogs, sheets, tables).
2. Dashboard. 3. Finances + project money tabs. 4. Remaining pages.

## Not matched on purpose (from the reference screenshots)

- View switcher row, Quick Search field, Support link, notification bell and the Filters button in the shell: they would be dead UI because the features do not exist yet.
- Count badges on nav items: no real counts are available without new queries.
