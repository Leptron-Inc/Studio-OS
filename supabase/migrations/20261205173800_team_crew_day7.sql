-- =====================================================================
-- Day 7: team roster + crew assignment.
--  1. team_members: crew can read the roster but NOT phone or day_rate.
--     (Everyone is the `authenticated` role, so this is done with column grants;
--     owners/managers read the full rows through list_roster().)
--  2. event_crew: studio-safe FKs, day_type (full/half), only owner/manager write.
--     The slot's pay rate is money: it lives in event_crew_private (owner/manager).
--  3. One clash rule, used by both v_crew_clashes and crew_conflicts():
--     same person, same date, other event, and either a different project or
--     overlapping times (both events have start and end). Cancelled projects
--     don't count. A warning only, never a block.
--  4. RPCs (studio and role derived from the row being touched and auth.uid(),
--     never from an argument): list_roster, crew_conflicts, reorder_freelancers,
--     add_crew_slot.
-- One migration file = one transaction (supabase db push).
-- =====================================================================

-- ---------- 1. team_members -------------------------------------------
alter table public.team_members add constraint team_members_id_studio_key unique (id, studio_id);
alter table public.team_members add constraint team_members_values check (
  length(btrim(name)) between 1 and 80
  and coalesce(length(role_title), 0) <= 60
  and priority >= 0
  and (day_rate is null or (day_rate >= 0 and day_rate = trunc(day_rate))));

revoke select, insert, update, delete on public.team_members from authenticated;
grant select (id, studio_id, user_id, name, role_title, member_type, default_crew_role_id,
              priority, show_phone_to_client, active, created_at)
  on public.team_members to authenticated;
-- No delete: members are deactivated (assignments and payouts keep their history).
grant insert (studio_id, name, phone, role_title, member_type, default_crew_role_id,
              day_rate, priority, show_phone_to_client, active)
  on public.team_members to authenticated;
grant update (name, phone, role_title, member_type, default_crew_role_id,
              day_rate, priority, show_phone_to_client, active)
  on public.team_members to authenticated;

-- ---------- 2. event_crew ---------------------------------------------
alter table public.crew_roles add constraint crew_roles_id_studio_key unique (id, studio_id);
alter table public.event_crew add constraint event_crew_id_studio_key unique (id, studio_id);

alter table public.event_crew
  add column day_type text not null default 'full' check (day_type in ('full', 'half')),
  add constraint event_crew_label_len check (length(btrim(slot_label)) between 1 and 80);

-- A slot can only point at a member / role of the same studio (set null clears only the pointer).
alter table public.event_crew drop constraint event_crew_team_member_id_fkey,
  add constraint event_crew_member_studio_fkey
  foreign key (team_member_id, studio_id) references public.team_members (id, studio_id)
  on delete set null (team_member_id);
alter table public.event_crew drop constraint event_crew_crew_role_id_fkey,
  add constraint event_crew_role_studio_fkey
  foreign key (crew_role_id, studio_id) references public.crew_roles (id, studio_id)
  on delete set null (crew_role_id);

-- Slots are created by add_crew_slot() / quote conversion; edits are limited to these columns.
revoke insert, update on public.event_crew from authenticated;
grant update (crew_role_id, team_member_id, slot_label, call_time, confirmed, day_type)
  on public.event_crew to authenticated;

-- Only active members can be newly assigned (existing assignments stay when deactivated).
create function public.event_crew_check_member() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.team_member_id is not null
     and (tg_op = 'INSERT' or new.team_member_id is distinct from old.team_member_id)
     and not exists (select 1 from public.team_members m
                     where m.id = new.team_member_id and m.studio_id = new.studio_id and m.active) then
    raise exception 'this team member is inactive';
  end if;
  return new;
end $$;
create trigger event_crew_check_member before insert or update on public.event_crew
  for each row execute function public.event_crew_check_member();

-- ---------- 2b. event_crew_private: the slot's pay rate (money) --------
create table public.event_crew_private (
  event_crew_id  uuid primary key,
  studio_id      uuid not null references public.studios(id) on delete cascade,
  rate           numeric(12,2) not null check (rate >= 0 and rate = trunc(rate)),
  constraint event_crew_private_slot_fkey
    foreign key (event_crew_id, studio_id) references public.event_crew (id, studio_id) on delete cascade
);
alter table public.event_crew_private enable row level security;
create policy managers_read on public.event_crew_private for select to authenticated
  using (public.has_studio_role(studio_id, array['owner','manager']::public.member_role[]));
