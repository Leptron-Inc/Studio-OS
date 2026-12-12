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

**Done by step 5 (stage 3 is on production, see the Step 5 note below):** `crew_roles.full_day_rate` and `half_day_rate` are readable by every studio member, crew included (the `members_read` policy). Those are money. Move them to an owner/manager-only table (same pattern as `project_private` and `event_crew_private`), or add a manager-only read, then update Settings, the quote builder, and `add_crew_slot` (it reads the rates inside a security-definer function, so it keeps working). Extend `supabase/tests/rpc_test.sql` so crew cannot read any rate column on `crew_roles`.

**BLOCKER before any crew login is enabled (v1.1 crew invites): restrict crew reads at RLS level.** Crew can read every event, assignment and project in the studio through the `members_all` policies on `projects`, `events` and `event_crew`, and `v_crew_clashes` adds who is double-booked (it exposes `team_member_id`, `date`, `event_id`, `event_crew_id`, `clashing_event_id`, `clashing_event_crew_id` to every studio member). Replace those policies with owner/manager full access plus crew read of only their own assigned slots and the events and projects those slots belong to (via `team_members.user_id`), restrict or drop `v_crew_clashes` for crew, and extend `supabase/tests/rpc_test.sql` so a linked crew login sees only its own rows and an unlinked one sees none. The crew view must not rely on a UI or query filter; the Day 9 crew list (`src/features/calendar/crewAgenda.ts`) filters server-side by `team_members.user_id`, but that is defence in depth, not the control.

**Day 14 hardening (found in the demo audit):** (a) `notFound()` after streaming returns HTTP 200 for crew on `/app/finances` and project Payments/Expenses (UI is a 404, no data). Check the role before streaming starts. (b) Link-styled `Button` (`render={<Link />}`, `nativeButton={false}`) exposes `role="button"` instead of `link`. Fix the primitive or use `buttonVariants` on a plain `<Link>`.

**v1.1 crew-invite work: test the crew agenda with a real crew login before invites ship.** The PostgREST filters in the crew agenda query (`src/features/calendar/crewAgenda.ts`: `events!inner` / `projects!inner` with `.gte("events.date", …)` and `.in("events.projects.status", …)`, plus the `team_members.user_id` link lookup) have never been run in a real browser with a real crew session; only the equivalent SQL joins are covered by `rpc_test.sql` 19c. Sign in as a linked crew user and as an unlinked one, and confirm the list shows exactly their own upcoming slots (and the "not linked" message otherwise) before any invite goes out. The manager calendar queries use the same embed-filter syntax and should be checked in the browser too.

Then: deploy to production, move Supabase to **Pro**, onboard the first pilot studios.

Carried over from Day 5 (not yet run): the Playwright tests (`e2e/quote-flow.spec.ts`, and `e2e/enquiry-form.spec.ts` now pointed at a throwaway studio) run only against the local Supabase stack. Setup: start Docker, `npx supabase start` (first run pulls images; it timed out once on Day 5), `npx supabase db reset`, copy `.env.test.example` to `.env.test` with keys from `npx supabase status`, then `npx playwright test`. `e2e/env.ts` refuses any non-local Supabase URL. Run them and fix whatever fails before shipping.

**Day 14: `is_demo` column grants.** `leads` and `clients` carry table-level INSERT/UPDATE grants for `authenticated`, so the new `is_demo` column inherits them. The `guard_is_demo` trigger refuses any `authenticated`/`anon` write (rpc_test 22f proves it on production), but the grant itself should go too: replace those two table-level grants with column-level ones (listing every column except `is_demo`), then re-run rpc_test and add a check that `has_column_privilege('authenticated', ..., 'is_demo', 'INSERT'/'UPDATE')` is false on all five tables. Not built yet.

