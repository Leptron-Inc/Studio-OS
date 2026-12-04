-- =====================================================================
-- Table privileges.
-- This project doesn't auto-grant SELECT/INSERT/UPDATE/DELETE on new tables,
-- so 0001_init left `authenticated` unable to touch any table (RLS never ran).
-- RLS decides which rows; these grants decide whether a role may use the table.
-- Rule from now on (CLAUDE.md): every new table migration enables RLS, adds its
-- policies, and grants explicitly. No default privileges for anon/authenticated.
-- =====================================================================

-- ---------- Start clean ----------------------------------------------
-- The platform default gave anon/authenticated TRUNCATE, REFERENCES, TRIGGER,
-- MAINTAIN on every table. TRUNCATE ignores RLS. Remove all of it.
revoke all on all tables in schema public from anon, authenticated;

-- Future tables created by postgres: stop handing those privileges out too.
-- (This only revokes; nothing is granted by default.)
alter default privileges for role postgres in schema public
  revoke all on tables from anon, authenticated;

-- ---------- authenticated: only what the app does --------------------
-- studios: created only by create_studio(); never deleted from the app.
-- Column-level UPDATE so nobody can change plan, slug, created_by or id.
grant select on public.studios to authenticated;
grant update (name, logo_url, whatsapp, email, address, city, gstin, upi_id,
              upi_payee_name, default_terms, survey, onboarding_completed)
  on public.studios to authenticated;

-- profiles: created by the auth trigger; users edit their own name/phone/avatar.
grant select on public.profiles to authenticated;
grant update (full_name, phone, avatar_url) on public.profiles to authenticated;

-- studio_members: rows created by create_studio() (invites will be an RPC too).
-- Owners change roles and remove members (members_owner_write policy).
grant select, delete on public.studio_members to authenticated;
grant update (role) on public.studio_members to authenticated;

-- Business tables: full CRUD, rows limited by the RLS policies in 0001_init.
grant select, insert, update, delete on
  public.crew_roles, public.services, public.deliverable_types, public.packages,
  public.payment_split_items, public.team_members,
  public.clients, public.leads, public.quotes, public.quote_events, public.quote_lines,
  public.projects, public.events, public.event_crew, public.deliverables,
  public.footage_logs, public.client_requests,
  public.payments, public.expenses, public.crew_payouts
  to authenticated;

-- ---------- Views ----------------------------------------------------
-- v_project_finance reads projects (crew can read those), so without a filter
-- crew would get one row per project with total_amount. Owner/manager only.
create or replace view public.v_project_finance with (security_invoker = true) as
select p.id as project_id,
       p.studio_id,
       p.name,
       p.status,
       p.total_amount,
       pay.received,
       pay.balance_due,
       pay.overdue,
       pay.next_due_date,
       coalesce(po.payouts, 0)  as crew_payouts,
       coalesce(ex.expenses, 0) as expenses,
       pay.received - coalesce(po.payouts, 0) - coalesce(ex.expenses, 0) as profit
from public.projects p
cross join lateral (
  select coalesce(sum(x.paid_amount), 0) as received,
         coalesce(sum(x.amount - x.paid_amount) filter (where x.status <> 'waived'), 0) as balance_due,
         coalesce(sum(x.amount - x.paid_amount)
                  filter (where x.status in ('due', 'partially_paid') and x.due_date < public.today_ist()), 0) as overdue,
         min(x.due_date) filter (where x.status in ('due', 'partially_paid')) as next_due_date
  from public.payments x where x.project_id = p.id
) pay
left join lateral (select sum(c.amount) as payouts from public.crew_payouts c where c.project_id = p.id) po on true
left join lateral (select sum(e.amount) as expenses from public.expenses e where e.project_id = p.id) ex on true
where public.has_studio_role(p.studio_id, array['owner','manager']::public.member_role[]);

-- security_invoker views also need SELECT on the underlying tables (granted above).
grant select on public.v_crew_clashes, public.v_project_finance to authenticated;

-- ---------- service_role: server-side only (webhooks, cron) ----------
-- Bypasses RLS, but still needs table privileges. Never used from the browser.
grant all on all tables in schema public to service_role;

-- anon: no table access at all. Public pages use the security-definer RPCs.
