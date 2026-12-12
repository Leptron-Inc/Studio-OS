-- Undo of 20261216100000_day14_crew_role_rates_contract.sql: puts the state back to just after stage 2a. NOT applied
-- automatically; run by hand only with the owner's go-ahead.
--   * re-adds crew_roles.full_day_rate / half_day_rate (numeric(12,2) not null default 0, as in 0001_init)
--   * copies every value back from crew_role_rates, and aborts if any role has no rate row or any copy differs (no data lost)
--   * recreates the two temporary sync triggers and their functions exactly as in 20261215100000
-- The columns come back at the end of the table (column order is not part of any contract). crew_roles has table-level
-- grants, so authenticated reads the old columns again until the contract is re-applied. The permanent insert trigger
-- crew_roles_default_rate was never dropped.
begin;

alter table public.crew_roles
  add column if not exists full_day_rate numeric(12,2) not null default 0,
  add column if not exists half_day_rate numeric(12,2) not null default 0;

update public.crew_roles r
   set full_day_rate = q.full_day_rate, half_day_rate = q.half_day_rate
  from public.crew_role_rates q
 where q.crew_role_id = r.id
   and (r.full_day_rate, r.half_day_rate) is distinct from (q.full_day_rate, q.half_day_rate);

do $$
begin
  if exists (select 1 from public.crew_roles r where not exists (select 1 from public.crew_role_rates q where q.crew_role_id = r.id)) then
    raise exception 'rollback aborted: a crew role has no crew_role_rates row, its old rate cannot be restored';
  end if;
  if exists (select 1 from public.crew_roles r join public.crew_role_rates q on q.crew_role_id = r.id
              where (r.full_day_rate, r.half_day_rate) is distinct from (q.full_day_rate, q.half_day_rate)) then
    raise exception 'rollback aborted: restored rates differ from crew_role_rates';
  end if;
end $$;

create or replace function public.crew_roles_rates_sync()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.crew_role_rates (crew_role_id, studio_id, full_day_rate, half_day_rate)
  values (new.id, new.studio_id, new.full_day_rate, new.half_day_rate)
  on conflict (crew_role_id) do update
    set full_day_rate = excluded.full_day_rate, half_day_rate = excluded.half_day_rate, updated_at = now()
    where (public.crew_role_rates.full_day_rate, public.crew_role_rates.half_day_rate)
          is distinct from (excluded.full_day_rate, excluded.half_day_rate);
  return null;
end $$;
drop trigger if exists crew_roles_rates_sync on public.crew_roles;
create trigger crew_roles_rates_sync after insert or update of full_day_rate, half_day_rate on public.crew_roles
  for each row execute function public.crew_roles_rates_sync();

create or replace function public.crew_role_rates_sync()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.crew_roles
     set full_day_rate = new.full_day_rate, half_day_rate = new.half_day_rate
   where id = new.crew_role_id
     and (full_day_rate, half_day_rate) is distinct from (new.full_day_rate, new.half_day_rate);
  return null;
end $$;
drop trigger if exists crew_role_rates_sync on public.crew_role_rates;
create trigger crew_role_rates_sync after insert or update of full_day_rate, half_day_rate on public.crew_role_rates
  for each row execute function public.crew_role_rates_sync();

revoke execute on function public.crew_roles_rates_sync() from public, anon, authenticated;
revoke execute on function public.crew_role_rates_sync()  from public, anon, authenticated;

commit;
