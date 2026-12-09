-- Day 14, step 2: authenticated can no longer write is_demo on leads and clients, by grant (not only by trigger).
--
-- leads and clients carried TABLE-level INSERT and UPDATE for authenticated, so the later is_demo column inherited
-- them; only the guard_is_demo trigger stopped a write. This replaces both table-level grants with COLUMN-level
-- grants that list every column except is_demo (the other three demo tables, quotes, projects and team_members,
-- already have no table-level write). SELECT, DELETE and every other privilege are unchanged, and so is the
-- set of writable columns apart from is_demo. A column added later is NOT writable until a migration grants it.
-- The trigger stays as the second lock. load_demo_wedding / remove_demo_wedding are security definer and unaffected.
-- Safe to run twice. Undo: supabase/rollbacks/20261212100000_day14_is_demo_column_grants.down.sql
begin;

revoke insert, update on public.leads   from authenticated;   -- table-level REVOKE also clears any column-level grant
revoke insert, update on public.clients from authenticated;

grant insert (id, studio_id, client_id, name, partner_name, phone, email, city, wedding_date, budget, source, status,
              events_note, raw_message, notes, lost_reason, follow_up_on, created_at)
  on public.leads to authenticated;
grant update (id, studio_id, client_id, name, partner_name, phone, email, city, wedding_date, budget, source, status,
              events_note, raw_message, notes, lost_reason, follow_up_on, created_at)
  on public.leads to authenticated;

grant insert (id, studio_id, name, partner_name, phone, email, city, notes, created_at)
  on public.clients to authenticated;
grant update (id, studio_id, name, partner_name, phone, email, city, notes, created_at)
  on public.clients to authenticated;

commit;