**Day 14: anon-callable `/e` and `/q` RPCs.** `submit_enquiry`, `get_public_quote`, `mark_quote_viewed`, `accept_quote` and `request_quote_changes` are executable by `anon`. `submit_enquiry` takes its per-IP rate-limit key as a parameter, so a direct caller of the REST API can pass random keys and avoid the per-IP limit (the per-studio cap still applies). Day 11 made the portal RPCs server-only to avoid this. Decide whether to do the same for `submit_enquiry` and `accept_quote` (call them with the service-role client from the server). The quote RPCs have no rate limit at all.

**Day 14: update `/privacy` and `/terms` when Sentry, PostHog or SES are added** (each is a new subprocessor and may collect data). The paste-a-chat paragraph and the AWS Bedrock line already show only while `AI_INTAKE_ENABLED=1`. Also: `ai_usage` rows are never pruned; add a pg_cron delete of rows older than 90 days if the table grows.

**Day 14: CSV import body limit.** `serverActions.bodySizeLimit` is global (3 MB). If that is too loose for other actions, move the upload to a dedicated route handler with its own limit and restore the default.

## Day 13: where we stopped (2026-12-10)

**Day 13 is done and live on production:** the landing change (`/` redirects to `/login`), `/privacy`, `/terms`, `robots.txt` and `sitemap.xml`; CSV import of enquiries (migration `20261210100000`); the enquiries layout fix; and the AI intake code and migration (`20261211100000`, the `ai_usage` table and its two functions), deployed with the feature **off**.

**AI intake ("Paste a chat") is deferred to v2.** The code, the `ai_usage` migration and the `AI_INTAKE_ENABLED` flag stay as they are, with the flag off in production. No AWS keys and no `AI_INTAKE_*` variable are set anywhere in Vercel. Owners and managers see a disabled "Paste a chat" button with a "Coming soon" badge on the Enquiries page; it opens nothing and calls no server code. When the flag is on, the real button replaces it.

**Before the flag ever goes on (v2):**
1. AWS Bedrock setup: dedicated IAM user limited to `bedrock:InvokeModel` on one model, and the four `AI_INTAKE_*` values (see `docs/AI_INTAKE.md`).
2. A test with real WhatsApp chats (not only the mock model).
3. A review of the privacy text (the Bedrock paragraph in `/privacy` shows only while the flag is on).

**Next:** Day 14 (hardening list above).

## Day 14: approved plan and progress (2026-12-10)

**Order (approved):** 1 audit baseline, 2 `is_demo` column grants, 3 public RPC wrappers (code first, then the revoke), 4 crew-read RLS, 5 `crew_roles` rates (expand, code, contract), 6 crew 404s (`/app/enquiries`, `/app/quotes`, `/app/team`, `/app/settings`), 7 link-button role fix, 8 no demo route in production builds, 9 CSV upload route handler with its own limit (restore the Server Action default), 10 security headers (CSP report-only first), 11 Sentry with the privacy text, 12 responsive pass and final checks.
**Rules:** one migration per production step (backup, apply only that migration, read-only checks, rollback-only `rpc_test`, stop, then push); each migration has a down script in `supabase/rollbacks/`; never push a migration in the step that writes it; items that must not ship together: crew-read RLS with `crew_roles` rates, RPC wrappers with headers/CSP, CSP with HSTS or Sentry. AI intake code, migration, tests and docs stay untouched. No S3 backup job for now.
**Crew decision:** crew see teammate names and role titles on their own events, nothing else (no phone, rates or money).
**Backups:** the Supabase free plan has no point-in-time recovery. The owner will upgrade Supabase to Pro (daily backups) personally; until then take a `supabase db dump` before every production change, as we do now.

**Progress:** step 1 (audit baseline) done: `supabase/tests/audit.sql`, run on local and production (read-only). Step 2 (`20261212100000_day14_is_demo_column_grants.sql` plus its down script) built, tested and **live on production** (applied 2026-12-10).

