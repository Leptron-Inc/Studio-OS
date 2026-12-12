-- Day 14 step 5, stage 3 (CONTRACT): crew day rates leave crew_roles for good.
-- Expand was 20261215100000 (crew_role_rates + temporary sync triggers), the readers moved in 20261215110000 and the app code.
-- This migration:
--   1. verifies, and aborts (everything rolls back) unless: every crew role has a rate row, and no crew_roles rate value
--      differs from its crew_role_rates row. Nothing is dropped before both checks pass.
--   2. drops the two temporary sync triggers and their functions (crew_roles_rates_sync, crew_role_rates_sync).
--   3. drops crew_roles.full_day_rate and crew_roles.half_day_rate. Crew can no longer read any rate from crew_roles.
-- Kept on purpose: the permanent insert trigger crew_roles_default_rate, so every new role still gets a zero rate row.
-- Undo: supabase/rollbacks/20261216100000_day14_crew_role_rates_contract.down.sql (copies the values back, loses nothing).
begin;

do $$
declare v_missing int; v_diff int;
begin
  select count(*) into v_missing from public.crew_roles r
   where not exists (select 1 from public.crew_role_rates q where q.crew_role_id = r.id);
  if v_missing > 0 then
    raise exception 'contract aborted: % crew role(s) have no crew_role_rates row', v_missing;
  end if;

  select count(*) into v_diff from public.crew_roles r join public.crew_role_rates q on q.crew_role_id = r.id
   where (r.full_day_rate, r.half_day_rate) is distinct from (q.full_day_rate, q.half_day_rate);
  if v_diff > 0 then
    raise exception 'contract aborted: % crew role(s) have rates that differ from crew_role_rates', v_diff;
  end if;
end $$;

drop trigger if exists crew_role_rates_sync on public.crew_role_rates;
drop trigger if exists crew_roles_rates_sync on public.crew_roles;
drop function if exists public.crew_role_rates_sync();
drop function if exists public.crew_roles_rates_sync();

alter table public.crew_roles drop column full_day_rate, drop column half_day_rate;

commit;
