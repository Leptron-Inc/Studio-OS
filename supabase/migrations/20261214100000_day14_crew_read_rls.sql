-- Day 14 step 4: crew read access is limited at the database (RLS), not by a query filter.
--
-- Before: any studio member (including crew) could read every project, event, assignment and teammate, the whole
-- price lists (services, deliverable types), every member's login row and every co-member's email and phone
-- (profiles), and could write anything in their studio's storage folder.
-- After:
--   event_crew        owner/manager: all.  crew: only their OWN assignment rows (never a teammate's slot).
--   events            owner/manager: all.  crew: only events they are assigned to.
--   projects          owner/manager: all.  crew: projects they have an event on, or a deliverable / client request
--                     assigned to (the project ROW only: never its other events or other crew's slots).
--   team_members      owner/manager: all.  crew: themselves and teammates on their own events (names and role titles;
--                     phone and day rate are not selectable by authenticated at all).
--   studio_members    owner/manager: all.  crew: only their own row.
--   profiles          self, or (owner/manager) co-members. Crew no longer read teammates' email and phone.
--   services, deliverable_types   owner/manager only (they carry prices; crew never see money).
--   storage studio-assets          write: owner/manager of that studio only (public read by URL is unchanged).
-- Not touched here: crew_roles (rates; step 5), studios (see docs/SESSIONS.md).
-- v_crew_clashes is security-invoker, so it follows event_crew/events/projects automatically: a crew member only ever
-- sees clashes between their own assignments.
begin;

-- Three helpers: security definer (they read event_crew etc. without re-entering their policies), empty search_path,
-- executable by authenticated only. Each is true only for the signed-in, active team member's own data.
create or replace function public.is_my_event(p_event_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.event_crew ec
     where ec.event_id = p_event_id
       and ec.team_member_id is not null
       and ec.team_member_id = public.current_team_member_id(ec.studio_id)
  );
$$;

create or replace function public.is_my_project(p_project_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
           select 1 from public.event_crew ec join public.events e on e.id = ec.event_id
            where e.project_id = p_project_id and ec.team_member_id is not null
              and ec.team_member_id = public.current_team_member_id(ec.studio_id))
      or exists (
           select 1 from public.deliverables d
            where d.project_id = p_project_id and d.assigned_to is not null
              and d.assigned_to = public.current_team_member_id(d.studio_id))
      or exists (
           select 1 from public.client_requests cr
            where cr.project_id = p_project_id and cr.assigned_to is not null
              and cr.assigned_to = public.current_team_member_id(cr.studio_id));
$$;

create or replace function public.shares_event_with(p_member_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.event_crew mine
      join public.event_crew theirs on theirs.event_id = mine.event_id
     where theirs.team_member_id = p_member_id
       and mine.team_member_id is not null
       and mine.team_member_id = public.current_team_member_id(mine.studio_id)
  );
$$;

revoke execute on function public.is_my_event(uuid)       from public, anon, authenticated;
revoke execute on function public.is_my_project(uuid)     from public, anon, authenticated;
revoke execute on function public.shares_event_with(uuid) from public, anon, authenticated;
grant execute on function public.is_my_event(uuid)       to authenticated, service_role;
grant execute on function public.is_my_project(uuid)     to authenticated, service_role;
grant execute on function public.shares_event_with(uuid) to authenticated, service_role;

create index if not exists event_crew_member_event_idx on public.event_crew (team_member_id, event_id);

-- Read policies: one per table (a second permissive policy would only add the "multiple policies" warnings)
drop policy if exists members_read on public.event_crew;
drop policy if exists managers_or_own_read on public.event_crew;
create policy managers_or_own_read on public.event_crew for select to authenticated
  using (public.has_studio_role(studio_id, array['owner','manager']::public.member_role[])
         or (team_member_id is not null and team_member_id = (select public.current_team_member_id(studio_id))));

drop policy if exists members_read on public.events;
drop policy if exists managers_or_own_read on public.events;
create policy managers_or_own_read on public.events for select to authenticated
  using (public.has_studio_role(studio_id, array['owner','manager']::public.member_role[])
         or public.is_my_event(id));

drop policy if exists members_read on public.projects;
drop policy if exists managers_or_own_read on public.projects;
create policy managers_or_own_read on public.projects for select to authenticated
  using (public.has_studio_role(studio_id, array['owner','manager']::public.member_role[])
         or public.is_my_project(id));

drop policy if exists members_read on public.team_members;
drop policy if exists managers_or_teammates_read on public.team_members;
create policy managers_or_teammates_read on public.team_members for select to authenticated
  using (public.has_studio_role(studio_id, array['owner','manager']::public.member_role[])
         or id = (select public.current_team_member_id(studio_id))
         or public.shares_event_with(id));

drop policy if exists members_select on public.studio_members;
drop policy if exists managers_or_self_select on public.studio_members;
create policy managers_or_self_select on public.studio_members for select to authenticated
  using (user_id = (select auth.uid())
         or public.has_studio_role(studio_id, array['owner','manager']::public.member_role[]));

drop policy if exists profiles_select on public.profiles;
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles for select to authenticated
  using (id = (select auth.uid())
         or exists (select 1 from public.studio_members b
                     where b.user_id = profiles.id
                       and public.has_studio_role(b.studio_id, array['owner','manager']::public.member_role[])));

drop policy if exists members_read on public.services;
drop policy if exists managers_read on public.services;
create policy managers_read on public.services for select to authenticated
  using (public.has_studio_role(studio_id, array['owner','manager']::public.member_role[]));

drop policy if exists members_read on public.deliverable_types;
drop policy if exists managers_read on public.deliverable_types;
create policy managers_read on public.deliverable_types for select to authenticated
  using (public.has_studio_role(studio_id, array['owner','manager']::public.member_role[]));

-- Storage: only owner and manager of the studio may write or list its folder (the bucket is public, so logos still load by URL)
drop policy if exists studio_assets_write on storage.objects;
drop policy if exists studio_assets_managers_write on storage.objects;
create policy studio_assets_managers_write on storage.objects for all to authenticated
  using (bucket_id = 'studio-assets' and exists (
           select 1 from public.studio_members m
            where m.user_id = (select auth.uid()) and m.role in ('owner', 'manager')
              and m.studio_id::text = (storage.foldername(objects.name))[1]))
  with check (bucket_id = 'studio-assets' and exists (
           select 1 from public.studio_members m
            where m.user_id = (select auth.uid()) and m.role in ('owner', 'manager')
              and m.studio_id::text = (storage.foldername(objects.name))[1]));

-- The three server-only rate-limit tables (enquiry, portal, public): their id sequences inherited the platform's default
-- privileges for anon and authenticated (audit.sql sequence-grant). Nothing but the server uses them.
do $$
declare r record;
begin
  for r in select c.relname as sequence_name from pg_class c
            where c.relkind = 'S' and c.relnamespace = 'public'::regnamespace
              and c.relname in ('enquiry_rate_limits_id_seq', 'portal_rate_limits_id_seq', 'public_rate_limits_id_seq')
  loop
    execute format('revoke all on sequence public.%I from public, anon, authenticated', r.sequence_name);
    execute format('grant all on sequence public.%I to service_role', r.sequence_name);
  end loop;
end $$;

commit;