### Day 14 step 3: public RPC wrappers (LIVE on production, 2026-12-10)
**Live:** Migration A and Migration B both applied; code at `c3eea18` (Vercel production deployment confirmed via the Vercel API); `scripts/check-anon-rpc.ts` against production printed ALL REFUSED; `audit.sql` 0 FAIL with no anon-callable function; full `rpc_test.sql` ALL PASSED incl. 26a-g. Production backups (git-ignored, in `backups/`): before A `prod-schema-20261210-014552.sql` / `prod-data-20261210-014552.sql`; before B `prod-schema-20261210-020034.sql` / `prod-data-20261210-020034.sql`. Next: step 4 (crew-read RLS).
Order used: **Migration A** (`20261213100000_day14_public_rate_limits.sql`: `public_rate_limits` + `_public_allow`, additive) -> **code** (`src/lib/supabase/publicRpc.ts`, six wrappers, server-derived HMAC IP key) -> **Migration B** (`20261213110000_day14_public_rpc_revoke.sql`: revoke `anon` and `authenticated` execute on the six). Each is its own production step with a backup and a stop. Down scripts: `supabase/rollbacks/20261213100000_...down.sql` (run only after the code is reverted) and `20261213110000_...down.sql`.
Limits (per IP key / per token or slug): `studio_read` 120 per 10 min / 1200 per hour; `enquiry_submit` 10 per 10 min / 60 per hour (inner `submit_enquiry` limits unchanged); `quote_read` 300 per 10 min / 600 per hour; `quote_viewed` 60 / 120; `quote_accept` 10 per 10 min / 10 per hour; `quote_changes` 5 per 10 min / 10 per day. No IP or no `RATE_LIMIT_SECRET`: shared `unknown` bucket at 4x the per-IP number, per-token limits still apply. Refused calls are not logged.
Rate-limited `/e` and `/q` pages show "Please try again in a few minutes" (never "not found"), are `no-store` (dynamic pages) and `noindex`. **Status stays 200:** the App Router cannot set a 429 from a page (only `notFound()`-style statuses exist), so a real 429 would need the gate in `proxy.ts`; not done on purpose (it would count prefetches and Server Actions). Link-preview fetchers on a shared IP get a generic, unindexed title instead of "Quote not found".
Residual risk: a botnet with many IPs can still fill the per-studio enquiry cap (30 per hour, inside `submit_enquiry`); real visitors then see the friendly "try again later" outcome, no lead is lost silently.
Checks: `scripts/check-anon-rpc.ts <url> <anon-key>` (anon key only; every call must be refused), `rpc_test.sql` section 26, `e2e/public-rpc.spec.ts`. `audit.sql` now FAILs on any anon-callable function. `src/lib/supabase/public.ts` (the anon client) was deleted: nothing uses it.

