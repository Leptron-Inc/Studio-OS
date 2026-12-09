-- Undo of 20261214100000_day14_crew_read_rls.sql: every studio member reads everything again (the pre-Day-14 state).
-- NOT applied automatically; run by hand only with the owner's go-ahead. Crew can read all projects, events, slots,
-- teammates, price lists and co-members' emails again, and can write the studio's storage folder.
begin;
drop policy if exists managers_or_own_read on public.event_crew;
create policy members_read on public.event_crew for select to authenticated using (public.is_studio_member(studio_id));
drop policy if exists managers_or_own_read on public.events;
create policy members_read on public.events for select to authenticated using (public.is_studio_member(studio_id));
drop policy if exists managers_or_own_read on public.projects;
create policy members_read on public.projects for select to authenticated using (public.is_studio_member(studio_id));
drop policy if exists managers_or_teammates_read on public.team_members;
create policy members_read on public.team_members for select to authenticated using (public.is_studio_member(studio_id));
drop policy if exists managers_or_self_select on public.studio_members;
create policy members_select on public.studio_members for select to authenticated using (public.is_studio_member(studio_id));
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles for select to authenticated
  using ((id = auth.uid()) or exists (select 1 from public.studio_members a join public.studio_members b on b.studio_id = a.studio_id
                                       where a.user_id = auth.uid() and b.user_id = profiles.id));
drop policy if exists managers_read on public.services;
create policy members_read on public.services for select to authenticated using (public.is_studio_member(studio_id));
drop policy if exists managers_read on public.deliverable_types;
create policy members_read on public.deliverable_types for select to authenticated using (public.is_studio_member(studio_id));
drop policy if exists studio_assets_managers_write on storage.objects;
create policy studio_assets_write on storage.objects for all to authenticated
  using (bucket_id = 'studio-assets' and exists (select 1 from public.studio_members m
          where m.user_id = auth.uid() and m.studio_id::text = (storage.foldername(objects.name))[1]))
  with check (bucket_id = 'studio-assets' and exists (select 1 from public.studio_members m
          where m.user_id = auth.uid() and m.studio_id::text = (storage.foldername(objects.name))[1]));
drop index if exists public.event_crew_member_event_idx;
drop function if exists public.shares_event_with(uuid);
drop function if exists public.is_my_project(uuid);
drop function if exists public.is_my_event(uuid);
-- (The sequence revokes for the three rate-limit tables are hardening and are deliberately NOT undone.)
commit;
