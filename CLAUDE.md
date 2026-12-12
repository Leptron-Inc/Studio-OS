# CLAUDE.md — Studio OS

> Working name. Find-and-replace "Studio OS" once the product name is final.

## What we're building
Studio OS is an operations SaaS for **Indian wedding photography and film studios**. It runs a wedding from first enquiry to final payment: enquiries → quote link → booking + advance → events and crew → post-production → client portal → payments and profit.

Who uses it:
- **Studio owner / manager** (laptop for setup, phone for checking): the paying customer.
- **Crew** (in-house + freelancers): see their schedule. Phone only.
- **Couple / client**: never logs in. Uses magic links (quote link, client portal). Phone only.

What makes us win (protect these in every decision):
1. **Quote → accept → UPI advance in one link.** Fewest taps possible for the couple.
2. **WhatsApp-first.** Every person-facing screen has a one-tap WhatsApp action with a prefilled message.
3. **Crew clash warnings.** Never let a studio double-book a crew member without a visible warning.
4. **AI intake.** Paste a WhatsApp chat → lead with names, dates, events, city filled in.
5. **10-minute setup.** Sensible defaults everywhere; CSV import; demo wedding seeded.

Full scope and screens: `docs/PRD.md`. Day-by-day build prompts: `docs/SESSIONS.md`.

## Stack
- **Next.js (App Router) + TypeScript (strict)**, React Server Components by default, Server Actions for mutations.
- **Tailwind CSS + shadcn/ui** (+ lucide-react icons). No other UI library.
- **Supabase**: Postgres, Auth (Google OAuth; phone OTP later), Storage (`studio-assets` bucket for logos and PDFs), Edge Functions, pg_cron.
- **@supabase/ssr** for auth in Next.js. Browser client only in client components; server client everywhere else.
- **zod** for every form and every Server Action input. **react-hook-form** for forms.
- **date-fns** for dates. **@react-pdf/renderer** for quote/invoice PDFs.
- **AWS (credits)**: Amazon Bedrock (Claude) for AI features, SES for email. Called only from server code.
- **Hosting**: Vercel. Supabase region: Mumbai (ap-south-1).
- **Monitoring**: Sentry (errors), PostHog (product analytics).
- **Tests**: Playwright for the 3 critical flows only (see Definition of done).

## Commands
```bash
npm run dev                         # local dev
npm run build && npm run lint       # must pass before every commit
npx supabase migration new <name>   # new migration file
npx supabase db push                # apply migrations to the linked project
npx supabase gen types typescript --linked > src/lib/database.types.ts   # after EVERY migration
npx playwright test                 # critical flows
```

## Folder structure
```
src/
  app/
    (marketing)/            # landing page, pricing (public)
    login/  onboarding/
    app/                    # signed-in studio app (sidebar layout)
      page.tsx              # dashboard
      enquiries/  quotes/  projects/  calendar/  post-production/
      requests/  team/  finances/  settings/
    e/[slug]/               # public enquiry form
    q/[token]/              # public quote link (accept + pay advance)
    p/[token]/              # public client portal
    api/                    # only for webhooks (Razorpay later) and AI routes
  components/
    ui/                     # shadcn components (generated, don't hand-edit)
    app/                    # our shared components (DataTable, StatusBadge, MoneyInput, WhatsAppButton, EmptyState…)
  lib/
    supabase/               # server.ts, client.ts, middleware.ts
    database.types.ts       # generated, never hand-edit
    money.ts  dates.ts  whatsapp.ts  upi.ts  validations/
  features/<module>/        # queries.ts, actions.ts, schemas.ts, components/ per module
supabase/migrations/
docs/PRD.md  docs/SESSIONS.md
```

## Non-negotiable rules

