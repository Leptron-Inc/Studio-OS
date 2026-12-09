# Build sessions — copy-paste prompts for Claude Code

One session = one feature = one commit. Start each with plan mode, approve the plan, then let it build.
After every session: `npm run build && npm run lint`, click through it in the browser, commit, push (Vercel preview).

---

## Day 0 — setup (you, ~45 minutes)

```bash
npx create-next-app@latest studio-os --ts --tailwind --eslint --app --src-dir --import-alias "@/*"
cd studio-os
npx shadcn@latest init
npm i @supabase/supabase-js @supabase/ssr zod react-hook-form @hookform/resolvers date-fns
npm i -D supabase @playwright/test
npx supabase init
```

1. Copy `CLAUDE.md`, `docs/` and `supabase/migrations/0001_init.sql` from this starter kit into the repo.
2. Create the Supabase project (region **Mumbai**). Copy the project URL, anon key and service-role key into `.env.local`:
   ```
   NEXT_PUBLIC_SUPABASE_URL=
   NEXT_PUBLIC_SUPABASE_ANON_KEY=
   SUPABASE_SERVICE_ROLE_KEY=          # server only, never NEXT_PUBLIC
   NEXT_PUBLIC_APP_URL=http://localhost:3000
   ```
3. `npx supabase login && npx supabase link --project-ref <ref> && npx supabase db push`
4. Supabase dashboard → Authentication → Providers → enable **Google** (create the OAuth client in Google Cloud; redirect URL is shown there). Add `http://localhost:3000/auth/callback` and your Vercel URL to the allowed redirect URLs.
5. Connect the **Supabase MCP server** to Claude Code (follow Supabase's MCP docs; use a read-only token at first).
6. `git init`, push to GitHub, import into Vercel, add the same env vars.
7. Start the slow admin tasks: Razorpay KYC, Meta Business verification, domain + email, AWS SES production access.

---

## Day 1 — foundation

> Read CLAUDE.md and docs/PRD.md sections 0–1. The migration in supabase/migrations/0001_init.sql is already applied. Generate types into src/lib/database.types.ts. Then build: (1) Supabase SSR clients (server, browser, middleware) with session refresh; (2) /login with Google and /auth/callback; (3) middleware routing: no session → /login, session without studio → /onboarding, else /app; (4) the app shell for /app: sidebar with the PRD nav order (crew sees the reduced nav), top bar with studio name and user menu, mobile drawer nav; (5) a `getCurrentStudio()` server helper returning studio + my role, used everywhere. Set up our theme tokens in globals.css (primary #0F5D4A, accent #E8A33D, Inter). Add shared components: PageHeader, EmptyState, StatusBadge (status colours from CLAUDE.md), Money (en-IN ₹ format), DateText (IST). Plan first.

## Day 2 — onboarding + settings

> Build PRD section 1 (onboarding, both steps, live slug check, logo upload to studio-assets/<studio_id>/) and section 11 (all Settings tabs except Plan & billing and team invites). Payment split must show a running total and block saving unless it equals 100%. Packages editor: crew per event template, services, deliverables, price. Show the enquiry form link with copy + QR download. Plan first.

## Day 3 — enquiries

> Build PRD section 3 except AI intake: leads list with filters/search, add/edit drawer, lead detail with status flow (lost asks for reason), WhatsApp intro button (src/lib/whatsapp.ts with all templates from PRD section 13), and the public form at /e/[slug] using the submit_enquiry RPC with a honeypot and a simple per-IP rate limit. Plan first.

## Day 4 — quote builder

> Build the studio side of PRD section 4: create quote from a lead, apply package, events with quick-name chips, crew lines per event priced from crew_roles, services, deliverables with spec, totals with discount/GST/override, payment plan preview, notes/terms, save draft, send (status sent + WhatsApp with link + copy link), mark accepted manually via convert_quote_to_project. Keep subtotal/total maths in one pure function with unit tests. Plan first.

## Day 5 — public quote page + PDF

> Build /q/[token] from PRD section 4 using get_public_quote, accept_quote and request_quote_changes. Mobile-first and beautiful: this page sells the studio. After accepting: booked screen with Pay advance (UPI deep link on mobile, QR on desktop via a small QR library), WhatsApp the studio, and the portal link. Handle accepted, expired and changes-requested states. Add the quote PDF (@react-pdf/renderer) download for the studio. Add the Playwright test: enquiry → quote → send → accept → advance shown. Plan first.

Carried over from Day 4 (decided): the studio can edit a quote after sending it, so `accept_quote` must reject if the total changed since the couple loaded the page. Change it to `accept_quote(p_token, p_name, p_expected_total)`: the page sends the `total` it rendered, and the RPC raises `quote changed` (the page then reloads and shows "The studio updated this quote, please review it") when it differs from `quotes.total`. Keep `accepted_via = 'client'` and the lead → won step added on Day 4. When `total_override` is set (discount/GST are then stored as 0), show only "Package price (incl. GST)", with no subtotal/discount/GST breakdown. Extend `supabase/tests/rpc_test.sql` for the mismatch case.

## Day 6 — projects list + project overview/events

> Build PRD section 5: projects list (tabs, search, sort, badges) and the project page overview + events sections, plus manual "New project" without a quote. Plan first.

## Day 7 — crew assignment + clash warnings

> Build the Crew section of the project page (PRD section 5) and the Team roster + freelancer priority (PRD section 9). Assigning a member shows an inline red clash warning using v_crew_clashes (confirm to proceed). "Send call sheet" opens WhatsApp per member. Plan first.

## Day 8 — payments on the project

> Build the Payments and Expenses & payouts sections of the project page (PRD section 5): mark received (partial allowed), overdue styling, remind on WhatsApp with UPI link, edit schedule with a must-total check, expenses, crew payouts auto-suggested from assigned slots × rate, profit card from v_project_finance. Add the Playwright test: project shows events + payment schedule totalling the quote. Plan first.

## Day 9 — calendar

> Build PRD section 6: month + week calendar of all events, chip colours (all crew assigned / missing / clash), event drawer with inline assignment reusing the day-7 component, team-member filter, CSV export, crew-only list view. Opens on the current month with a Today button. Plan first.

## Day 10 — post-production, footage, requests

> Build PRD sections 7 and 8 and the Footage section of the project page: deliverables table with inline assignee/status/gallery link/visible toggle, overdue highlighting, bulk actions; footage log per event per crew slot with progress; client requests with pending/done tabs and sidebar badge. Plan first.

## Day 11 — client portal + finances

> Build PRD section 12 (/p/[token] via get_portal and submit_portal_request; mobile-first, UPI pay for the next unpaid instalment) and section 10 (finances page with date ranges incl. Indian FY, three tabs, CSV export). Add the Playwright test: portal loads from its token and shows payments + deliverables; a bad token shows a friendly not-found. Plan first.

Carried over from Day 5 (decided): the booked screen on `/q/[token]` hides the client portal link until `/p` exists. Switch it on in `src/features/public-quote/components/BookedView.tsx`: `get_public_quote` already returns `portal_token` once a quote is accepted. Link it as "Your wedding page" (`/p/{portal_token}`), and also add it to `paymentScreenshotToStudio` / the booked WhatsApp message if useful.

## Day 12 — dashboard + demo wedding

> Build PRD section 2 (owner/manager dashboard and crew dashboard) and the "Load demo wedding" seed (server action creating a full sample through the same code paths, deletable in one click). Plan first.

**Day 12 built:** dashboard cards per PRD section 2 (Enquiries, This week's events, Payments with WhatsApp remind, Post-production, Client requests, This month; revenue bars and heatmap kept; duplicate tiles cut), crew dashboard (my next events, my deliverables), empty state, and "Load demo wedding" / "Remove demo" (migration `20261209100000_day12_demo_wedding.sql`, rpc_test 22a-22n, `e2e/demo-wedding.spec.ts`). Left for later: DemoBadge on list rows (names already end in "(Demo)"), the quote link has no on/off switch for demo (always off).

## Day 13 — AI intake, CSV import, landing page

> (1) AI intake from PRD section 3: server action calling Claude on Amazon Bedrock (@aws-sdk/client-bedrock-runtime, credentials from env, server only) with a strict JSON schema, zod-validated, prefilling the add-enquiry form for review. (2) CSV import from PRD section 14 for enquiries, projects and team. (3) Landing + pricing pages from PRD section 15. Plan first.

## Day 14 — harden + ship

> Go through every screen at 375px and 1440px and fix layout issues. Check: crew login cannot reach money pages or data; another studio's IDs in URLs return 404; empty states and loading skeletons everywhere; all three Playwright flows pass. Add Sentry and PostHog. Then list anything left from PRD [v1] that isn't done.

**Must-do before v1.1 crew invites (hardening):** `crew_roles.full_day_rate` and `half_day_rate` are readable by every studio member, crew included (the `members_read` policy). Those are money. Move them to an owner/manager-only table (same pattern as `project_private` and `event_crew_private`), or add a manager-only read, then update Settings, the quote builder, and `add_crew_slot` (it reads the rates inside a security-definer function, so it keeps working). Extend `supabase/tests/rpc_test.sql` so crew cannot read any rate column on `crew_roles`.

**BLOCKER before any crew login is enabled (v1.1 crew invites): restrict crew reads at RLS level.** Crew can read every event, assignment and project in the studio through the `members_all` policies on `projects`, `events` and `event_crew`, and `v_crew_clashes` adds who is double-booked (it exposes `team_member_id`, `date`, `event_id`, `event_crew_id`, `clashing_event_id`, `clashing_event_crew_id` to every studio member). Replace those policies with owner/manager full access plus crew read of only their own assigned slots and the events and projects those slots belong to (via `team_members.user_id`), restrict or drop `v_crew_clashes` for crew, and extend `supabase/tests/rpc_test.sql` so a linked crew login sees only its own rows and an unlinked one sees none. The crew view must not rely on a UI or query filter; the Day 9 crew list (`src/features/calendar/crewAgenda.ts`) filters server-side by `team_members.user_id`, but that is defence in depth, not the control.

**Day 14 hardening (found in the demo audit):** (a) `notFound()` after streaming returns HTTP 200 for crew on `/app/finances` and project Payments/Expenses (UI is a 404, no data). Check the role before streaming starts. (b) Link-styled `Button` (`render={<Link />}`, `nativeButton={false}`) exposes `role="button"` instead of `link`. Fix the primitive or use `buttonVariants` on a plain `<Link>`.

**v1.1 crew-invite work: test the crew agenda with a real crew login before invites ship.** The PostgREST filters in the crew agenda query (`src/features/calendar/crewAgenda.ts`: `events!inner` / `projects!inner` with `.gte("events.date", …)` and `.in("events.projects.status", …)`, plus the `team_members.user_id` link lookup) have never been run in a real browser with a real crew session; only the equivalent SQL joins are covered by `rpc_test.sql` 19c. Sign in as a linked crew user and as an unlinked one, and confirm the list shows exactly their own upcoming slots (and the "not linked" message otherwise) before any invite goes out. The manager calendar queries use the same embed-filter syntax and should be checked in the browser too.

Then: deploy to production, move Supabase to **Pro**, onboard the first pilot studios.

Carried over from Day 5 (not yet run): the Playwright tests (`e2e/quote-flow.spec.ts`, and `e2e/enquiry-form.spec.ts` now pointed at a throwaway studio) run only against the local Supabase stack. Setup: start Docker, `npx supabase start` (first run pulls images; it timed out once on Day 5), `npx supabase db reset`, copy `.env.test.example` to `.env.test` with keys from `npx supabase status`, then `npx playwright test`. `e2e/env.ts` refuses any non-local Supabase URL. Run them and fix whatever fails before shipping.

**Day 14: `is_demo` column grants.** `leads` and `clients` carry table-level INSERT/UPDATE grants for `authenticated`, so the new `is_demo` column inherits them. The `guard_is_demo` trigger refuses any `authenticated`/`anon` write (rpc_test 22f proves it on production), but the grant itself should go too: replace those two table-level grants with column-level ones (listing every column except `is_demo`), then re-run rpc_test and add a check that `has_column_privilege('authenticated', ..., 'is_demo', 'INSERT'/'UPDATE')` is false on all five tables. Not built yet.

**Day 14: anon-callable `/e` and `/q` RPCs.** `submit_enquiry`, `get_public_quote`, `mark_quote_viewed`, `accept_quote` and `request_quote_changes` are executable by `anon`. `submit_enquiry` takes its per-IP rate-limit key as a parameter, so a direct caller of the REST API can pass random keys and avoid the per-IP limit (the per-studio cap still applies). Day 11 made the portal RPCs server-only to avoid this. Decide whether to do the same for `submit_enquiry` and `accept_quote` (call them with the service-role client from the server). The quote RPCs have no rate limit at all.

**Day 14: update `/privacy` and `/terms` when Sentry, PostHog or SES are added** (each is a new subprocessor and may collect data). The paste-a-chat paragraph and the AWS Bedrock line already show only while `AI_INTAKE_ENABLED=1`. Also: `ai_usage` rows are never pruned; add a pg_cron delete of rows older than 90 days if the table grows.

**Day 14: CSV import body limit.** `serverActions.bodySizeLimit` is global (3 MB). If that is too loose for other actions, move the upload to a dedicated route handler with its own limit and restore the default.

## Day 13: where we stopped (2026-12-09)

**Live on production (`0e58b99`):** the landing change (`/` redirects to `/login`), `/privacy`, `/terms`, `robots.txt` and `sitemap.xml`; CSV import of enquiries; and the layout fix (enquiries overflow at 1024px, full-width side drawers on phones). Migration `20261210100000` (CSV import) is applied. Production is verified: rollback-only `rpc_test` passed, GET checks passed, and no data was created.

**Built and tested locally, not pushed:** AI intake "Paste a chat" (`2fc5a3a`). Its migration `20261211100000` is **not** on production, and `AI_INTAKE_ENABLED` is off there. Local `main` is 3 commits ahead of `origin/main` (the AI commit and two docs commits).

**Next, in order:**
1. **AI rollout:** production backup (`supabase db dump`, schema and data, report sizes) and stop; apply only `20261211100000` (a plain `db push` applies everything pending); read-only checks (table, RLS, grants, function hashes, row counts); full `rpc_test.sql` rollback on production, which includes sections 24a-f; push with the flag off; GET checks.
2. **AWS Bedrock setup:** dedicated IAM user limited to `bedrock:InvokeModel` on one model (see `docs/AI_INTAKE.md`), set the four `AI_INTAKE_*` values in Vercel and `.env.local`, and update the privacy text before `AI_INTAKE_ENABLED` is turned on. Test it with the owner before the flag stays on.
3. **Day 14** (hardening list above).