### Day 14 step 4: crew-read RLS and storage (built locally, not yet on production)
Migration `20261214100000_day14_crew_read_rls.sql` (down script in `supabase/rollbacks/`). Three hardened helpers (`security definer`, `search_path=''`, authenticated only): `is_my_event`, `is_my_project`, `shares_event_with`. Crew now read: their own `event_crew` rows only (never a teammate's slot); events they are on; projects with an event, deliverable or client request assigned to them (the project row only, never its other events); themselves and teammates on their own events in `team_members`; their own `studio_members` row and profile. Owner/manager only now: `services` and `deliverable_types` (price lists), `profiles` of co-members (emails, phones), all `studio-assets` writes (the bucket is public, so logos still load). The three rate-limit tables' id sequences lost their `anon`/`authenticated` privileges. `v_crew_clashes` is security-invoker and follows automatically.
Tests: `rpc_test.sql` 27a-h; `e2e/crew-access.spec.ts` (real crew password logins; run on the demo server with `npx playwright test -c playwright.demo.config.ts`, or in the main suite). Older rpc_test checks 8b, 15d and 16h expected crew to read everything and were updated (an unassigned crew login now reads nothing).
**Survey of every SELECT / members_read policy and every bucket (2026-12-10), what crew could read before:** `projects`, `events`, `event_crew`, `team_members` (fixed); `studio_members` and `profiles` (emails and phones of every co-member, fixed); `services` and `deliverable_types` (prices, fixed); `studios` (see below); `crew_roles` (day rates, step 5). No invites, audit/activity logs or notifications tables exist. Share and portal tokens live in `project_private` and `quotes`, already owner/manager only. Storage: one bucket, `studio-assets` (public, 5 MB, png/jpeg/webp/pdf), one policy (fixed). `anon` holds table grants on `storage.objects` and `storage.buckets` from the platform defaults, but RLS is on and no policy names `anon`.
**Left open on purpose (a fix bigger than a policy):** crew can still read the whole `studios` row: GSTIN, UPI id and payee name, `plan`, `survey`, default terms, address, email. None of it is secret from clients (UPI id and GSTIN are printed on quotes), but they are business settings. Fixing it means moving those columns into a manager-only table (like `project_private`) and changing the settings, quote PDF, public quote and portal code: show the owner before doing it. Teammates' `team_members` rows also expose `member_type`, `priority`, `active`, `user_id`, `show_phone_to_client` and `default_crew_role_id` (not phone or rate); trimming that needs an RPC and a new UI, so it is not done.

### Enquiry form honeypot (Day 14, built locally)
The trap field was an off-screen input literally named and labelled "Company": browsers and password managers autofill that, which would silently drop a real couple's enquiry as a bot ("Thanks" shown, nothing saved). It is now `hp_ref` ("Leave this empty"), `inert` (no focus, no clicks, out of the accessibility tree) and still off-screen. The server accepts BOTH names as the trap (`honeypotTripped`, `src/features/enquiry-form/honeypot.ts`), so a page cached across a deploy that still posts `company` is handled: filled = bot, empty = a real enquiry. Remove the old name after a few weeks. Trade-off: `inert` also stops bots that drive a real browser and type into every field; script bots that post or set fields by name are still caught, and the 2-second fill rule and the rate limits remain. **Same change on the client-portal request form** (`RequestsCard.tsx`, field `hp_ref`, both names accepted); the helper now lives in `src/lib/honeypot.ts`.

### Day 14 audit baseline (findings, 2026-12-10)
`npm audit`: 0 vulnerabilities. Supabase advisors on production: 53 warnings, 0 errors. `audit.sql` on production: 4 FAIL (all `is_demo` writable on `leads` and `clients`, fixed by step 2), 16 WARN, 114 INFO.
Open, **not on the original list** (decide where each goes):
1. **Storage write policy is for every studio member.** `studio_assets_write` lets crew upload, overwrite and delete anything under their studio's folder (for example the logo). Restrict it to owner and manager (add to the crew-read step). The bucket is public by design (logos by URL).
2. **Six anon-callable RPCs, not five:** `get_public_studio(text)` is also executable by `anon` (the `/e` page's studio lookup). Include it in the step 3 wrappers.
3. **Eight older security-definer functions have `search_path=public`** instead of an empty path: `_convert_quote`, `accept_quote`, `convert_quote_to_project`, `create_studio`, `handle_new_user`, `has_studio_role`, `is_slug_available`, `is_studio_member`. Low risk but not the project standard. Set `search_path=''` and schema-qualify their bodies (do `accept_quote` in step 3, the rest in a hardening migration with tests).
4. **Three functions are executable by PUBLIC by default:** `today_ist()` (also flagged by the advisor for a mutable search_path), `new_token()` and the trigger function `event_crew_check_member()`. Harmless but revoke from PUBLIC and pin the search_path.
5. **Platform default privileges:** objects created by `supabase_admin` in `public` (anything made in the Supabase dashboard) start with full privileges for `anon` and `authenticated`. Never create tables in the dashboard; every migration revokes explicitly. (Locally only, the `postgres` role also defaults sequences to `w` for `anon`/`authenticated`; production does not.)
6. **Advisors, performance:** `auth_rls_initplan` on `profiles` (two policies: wrap `auth.uid()` in `(select auth.uid())`), and `multiple_permissive_policies` on `client_requests`, `crew_roles`, `deliverable_types`, `deliverables`, `footage_logs`, `services`, `studio_members` and `team_members`. Merge them when each table is touched in the crew-read and rates steps.
7. **Advisors, auth:** leaked-password protection is off. The app is Google-only, so it does not apply today.
8. **35 authenticated-callable security-definer functions** are flagged by the advisor. By design (each checks the caller's role inside); the audit lists them so a new one shows up as a diff.
9. `profiles_update` has no studio scope: it is self-only by id, which is correct. `portal_rate_limits` and `enquiry_rate_limits` have RLS on and no policy, so only the server can use them (correct).

### Pre-launch checklist (for the owner)
- [ ] Publish the Google OAuth consent screen to production (out of "testing" mode).
- [ ] Turn on 2FA for the Vercel account.
- [ ] Set the real UPI ID and studio logo (Settings, then Payments and Studio).
- [ ] Delete the "ZZ Day9 Test" project. **Only with the owner's explicit yes**, and check it exists on production first.
- [ ] Fill the `[placeholders]` in `/privacy` and `/terms` (entity name, contact email, address, date, governing law).
- [ ] Upgrade Supabase to Pro (daily backups; consider the point-in-time recovery add-on).
- [ ] Do not set any `AI_INTAKE_*` variable (AI intake is deferred to v2).
**Step 5 (crew_roles rates): done. Stages 1, 2a, 2b and 3 are all on production (2026-12-12).** New owner/manager-only table `crew_role_rates` (1:1 with `crew_roles`). Stage 1 `20261215100000` (table, backfill with count/sum checks, permanent insert trigger `crew_roles_default_rate`, temporary two-way sync triggers: security definer, `search_path=''`, no execute for anon/authenticated/PUBLIC, recursion guard tested both ways); on production before 2026-12-12. Stage 2a `20261215110000` (`add_crew_slot` reads the new table, raises `rate missing for this crew role` if the row is absent); applied to production 2026-12-12 with a fresh backup and before/after snapshots: only `add_crew_slot` differed, its ACL did not, `audit.sql` 0 FAIL, full `rpc_test.sql` (28a-f) passed. Stage 2b is code (settings, quote builder, project crew tab; readers go through `src/features/settings/roleRates.ts`, log and show "Rate missing", never a silent 0); pushed 2026-12-12 (`44ac817`) and live on Vercel. Stage 3 `20261216100000` (contract; down script in `supabase/rollbacks/`), applied to production 2026-12-12 after a fresh backup: its guards passed, the diff showed only the two sync triggers and functions and the two columns gone, `audit.sql` 0 FAIL, full `rpc_test.sql` ALL PASSED (28a-f), and the snapshots were identical after the rollback-only test. It: first checks that every role has a rate row and no `crew_roles` rate differs from `crew_role_rates` (raises and rolls back otherwise; both guards were exercised locally), then drops the two sync triggers and their functions, then drops `crew_roles.full_day_rate` and `half_day_rate`. The insert trigger stays. The down script re-adds the columns, copies every value back from `crew_role_rates`, checks them and recreates the sync triggers (round trip tested locally: 114 roles, 494000 / 296500 before and after). Types are regenerated, so the build fails if code still reads the old columns (none did; only the crew-access spec did, now flipped: a crew read of `crew_roles?select=full_day_rate` gets 400 and `select=*` returns exactly `id, studio_id, name, sort_order, created_at`). `rpc_test.sql` section 28 now checks the contract (28c columns, triggers and functions gone; 28d no role can read an old column) and `audit.sql` makes any rate column readable on `crew_roles` a FAIL (the two WARNs are gone). Writers of the old columns found earlier: `create_studio` (default roles, covered by the insert trigger), `saveCrewRoles`, `scripts/seed-demo.ts`, `e2e/global-setup.ts`; `load_demo_wedding`, `reorder_freelancers`, `save_quote` only reference roles. Lesson: PostgREST `upsert` updates every payload column on conflict, so with column grants the settings action updates rates in place and inserts only a missing row. Money snapshots (SQL totals and the three Finances CSV hashes) are identical before and after each stage. Crew can no longer read any rate from `crew_roles` on production (the columns are gone).

**Steps 6 to 9 (built locally, not pushed, 2026-12-12).** 6: crew get a real HTTP 404 (not a redirect, not a 200 `notFound()` from a streaming page) on `/app/enquiries` (+ `[id]`, `import`, `import/upload`), `/app/quotes` (+ `[id]`, `[id]/pdf`), `/app/team`, `/app/settings` and every tab, `/app/projects/new` and `/app/calendar/export`, besides the money paths: the list is `src/lib/crewBlockedPaths.ts`, used by the proxy (paths are decoded and dot-resolved first), and `requireRole` now calls `notFound()`. The in-app answer is the same page a missing page gets. A POST of a Server Action to a blocked page is refused with 400 (unknown action) and every real action checks the role and RLS again. 7: links that look like buttons use `LinkButton` (plain link, no `role="button"`); a unit test fails on `<Button render={<Link />} nativeButton={false}>`. 8: the demo sign-in route is `src/app/auth/demo/route.demo.ts`, a route only in the development-server phase (`next.config.ts`, by phase, not by variable); `next build` has no `/auth/demo` route (route table, `.next/server/app/auth`, no `DEMO_LINK` in the bundle) and `next start` with `DEMO_LINK=1` and a local Supabase URL still answers 404. 9: the CSV import runs through the route handler `POST /app/enquiries/import/upload` (multipart; steps analyze, preview, confirm; undo stays a Server Action): signed out is a plain 401 (from the proxy and the route), same-origin needs `Origin` and `Sec-Fetch-Site: same-origin` (403 otherwise), crew get 404, the file is at most 2 MB (413 before the body is read when Content-Length says so, while it is read when there is none, and by file size), and it uses the same schemas, parser, plan, `import_leads` and `undo_import` as before. `serverActions.bodySizeLimit` is gone (the default 1 MB is back). The route, service and client never log. After a deploy mismatch the wizard says "Reload the page and try again."

- [ ] **Open after step 4 (decide before inviting crew):** (1) crew can still read the whole `studios` row (GSTIN, UPI id and payee, plan, survey, default terms, address, email): fixing it means moving those columns to a manager-only table and changing settings, quote PDF, public quote and portal code. (2) A teammate's `team_members` row, visible on shared events, also exposes `member_type`, `priority`, `active`, `user_id`, `show_phone_to_client` and `default_crew_role_id` (never phone or rate): trimming that needs an RPC and new UI. Plus the `crew_roles` day rates (step 5).

**Step 10 (security headers): pushed 2026-12-12/13; the CSP is Report-Only with a fallback policy.** Headers live in `src/lib/securityHeaders.ts`. Enforced everywhere: `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Permissions-Policy` and a CSP of only `frame-ancestors 'none'; base-uri 'self'; object-src 'none'`. `/q` and `/p` keep `no-referrer`, `noindex` and `no-store`; HSTS is Vercel's. The full CSP is Report-Only. **The nonce-based CSP does not work on Vercel's build of Next 16:** production renders `"nonce":"$undefined"` on Next's scripts even though the render sees the request headers (`content-security-policy`, `content-security-policy-report-only` and `x-nonce` were all present, checked with a temporary diagnostic), while `next start` locally nonces every script. So the Report-Only policy uses `script-src 'self' 'unsafe-inline'` (no nonce, no `strict-dynamic`). **Full CSP enforcement is deferred until a Next or Vercel update** (retry the nonce policy then: crawl first, then a production curl comparison of header nonce versus `<script nonce>`). `npx playwright test -c playwright.csp.config.ts` is the crawl: production build, zero `securitypolicyviolation`, and it fails on any script from another host.