### Data and security
- **Every business table has `studio_id`.** Every query filters by the current studio. RLS enforces it anyway; never rely on the UI alone.
- **Never use the service-role key in code that runs in the browser.** The service-role key is only for webhooks and background jobs, never for normal studio actions. One narrow exception: `src/lib/supabase/portalRpc.ts` (server-only) calls `get_portal` and `submit_portal_request` as `service_role`, because their per-IP rate limit trusts a key the server derives (HMAC of the IP). It exports two wrapper functions and no client. The second narrow exception is `src/lib/supabase/publicRpc.ts` (server-only): it calls the six public functions as `service_role`, each behind `_public_allow` (per-IP and per-token/slug rate limit, IP key derived on the server). It exports six named wrappers and no client; the browser never supplies a rate-limit key.
- **Public pages (`/e`, `/q`, `/p`) talk to the database only through the security-definer RPCs** in the migration (`submit_enquiry`, `get_public_quote`, `accept_quote`, `request_quote_changes`, `get_portal`, `submit_portal_request`). Never give the `anon` role direct table access. `get_portal` and `submit_portal_request` are server-only (not executable by `anon` or `authenticated`); since Day 14 step 3 the `/e` and `/q` RPCs are server-only too (not executable by `anon` or `authenticated`), so no function is anon-callable and `audit.sql` fails on any that is.
- **Schema changes only as SQL migrations** in `supabase/migrations/`. Never click-edit the schema in the dashboard. Regenerate types after each migration.
- **Every new table migration must include enable row level security, its policies, and explicit grants.** This project grants nothing by default: give `authenticated` only the privileges the app uses (column-level UPDATE where some columns must stay read-only), give `service_role` full access, and give `anon` nothing. Never add default privileges for `anon`/`authenticated`. After a schema change, run `npx supabase db query --remote --yes -f supabase/tests/rpc_test.sql` (rollback-only; checks RLS on every table, grants, and crew can't see money). Also run `supabase/tests/audit.sql` (read-only; same command, `-f supabase/tests/audit.sql`): it must show no FAIL rows. Every migration needs a down script in `supabase/rollbacks/`.
- Roles: `owner`, `manager`, `crew`. Crew must never see money (leads, quotes, payments, expenses, payouts). RLS already enforces this; hide those nav items for crew too.

- **Demo wedding rows are marked `is_demo`** (leads, clients, quotes, projects, team_members; everything else hangs off a project and cascades). Only `load_demo_wedding` / `remove_demo_wedding` (owner/manager, security definer) write the marker; a trigger refuses it for `authenticated`/`anon`. Load refuses unless the studio has no real lead or project. Money rules: Finances, CSV and receipts always leave demo out (`v_project_finance.is_demo`, `notDemoProjectOr`); the dashboard counts demo only while the studio has no real lead or project (`features/demo/rule.ts`). Demo contacts use `DEMO_PHONE` (`+910000000000`), which never gets a WhatsApp link. The demo quote link is off in `get_public_quote`; the demo portal starts off and warns before it is switched on.

### Money, dates, India
- Money is `numeric` in the database and **whole rupees** in the UI. Format with `Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })` → ₹1,08,000.
- All dates are shown and calculated in **Asia/Kolkata**. Event dates are `date` (no time zone). Format like `30 Dec 2026`.
- Phone numbers stored in E.164 (`+919820012345`); default country +91.
- UPI links: `upi://pay?pa=<upi_id>&pn=<payee_name>&am=<amount>&cu=INR&tn=<note>`; show as a QR code on desktop and as a button on mobile.
- WhatsApp: `https://wa.me/<digits>?text=<encoded message>`. All message templates live in `src/lib/whatsapp.ts`.

### UI
- shadcn/ui components + our tokens in `globals.css`. Don't invent new colours inline.
- Look and feel: **`docs/DESIGN.md` is the source of truth** (tokens live in `globals.css`). Calm "golden hour": warm off-white canvas, white cards with a hairline border, ink primary, **one gold accent**, tint only on one hero card, muted status colours, neutral charts. No gradient cards. Font: Plus Jakarta Sans (UI), Doto for at most 3 or 4 headline numbers, and Fraunces for headings on client-facing pages only.
- **Client- and crew-facing pages (`/q`, `/p`, crew schedule) are mobile-first** and must work great at 375px wide.
- Studio app: left sidebar on desktop, bottom sheet/drawer navigation on mobile.
- Every list has: search, the filters the PRD lists, an empty state with one clear action, and a loading skeleton.
- Destructive actions need a confirm dialog. Successful actions show a toast.
- Status colours (consistent everywhere): new/not started = grey, in progress/pending = amber, review/sent = blue, done/paid/accepted = green, overdue/lost = red.

### Code
- TypeScript strict, no `any`. Server Components fetch data; Client Components only where interaction needs it.
- Every Server Action: validate input with zod → check auth → do the write → `revalidatePath` → return `{ ok: true } | { ok: false, error }`.
- Keep files small: one component per file, feature code inside `src/features/<module>/`.
- No new dependency without a one-line reason in the commit message.

## How we work in each session
1. Read this file and the relevant PRD section.
2. **Plan first** (list files to create/change, migrations needed), then build.
3. If the schema must change: write a new migration, apply it, regenerate types.
4. Run `npm run build && npm run lint`, then fix everything.
5. Click through the feature in the browser (the seeded demo wedding must still work).
6. Commit with a clear message. One feature per commit.

## Definition of done (v1)
- Playwright passes for: (1) enquiry → quote → accept → advance shown, (2) project created with events + payment schedule, (3) client portal loads from its magic link and shows payments + deliverables.
- Crew login cannot see money pages or money data.
- Every screen works at 375px and 1440px.

## Out of scope for v1 (don't build unless asked)
Photo/video storage or galleries (gallery-link field only) · OTP e-signing · custom domains · native apps · automatic WhatsApp API messages (v1.1) · Razorpay webhooks (v1.1) · multi-currency.

## Notes from setup
- shadcn uses the Base UI preset, so use the render prop, not asChild.
- A link that looks like a button is `<LinkButton href=...>` (`src/components/app/LinkButton.tsx`, a plain styled `<Link>`). Never `<Button render={<Link />} nativeButton={false}>`: it gives the link `role="button"` (a unit test fails on it).
- Next.js 16 generated AGENTS.md; follow it for Next-specific conventions.
- Server Actions keep the default 1 MB body limit; never raise it. Anything that carries a file (the CSV import) is a route handler with its own size limit, a same-origin check and a plain 401 without a session (`/app/enquiries/import/upload`).
- The demo sign-in route is `src/app/auth/demo/route.demo.ts`: a route only on a development server (`next.config.ts`, by phase). Do not rename it back to `route.ts`.
- cacheComponents is off; pages are dynamic by default. Don't add Suspense just for cookies or Date.now().

## Known gaps
- **Crew reads are limited at RLS level (Day 14 step 4, `20261214100000_day14_crew_read_rls.sql`).** Crew read only their own `event_crew` rows, the events they are assigned to, the projects they have an event, deliverable or client request on (the project row only), themselves and teammates on their own events (`team_members`; names and role titles, no phone or rate), their own `studio_members` row and profile; `services` and `deliverable_types` (price lists) and writes to `studio-assets` are owner/manager only. `v_crew_clashes` follows automatically (own double-bookings only). The crew calendar still filters by `team_members.user_id` as a second layer. Open: crew can still read the `studios` row (GSTIN, UPI id, plan, survey, default terms); see `docs/SESSIONS.md`. Crew day rates live in `crew_role_rates` (owner/manager only); `crew_roles` has no rate columns (Day 14 step 5).

- **AI intake (`src/features/ai-intake/`, `docs/AI_INTAKE.md`)** is behind `AI_INTAKE_ENABLED=1` (off in production until the owner turns it on). The model sees only the pasted text, has no tools and its reply only pre-fills the enquiry form; a person saves through `createLead`. Never log the pasted text, keys or model output. The mock model works only on a local Supabase URL and never in a production build.

- **AI intake is deferred to v2 but stays in the repo on purpose.** Do not delete, rename or "clean up" its code (`src/features/ai-intake/`), the `ai_usage` migration, its tests (`e2e/ai-intake*.spec.ts`, `playwright.flag-off.config.ts`, the rpc_test sections 24a-f, unit tests) or docs (`docs/AI_INTAKE.md`). Do not set any `AI_INTAKE_*` variable anywhere (Vercel or `.env.local`) until the owner says so; the flag stays off and owners and managers see the disabled "Coming soon" button.

- **Never run `npm run demo:stop` (or `npx supabase stop`) unless the owner asks.** It shuts down the local stack the owner may be checking by hand. Don't run it as a tidy-up at the end of a task.

- **Security headers live in `src/lib/securityHeaders.ts`** (one table for `next.config.ts`, one `reportOnlyCsp()` for the proxy). Enforced everywhere: `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Permissions-Policy`, and a CSP of only `frame-ancestors 'none'; base-uri 'self'; object-src 'none'`. The full CSP is **Report-Only** with `script-src 'self' 'unsafe-inline'`: the nonce-based CSP does not work on Vercel's build of Next 16 (production renders `"nonce":"$undefined"` on Next's scripts even with the request headers present), so full enforcement is deferred until a Next or Vercel update. `/q` and `/p` keep `no-referrer`, `noindex` and `no-store`. HSTS is Vercel's, set nothing from the app. Check with `npx playwright test -c playwright.csp.config.ts` (production build, zero `securitypolicyviolation`, no script from another host).
