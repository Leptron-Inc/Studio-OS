-- Day 10: post-production deliverables, footage log, client requests.
--
-- One transaction, safe to run twice. No new tables: deliverables, footage_logs and client_requests
-- already exist (0001). This migration
--   1. replaces their "every member can write" policy: owner/manager full access, crew read only
--      what is theirs, and crew write only through three narrow RPCs;
--   2. narrows grants (column-level INSERT/UPDATE; completed_at, source and footage rows are
--      server-managed);
--   3. makes footage rows follow crew slots (trigger + idempotent backfill), nothing is deleted;
--   4. normalises unknown request categories to 'other' and guards gallery URLs;
--   5. replaces submit_portal_request so unknown categories become 'other'.
-- Nothing in here deletes data. Rows that don't fit a new rule are counted (RAISE NOTICE) and kept.

begin;

-- ---------- 0. helper: who am I in this studio? ------------------------
-- The team_members row linked to the signed-in user (active only). NULL for owners/managers
-- without a roster row and for unlinked logins.
create or replace function public.current_team_member_id(p_studio_id uuid)
returns uuid language sql stable security definer set search_path = '' as $$
  select t.id from public.team_members t
   where t.studio_id = p_studio_id and t.user_id = auth.uid() and t.active
   limit 1;
$$;
revoke execute on function public.current_team_member_id(uuid) from public, anon;
grant execute on function public.current_team_member_id(uuid) to authenticated, service_role;

-- ---------- 1. deliverables --------------------------------------------
-- Existing bad data: gallery links that are not http(s). Counted, kept, fixed by hand.
do $$
declare v_bad int;
begin
  alter table public.deliverables drop constraint if exists deliverables_gallery_url_check;
  select count(*) into v_bad from public.deliverables
   where gallery_url is not null and (gallery_url !~* '^https?://' or length(gallery_url) > 2000);
  if v_bad = 0 then
    alter table public.deliverables add constraint deliverables_gallery_url_check
      check (gallery_url is null or (gallery_url ~* '^https?://' and length(gallery_url) <= 2000));
  else
    raise notice 'deliverables: % row(s) have a gallery link that is not http(s) or is too long; kept as is. The rule is enforced on new and edited rows (NOT VALID); fix those rows, then VALIDATE CONSTRAINT.', v_bad;
    alter table public.deliverables add constraint deliverables_gallery_url_check
      check (gallery_url is null or (gallery_url ~* '^https?://' and length(gallery_url) <= 2000)) not valid;
  end if;
end $$;

alter table public.deliverables drop constraint if exists deliverables_text_len;
alter table public.deliverables add constraint deliverables_text_len
  check (length(btrim(name)) between 1 and 200 and (spec is null or length(spec) <= 2000)) not valid;
-- (NOT VALID keeps any odd legacy row; new and edited rows are checked.)

create index if not exists deliverables_studio_status_due_idx on public.deliverables (studio_id, status, due_date);
create index if not exists deliverables_assigned_idx on public.deliverables (assigned_to);

create or replace function public.deliverables_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  -- completed_at follows status. Clients can't write the column; a server job may backdate it.
  if new.status = 'done' then
    if tg_op = 'INSERT' or old.status is distinct from 'done' then
      new.completed_at := coalesce(new.completed_at, now());
    end if;
  else
    new.completed_at := null;
  end if;
  if new.assigned_to is not null and (tg_op = 'INSERT' or new.assigned_to is distinct from old.assigned_to) then
    if not exists (select 1 from public.team_members t
                    where t.id = new.assigned_to and t.studio_id = new.studio_id and t.active) then
      raise exception 'assignee not found';
    end if;
  end if;
  if new.deliverable_type_id is not null and (tg_op = 'INSERT' or new.deliverable_type_id is distinct from old.deliverable_type_id) then
    if not exists (select 1 from public.deliverable_types t
                    where t.id = new.deliverable_type_id and t.studio_id = new.studio_id) then
      raise exception 'deliverable type not found';
    end if;
  end if;
  return new;
end $$;
revoke execute on function public.deliverables_guard() from public, anon, authenticated;

drop trigger if exists deliverables_guard on public.deliverables;
create trigger deliverables_guard before insert or update on public.deliverables
  for each row execute function public.deliverables_guard();

drop policy if exists members_all on public.deliverables;
drop policy if exists managers_all on public.deliverables;
drop policy if exists crew_select_own on public.deliverables;
create policy managers_all on public.deliverables for all to authenticated
  using (public.has_studio_role(studio_id, array['owner','manager']::public.member_role[]))
  with check (public.has_studio_role(studio_id, array['owner','manager']::public.member_role[]));