create policy managers_insert on public.event_crew_private for insert to authenticated
  with check (public.has_studio_role(studio_id, array['owner','manager']::public.member_role[]));
create policy managers_update on public.event_crew_private for update to authenticated
  using (public.has_studio_role(studio_id, array['owner','manager']::public.member_role[]))
  with check (public.has_studio_role(studio_id, array['owner','manager']::public.member_role[]));
create policy managers_delete on public.event_crew_private for delete to authenticated
  using (public.has_studio_role(studio_id, array['owner','manager']::public.member_role[]));
grant select, delete on public.event_crew_private to authenticated;
grant insert (event_crew_id, studio_id, rate) on public.event_crew_private to authenticated;
grant update (rate) on public.event_crew_private to authenticated;
grant all on public.event_crew_private to service_role;

-- ---------- 3. the clash rule ------------------------------------------
create function public.events_conflict(
  a_project uuid, a_start time, a_end time, b_project uuid, b_start time, b_end time)
returns boolean language sql immutable parallel safe set search_path = '' as $$
  select a_project is distinct from b_project
      or (a_start is not null and a_end is not null and b_start is not null and b_end is not null
          and extract(epoch from a_start) / 60
                < extract(epoch from b_end) / 60 + case when b_end < b_start then 1440 else 0 end
          and extract(epoch from b_start) / 60
                < extract(epoch from a_end) / 60 + case when a_end < a_start then 1440 else 0 end);
$$;
revoke execute on function public.events_conflict(uuid, time, time, uuid, time, time) from public, anon;
grant execute on function public.events_conflict(uuid, time, time, uuid, time, time) to authenticated, service_role;

-- Same columns as before, so the generated types don't change.
create or replace view public.v_crew_clashes with (security_invoker = true) as
select a.studio_id,
       a.team_member_id,
       ev_a.date,
       a.id     as event_crew_id,
       ev_a.id  as event_id,
       b.id     as clashing_event_crew_id,
       ev_b.id  as clashing_event_id
from public.event_crew a
join public.events ev_a on ev_a.id = a.event_id
join public.projects pr_a on pr_a.id = ev_a.project_id and pr_a.status <> 'cancelled'
join public.event_crew b on b.team_member_id = a.team_member_id and b.id <> a.id
join public.events ev_b on ev_b.id = b.event_id and ev_b.id <> ev_a.id and ev_b.date = ev_a.date
join public.projects pr_b on pr_b.id = ev_b.project_id and pr_b.status <> 'cancelled'
where a.team_member_id is not null
  and public.events_conflict(ev_a.project_id, ev_a.start_time, ev_a.end_time,
                             ev_b.project_id, ev_b.start_time, ev_b.end_time);

-- ---------- 4a. list_roster: full rows for owner/manager only ----------
create function public.list_roster()
returns table (id uuid, studio_id uuid, name text, role_title text, phone text,
               member_type public.member_type, default_crew_role_id uuid, day_rate numeric,
               priority int, show_phone_to_client boolean, active boolean)
language sql stable security definer set search_path = '' as $$
  select t.id, t.studio_id, t.name, t.role_title, t.phone, t.member_type, t.default_crew_role_id,
         t.day_rate, t.priority, t.show_phone_to_client, t.active
  from public.team_members t
  where public.has_studio_role(t.studio_id, array['owner','manager']::public.member_role[])
  order by t.active desc, t.member_type, t.priority, t.name;
$$;

-- ---------- 4b. crew_conflicts: who is already busy on this event's date -
-- One row per (member, other event) that clashes with p_event_id. Works before
-- assigning, which v_crew_clashes can't.
create function public.crew_conflicts(p_event_id uuid)
returns table (member_id uuid, slot_id uuid, other_event_id uuid, other_event_name text,
               other_project_id uuid, other_project_name text, other_date date,
               other_start time, other_end time, same_project boolean)
language plpgsql stable security definer set search_path = '' as $$
declare ev public.events%rowtype;
begin
  select * into ev from public.events where events.id = p_event_id;
  if not found or not public.has_studio_role(ev.studio_id, array['owner','manager']::public.member_role[]) then
    raise exception 'event not found';
  end if;
  if ev.date is null then return; end if;
  return query
    select ec.team_member_id, ec.id, e2.id, e2.name, p2.id, p2.name, e2.date,
           e2.start_time, e2.end_time, (p2.id = ev.project_id)
    from public.event_crew ec
    join public.events e2 on e2.id = ec.event_id
    join public.projects p2 on p2.id = e2.project_id and p2.status <> 'cancelled'
    where ec.studio_id = ev.studio_id
      and ec.team_member_id is not null
      and e2.date = ev.date
      and e2.id <> ev.id
      and public.events_conflict(ev.project_id, ev.start_time, ev.end_time,
                                 e2.project_id, e2.start_time, e2.end_time)
    order by e2.name;
