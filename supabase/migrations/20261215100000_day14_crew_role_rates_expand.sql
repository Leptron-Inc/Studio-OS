-- Day 14 step 5, stage 1 (EXPAND): crew day rates move to an owner/manager-only table.
-- Additive only: the old crew_roles.full_day_rate / half_day_rate stay and nothing reads the new table yet.
--
--   crew_role_rates   one row per crew role (1:1, same studio). RLS: owner and manager only; crew and anon get nothing.
--   backfill          every existing role is copied (zeros included); the migration aborts if counts or sums differ.
--   triggers          (a) crew_roles_default_rate (permanent): every new role gets a zero rate row (create_studio, settings).
--                     (b) crew_roles_rates_sync and crew_role_rates_sync (TEMPORARY, dropped in stage 3): keep the old
--                         columns and the new table equal in both directions, so old code and new code can run side by side
--                         and a code rollback finds current values. Each side writes only when the values differ, so a write
--                         never bounces back (the recursion guard); rpc_test 28 proves it in both directions.
-- All three trigger functions: security definer, search_path = '', not executable by anon, authenticated or PUBLIC.
begin;

create table if not exists public.crew_role_rates (
  crew_role_id   uuid primary key,
  studio_id      uuid not null,
  full_day_rate  numeric(12,2) not null default 0 check (full_day_rate >= 0),
  half_day_rate  numeric(12,2) not null default 0 check (half_day_rate >= 0),
  updated_at     timestamptz not null default now(),
  constraint crew_role_rates_role_fk foreign key (crew_role_id, studio_id)
    references public.crew_roles (id, studio_id) on delete cascade
);
create index if not exists crew_role_rates_studio_idx on public.crew_role_rates (studio_id);

alter table public.crew_role_rates enable row level security;
drop policy if exists managers_all on public.crew_role_rates;
create policy managers_all on public.crew_role_rates for all to authenticated
  using (public.has_studio_role(studio_id, array['owner','manager']::public.member_role[]))
  with check (public.has_studio_role(studio_id, array['owner','manager']::public.member_role[]));

-- This project grants nothing by default: owner/manager (through the policy) read, add and change the two rates only.
revoke all on public.crew_role_rates from public, anon, authenticated;
grant select on public.crew_role_rates to authenticated;
grant insert (crew_role_id, studio_id, full_day_rate, half_day_rate) on public.crew_role_rates to authenticated;
grant update (full_day_rate, half_day_rate, updated_at) on public.crew_role_rates to authenticated;
grant all on public.crew_role_rates to service_role;

-- Backfill (before the sync triggers exist), then prove nothing was lost
insert into public.crew_role_rates (crew_role_id, studio_id, full_day_rate, half_day_rate)
  select id, studio_id, full_day_rate, half_day_rate from public.crew_roles
  on conflict (crew_role_id) do nothing;

do $$
declare a record; b record;
begin
  select count(*) n, coalesce(sum(full_day_rate), 0) f, coalesce(sum(half_day_rate), 0) h into a from public.crew_roles;
  select count(*) n, coalesce(sum(full_day_rate), 0) f, coalesce(sum(half_day_rate), 0) h into b from public.crew_role_rates;
  if a.n <> b.n or a.f <> b.f or a.h <> b.h then
    raise exception 'rate backfill mismatch: roles % / % / %, rates % / % / %', a.n, a.f, a.h, b.n, b.f, b.h;
  end if;
  if exists (select 1 from public.crew_roles r join public.crew_role_rates q on q.crew_role_id = r.id
              where (r.full_day_rate, r.half_day_rate) is distinct from (q.full_day_rate, q.half_day_rate)) then
    raise exception 'rate backfill mismatch: a role differs from its copy';
  end if;
end $$;

-- (a) permanent: a role always has a rate row (zero until the owner sets it)
create or replace function public.crew_roles_default_rate()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.crew_role_rates (crew_role_id, studio_id) values (new.id, new.studio_id)
  on conflict (crew_role_id) do nothing;
  return null;
end $$;
drop trigger if exists crew_roles_default_rate on public.crew_roles;
create trigger crew_roles_default_rate after insert on public.crew_roles
  for each row execute function public.crew_roles_default_rate();

-- (b) temporary, old columns -> new table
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

-- (b) temporary, new table -> old columns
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

revoke execute on function public.crew_roles_default_rate() from public, anon, authenticated;
revoke execute on function public.crew_roles_rates_sync()   from public, anon, authenticated;
revoke execute on function public.crew_role_rates_sync()    from public, anon, authenticated;

commit;