create policy crew_select_own on public.deliverables for select to authenticated
  using (assigned_to is not null and assigned_to = public.current_team_member_id(studio_id));

revoke all on public.deliverables from authenticated;
grant select, delete on public.deliverables to authenticated;
grant insert (studio_id, project_id, deliverable_type_id, name, spec, assigned_to, status, due_date,
              gallery_url, visible_to_client, sort_order)
  on public.deliverables to authenticated;
grant update (name, spec, assigned_to, status, due_date, gallery_url, visible_to_client, sort_order)
  on public.deliverables to authenticated;

-- Crew (and managers) set the status of a deliverable that is theirs through this function.
create or replace function public.set_my_deliverable_status(p_id uuid, p_status public.deliverable_status)
returns boolean language plpgsql security definer set search_path = '' as $$
declare d public.deliverables%rowtype;
begin
  if auth.uid() is null then raise exception 'deliverable not found'; end if;
  select * into d from public.deliverables where id = p_id;
  if not found then raise exception 'deliverable not found'; end if;
  if not (public.has_studio_role(d.studio_id, array['owner','manager']::public.member_role[])
          or (public.is_studio_member(d.studio_id) and d.assigned_to is not null
              and d.assigned_to = public.current_team_member_id(d.studio_id))) then
    raise exception 'deliverable not found';
  end if;
  update public.deliverables set status = p_status where id = p_id;
  return true;
end $$;
revoke execute on function public.set_my_deliverable_status(uuid, public.deliverable_status) from public, anon;
grant execute on function public.set_my_deliverable_status(uuid, public.deliverable_status) to authenticated, service_role;

-- Stat tiles for the Post-production page. SECURITY INVOKER: row-level security scopes the counts
-- to the caller, so crew would only count their own. Overdue: not done and due before today (IST).
-- Scope: 'active' (default) = active projects; 'completed' = active + completed; 'all' = every project
-- including archived and cancelled.
create or replace function public.deliverable_stats(p_scope text default 'active')
returns table (total bigint, not_started bigint, in_progress bigint, review bigint, done bigint, overdue bigint)
language sql stable security invoker set search_path = '' as $$
  select count(*),
         count(*) filter (where d.status = 'not_started'),
         count(*) filter (where d.status = 'in_progress'),
         count(*) filter (where d.status = 'review'),
         count(*) filter (where d.status = 'done'),
         count(*) filter (where d.status <> 'done' and d.due_date < public.today_ist())
    from public.deliverables d
    join public.projects p on p.id = d.project_id
   where case p_scope
           when 'all' then true
           when 'completed' then p.status in ('active', 'completed')
           else p.status = 'active'
         end;
$$;
revoke execute on function public.deliverable_stats(text) from public, anon;
grant execute on function public.deliverable_stats(text) to authenticated, service_role;

-- ---------- 2. footage_logs: one row per crew slot ---------------------
do $$
declare v_orphans int;
begin
  select count(*) into v_orphans from public.footage_logs where event_crew_id is null;
  if v_orphans > 0 then
    raise notice 'footage_logs: % row(s) have no crew slot (orphans). Kept; only owners/managers can see them. Review them before deleting anything.', v_orphans;
  end if;
  if exists (select 1 from public.footage_logs where event_crew_id is not null
              group by event_crew_id having count(*) > 1) then
    raise exception 'footage_logs has several rows for one crew slot: merge them by hand, then re-run this migration';
  end if;
end $$;

alter table public.footage_logs drop constraint if exists footage_logs_event_crew_id_fkey;
alter table public.footage_logs drop constraint if exists footage_logs_slot_fkey;
alter table public.footage_logs add constraint footage_logs_slot_fkey
  foreign key (event_crew_id, studio_id) references public.event_crew (id, studio_id) on delete cascade;
alter table public.footage_logs drop constraint if exists footage_logs_slot_key;
alter table public.footage_logs add constraint footage_logs_slot_key unique (event_crew_id);

alter table public.footage_logs drop constraint if exists footage_logs_text_len;
alter table public.footage_logs add constraint footage_logs_text_len
  check ((storage_location is null or length(storage_location) <= 120) and (remark is null or length(remark) <= 500)) not valid;