end $$;

-- ---------- 4c. reorder_freelancers ------------------------------------
-- p_ids = the freelancers of one crew role, first = call first.
create function public.reorder_freelancers(p_crew_role_id uuid, p_ids uuid[])
returns void
language plpgsql security definer set search_path = '' as $$
declare r public.crew_roles%rowtype; v_n int;
begin
  select * into r from public.crew_roles where id = p_crew_role_id;
  if not found or not public.has_studio_role(r.studio_id, array['owner','manager']::public.member_role[]) then
    raise exception 'crew role not found';
  end if;
  if p_ids is null or cardinality(p_ids) = 0 or cardinality(p_ids) > 200
     or cardinality(p_ids) <> (select count(distinct x) from unnest(p_ids) x) then
    raise exception 'invalid list';
  end if;
  select count(*) into v_n from public.team_members t
   where t.id = any (p_ids) and t.studio_id = r.studio_id
     and t.member_type = 'freelancer' and t.default_crew_role_id = r.id;
  if v_n <> cardinality(p_ids) then
    raise exception 'every id must be a freelancer of this crew role';
  end if;
  perform 1 from public.team_members where id = any (p_ids) for update;
  update public.team_members t set priority = o.ord - 1
    from unnest(p_ids) with ordinality as o(mid, ord)
   where t.id = o.mid;
end $$;

-- ---------- 4d. add_crew_slot ------------------------------------------
-- p_rate null = the crew role's full/half day rate. Returns the new slot id.
create function public.add_crew_slot(p_event_id uuid, p_crew_role_id uuid, p_day_type text,
                                     p_rate numeric default null, p_label text default null)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare ev public.events%rowtype; r public.crew_roles%rowtype; v_rate numeric; v_label text;
        v_id uuid; v_n int;
begin
  select * into ev from public.events where id = p_event_id;
  if not found or not public.has_studio_role(ev.studio_id, array['owner','manager']::public.member_role[]) then
    raise exception 'event not found';
  end if;
  select * into r from public.crew_roles where id = p_crew_role_id and studio_id = ev.studio_id;
  if not found then raise exception 'crew role not found'; end if;
  if p_day_type not in ('full', 'half') then raise exception 'day type must be full or half'; end if;
  v_rate := coalesce(p_rate, case p_day_type when 'half' then r.half_day_rate else r.full_day_rate end);
  if v_rate < 0 or v_rate <> trunc(v_rate) then raise exception 'rate must be whole rupees'; end if;
  select count(*) into v_n from public.event_crew where event_id = ev.id;
  if v_n >= 50 then raise exception 'too many crew slots on this event'; end if;
  v_label := nullif(btrim(coalesce(p_label, '')), '');
  if v_label is null then
    select count(*) into v_n from public.event_crew where event_id = ev.id and crew_role_id = r.id;
    v_label := case when v_n = 0 then r.name else r.name || ' #' || (v_n + 1) end;
  end if;
  if length(v_label) > 80 then raise exception 'label too long'; end if;

  insert into public.event_crew (studio_id, event_id, crew_role_id, slot_label, day_type)
  values (ev.studio_id, ev.id, r.id, v_label, p_day_type) returning id into v_id;
  insert into public.event_crew_private (event_crew_id, studio_id, rate) values (v_id, ev.studio_id, v_rate);
  return v_id;
end $$;

revoke execute on function public.list_roster() from public, anon;
revoke execute on function public.crew_conflicts(uuid) from public, anon;
revoke execute on function public.reorder_freelancers(uuid, uuid[]) from public, anon;
revoke execute on function public.add_crew_slot(uuid, uuid, text, numeric, text) from public, anon;
grant execute on function public.list_roster() to authenticated, service_role;
grant execute on function public.crew_conflicts(uuid) to authenticated, service_role;
grant execute on function public.reorder_freelancers(uuid, uuid[]) to authenticated, service_role;
grant execute on function public.add_crew_slot(uuid, uuid, text, numeric, text) to authenticated, service_role;
