# Demo studio (local only)

A fully fake studio, "Demo Studio", on a **local** Supabase stack in Docker. Use it to click through the app with realistic data. It never touches production.

## Safety rules (enforced in code)

- Everything runs against `http://127.0.0.1:54321` through `.env.test` (git-ignored). Production keys are never read: scripts ignore `.env.local` and the shell environment.
- Every demo script checks the Supabase URL first and exits with an error unless it is `127.0.0.1` or `localhost` (`scripts/localGuard.ts`, unit tested). The Supabase CLI is never run with `--remote`, `--linked` or `--db-url`.
- All names are placeholders (Sample, Example, Demo, Testcase, Placeholder), emails are `@example.com`, phones are fictional `+120255501xx`.

## Steps

1. Install and start Docker Desktop.
2. First time only: `npm install`.
3. `npm run demo:start` starts the stack, replays every migration, writes `.env.test` and seeds the data. The logins are printed at the end.
4. `npm run demo:dev` starts the app on http://localhost:3200 against the local stack.
5. The app signs in with Google only, so open a signed-in browser with `npm run demo:login -- owner` (or `manager`, `crew1`, `crew2`).
   To sign in from any browser or phone on this machine instead, run `npm run demo:link -- owner` (or `manager`, `crew1`, `crew2`). It prints a one-time `http://localhost:3200/auth/demo?token_hash=...` URL; open it once. The route only works on the dev server started by `npm run demo:dev` (it needs `DEMO_LINK=1`, a non-production build and a local Supabase URL) and returns 404 everywhere else. It lives in `src/app/auth/demo/route.demo.ts`, which `next.config.ts` turns into a route only in the development-server phase: a production build (`next build`, Vercel) has no `/auth/demo` route at all, whatever variables are set.
6. `npm run demo:shots` saves screenshots of every role to `demo-shots/` and prints an access report (crew must never see money; Finances must be a 404 for crew).
7. `npm run demo:reset` wipes the local database and seeds it again. `npm run demo:seed` only seeds; running it twice does not duplicate (it stops if Demo Studio exists).
8. `npm run demo:stop` stops the Docker stack.

Supabase Studio (database browser): http://127.0.0.1:54323. Local email inbox: http://127.0.0.1:54324.

## Logins (local only)

| Role | Email | Password |
|---|---|---|
| Owner | owner@demo-studio.example.com | demo-owner-pass |
| Manager | manager@demo-studio.example.com | demo-manager-pass |
| Crew (Kiran Demo, candid) | crew1@demo-studio.example.com | demo-crew1-pass |
| Crew (Mohan Sample, cinematographer) | crew2@demo-studio.example.com | demo-crew2-pass |

## What is in it (all dates are relative to today, IST)

- 15 enquiries across every stage (new, contacted, quoted, won, lost) and 8 quotes (draft, sent, changes requested, expired, accepted).
- 15 projects: 7 upcoming (events up to ~6 months ahead, some today and this week), 1 in post-production, completed ones, 1 archived, 1 cancelled. Two crew double-bookings (red on the calendar); the cancelled project shares a crew member on purpose and is not counted as a clash.
- Crew slots with rates, 9 team members (1 inactive), payment schedules, 28 receipts (3 voided), overdue instalments, 37 expenses in all categories, 71 crew payouts (54 paid), deliverables in every status, client requests, 2 packages.
- 12 months of receipts and expenses, and events in the last 12 weeks so the dashboard heatmap fills.

## Running the e2e tests

`npx playwright test` also runs only against the local stack (`.env.test`). The public enquiry form rate-limits to 5 per 10 minutes per network, so running the suite twice in a row can fail at "Thanks". Clear it on the local database: `npx supabase db query "delete from public.enquiry_rate_limits"`. Also run `npx supabase db query -f supabase/tests/rpc_test.sql` for the RLS/grants checks (it rolls back and reports `ALL PASSED` in its message).

## Troubleshooting

- `supabase start` fails to pull `postgrest:v17.1`: the file `supabase/.temp/rest-version` (git-ignored, written by `supabase link`) holds a tag that is not published. Put a real tag in it, e.g. `v14.8`. This only affects which image the local stack uses.
- Port 3200 busy or Next says another dev server is running: stop the old one. Playwright starts its own server on :3100, so stop `demo:dev` before running the e2e tests.


## After `supabase link`: keep `supabase/.temp/rest-version` valid

`supabase link` (and `supabase start` after it) writes the hosted project's component versions into `supabase/.temp/` (git-ignored). The file `rest-version` has held `v17.1`, which is **not a published PostgREST image tag**, so `supabase start` fails with "failed to pull docker image ... postgrest:v17.1". If a later link rewrites it, put a real tag back:

```
printf 'v14.8' > supabase/.temp/rest-version
```

Check which tags exist with `docker manifest inspect public.ecr.aws/supabase/postgrest:v14.8`. This changes only the local Docker image, never production.

## Client portal links

`npm run demo:portal` prints the client page link of the demo weddings (open them in a private window, signed out), with a note on what each shows: part-paid, overdue, fully paid, a switched-off page and a cancelled project. Needs `npm run demo:dev` running. Run `npm run demo:reset` once after pulling Day 11 so the seed switches one page off.

## Day 12: trying "Load demo wedding"
`npm run demo:reset` also creates an EMPTY studio, "Fresh Studio (demo)", with its own owner login `fresh@demo-studio.example.com` / `demo-fresh-pass` (`npm run demo:login -- fresh`, or `demo:link -- fresh`). Its dashboard offers "Load demo wedding" and "Add your first enquiry". The main Demo Studio has real-looking data, so it can't load the demo (the database refuses). After loading, the banner has "Remove demo". `node scripts/dash-shots.ts` (demo server running) saves dashboard screenshots to `demo-shots/`.