create or replace function public.event_crew_footage_sync() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    insert into public.footage_logs (studio_id, event_id, event_crew_id, label)
    values (new.studio_id, new.event_id, new.id, new.slot_label)
    on conflict (event_crew_id) do nothing;
  else
    update public.footage_logs set label = new.slot_label
     where event_crew_id = new.id and label is distinct from new.slot_label;
  end if;
  return null;
end $$;
revoke execute on function public.event_crew_footage_sync() from public, anon, authenticated;

drop trigger if exists event_crew_footage_sync on public.event_crew;
create trigger event_crew_footage_sync after insert or update of slot_label on public.event_crew
  for each row execute function public.event_crew_footage_sync();

-- Backfill: a row for every existing slot. Idempotent (ON CONFLICT DO NOTHING).
insert into public.footage_logs (studio_id, event_id, event_crew_id, label)
select ec.studio_id, ec.event_id, ec.id, ec.slot_label from public.event_crew ec
on conflict (event_crew_id) do nothing;

create or replace function public.footage_logs_touch() returns trigger
language plpgsql set search_path = '' as $$
begin
  if (new.storage_location, new.remark, new.recorded) is distinct from (old.storage_location, old.remark, old.recorded) then
    new.updated_at := now();
  end if;
  return new;
end $$;
revoke execute on function public.footage_logs_touch() from public, anon, authenticated;
drop trigger if exists footage_logs_touch on public.footage_logs;
create trigger footage_logs_touch before update on public.footage_logs
  for each row execute function public.footage_logs_touch();

drop policy if exists members_all on public.footage_logs;
drop policy if exists managers_select on public.footage_logs;
drop policy if exists managers_update on public.footage_logs;
drop policy if exists crew_select_own on public.footage_logs;
create policy managers_select on public.footage_logs for select to authenticated
  using (public.has_studio_role(studio_id, array['owner','manager']::public.member_role[]));
create policy managers_update on public.footage_logs for update to authenticated
  using (public.has_studio_role(studio_id, array['owner','manager']::public.member_role[]))
  with check (public.has_studio_role(studio_id, array['owner','manager']::public.member_role[]));
create policy crew_select_own on public.footage_logs for select to authenticated
  using (exists (select 1 from public.event_crew ec
                  where ec.id = footage_logs.event_crew_id
                    and ec.team_member_id is not null
                    and ec.team_member_id = public.current_team_member_id(footage_logs.studio_id)));

-- Rows are created and removed with their slot, never by a client.
revoke all on public.footage_logs from authenticated;
grant select on public.footage_logs to authenticated;
grant update (storage_location, remark, recorded) on public.footage_logs to authenticated;

create or replace function public.record_footage(p_id uuid, p_storage_location text, p_remark text, p_recorded boolean)
returns boolean language plpgsql security definer set search_path = '' as $$
declare f public.footage_logs%rowtype; v_loc text; v_remark text;
begin
  if auth.uid() is null then raise exception 'footage slot not found'; end if;
  select * into f from public.footage_logs where id = p_id;
  if not found then raise exception 'footage slot not found'; end if;
  if not (public.has_studio_role(f.studio_id, array['owner','manager']::public.member_role[])
          or (f.event_crew_id is not null and public.is_studio_member(f.studio_id) and exists (
                select 1 from public.event_crew ec
                 where ec.id = f.event_crew_id and ec.team_member_id is not null
                   and ec.team_member_id = public.current_team_member_id(f.studio_id)))) then
    raise exception 'footage slot not found';
  end if;
  v_loc := nullif(btrim(coalesce(p_storage_location, '')), '');
  v_remark := nullif(btrim(coalesce(p_remark, '')), '');
  if length(v_loc) > 120 then raise exception 'storage location is too long'; end if;
  if length(v_remark) > 500 then raise exception 'remark is too long'; end if;
  update public.footage_logs set storage_location = v_loc, remark = v_remark, recorded = coalesce(p_recorded, false)
   where id = p_id;
  return true;
end $$;
revoke execute on function public.record_footage(uuid, text, text, boolean) from public, anon;
grant execute on function public.record_footage(uuid, text, text, boolean) to authenticated, service_role;

-- ---------- 3. client_requests -----------------------------------------
do $$
declare v_n int;
begin
  select count(*) into v_n from public.client_requests where category not in ('photos', 'video', 'album', 'other');
  if v_n > 0 then
    raise notice 'client_requests: % row(s) had an unknown category; set to ''other'' (description kept).', v_n;
    update public.client_requests set category = 'other' where category not in ('photos', 'video', 'album', 'other');
  end if;
end $$;

alter table public.client_requests drop constraint if exists client_requests_category_check;
alter table public.client_requests add constraint client_requests_category_check
  check (category in ('photos', 'video', 'album', 'other'));
alter table public.client_requests drop constraint if exists client_requests_description_len;
alter table public.client_requests add constraint client_requests_description_len
  check (length(btrim(description)) between 1 and 4000) not valid;

create index if not exists client_requests_studio_status_idx on public.client_requests (studio_id, status);
create index if not exists client_requests_assigned_idx on public.client_requests (assigned_to);

create or replace function public.client_requests_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.status = 'done' then
    if tg_op = 'INSERT' or old.status is distinct from 'done' then
      new.completed_at := coalesce(new.completed_at, now());
    end if;
  else
    new.completed_at := null;
  end if;
  if new.assigned_to is not null and (tg_op = 'INSERT' or new.assigned_to is distinct from old.assigned_to) then
    if not exists (select 1 from public.team_members t
                    where t.id = new.assigned_to and t.studio_id = new.studio_id and t.active) then
      raise exception 'assignee not found';
    end if;
  end if;
  return new;
end $$;
revoke execute on function public.client_requests_guard() from public, anon, authenticated;
drop trigger if exists client_requests_guard on public.client_requests;
create trigger client_requests_guard before insert or update on public.client_requests
  for each row execute function public.client_requests_guard();

drop policy if exists members_all on public.client_requests;
drop policy if exists managers_all on public.client_requests;
drop policy if exists crew_select_assigned on public.client_requests;
create policy managers_all on public.client_requests for all to authenticated
  using (public.has_studio_role(studio_id, array['owner','manager']::public.member_role[]))
  with check (public.has_studio_role(studio_id, array['owner','manager']::public.member_role[]));
create policy crew_select_assigned on public.client_requests for select to authenticated
  using (assigned_to is not null and assigned_to = public.current_team_member_id(studio_id));

-- source stays 'studio' for client inserts ('portal' only comes from submit_portal_request)
revoke all on public.client_requests from authenticated;
grant select, delete on public.client_requests to authenticated;
grant insert (studio_id, project_id, category, description, assigned_to) on public.client_requests to authenticated;
grant update (category, description, assigned_to) on public.client_requests to authenticated;

-- Mark done / reopen. Managers: any request, both ways. Crew: only requests assigned to them, done only.
create or replace function public.resolve_client_request(p_id uuid, p_done boolean)
returns boolean language plpgsql security definer set search_path = '' as $$
declare r public.client_requests%rowtype; v_manager boolean;
begin
  if auth.uid() is null then raise exception 'request not found'; end if;
  select * into r from public.client_requests where id = p_id;
  if not found then raise exception 'request not found'; end if;
  v_manager := public.has_studio_role(r.studio_id, array['owner','manager']::public.member_role[]);
  if not v_manager then
    if not (public.is_studio_member(r.studio_id) and r.assigned_to is not null
            and r.assigned_to = public.current_team_member_id(r.studio_id)) then
      raise exception 'request not found';
    end if;
    if not coalesce(p_done, false) then raise exception 'only the studio can reopen a request'; end if;
  end if;
  update public.client_requests set status = case when coalesce(p_done, false) then 'done' else 'pending' end::public.request_status
   where id = p_id;
  return true;
end $$;
revoke execute on function public.resolve_client_request(uuid, boolean) from public, anon;
grant execute on function public.resolve_client_request(uuid, boolean) to authenticated, service_role;

-- Same function as before, except an unknown category becomes 'other' (instead of tripping the new
-- check). Still callable by anon: the portal link is the credential.
create or replace function public.submit_portal_request(p_token text, p_category text, p_description text)
 returns boolean
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  pr public.projects%rowtype;
  v_cat text;
begin
  select p.* into pr
    from projects p join project_private pp on pp.project_id = p.id
   where pp.portal_token = p_token and p.status <> 'cancelled';
  if not found then
    raise exception 'project not found';
  end if;
  if coalesce(trim(p_description), '') = '' then
    raise exception 'please describe your request';
  end if;
  v_cat := lower(coalesce(trim(p_category), ''));
  if v_cat not in ('photos', 'video', 'album', 'other') then v_cat := 'other'; end if;
  insert into client_requests (studio_id, project_id, category, description, source)
  values (pr.studio_id, pr.id, v_cat, left(trim(p_description), 4000), 'portal');
  return true;
end $function$;
revoke execute on function public.submit_portal_request(text, text, text) from public;
grant execute on function public.submit_portal_request(text, text, text) to anon, authenticated, service_role;

commit;
