-- Day 13, part B: CSV import of enquiries (leads). One transaction, safe to run twice.
--
--  * import_batches + import_batch_leads: which leads an import created. Written only by the two RPCs below.
--    (No import_batch_id column on leads, so lead rows and their grants are unchanged.)
--  * import_leads(studio, filename, rows): owner/manager only. Re-validates EVERY row (the browser is not
--    trusted), skips duplicates (same phone or email as an existing enquiry or an earlier row), and inserts
--    the rest in one statement: any bad row, or an error anywhere, writes nothing.
--  * undo_import(batch): owner/manager only, within 7 days, all-or-nothing. It deletes the imported enquiries
--    only if every one is still exactly as imported (a fingerprint taken at import time, so the follow-up
--    dates from the CSV count as unchanged), has no quote, no project, and no status history beyond creation.
begin;

-- ---------- tables -------------------------------------------------------
create table if not exists public.import_batches (
  id          uuid primary key default gen_random_uuid(),
  studio_id   uuid not null references public.studios(id) on delete cascade,
  kind        text not null default 'leads' check (kind = 'leads'),
  filename    text check (filename is null or length(filename) <= 200),
  row_count   int  not null check (row_count between 1 and 1000),
  skipped_duplicates int not null default 0 check (skipped_duplicates >= 0),
  created_by  uuid references auth.users(id) on delete set null,
  created_at  timestamptz not null default now(),
  undone_at   timestamptz,
  unique (id, studio_id)
);
create index if not exists import_batches_studio_created_idx on public.import_batches (studio_id, created_at desc);

create table if not exists public.import_batch_leads (
  batch_id   uuid not null,
  lead_id    uuid not null,
  studio_id  uuid not null references public.studios(id) on delete cascade,
  row_hash   text not null,
  primary key (batch_id, lead_id),
  constraint import_batch_leads_batch_fkey foreign key (batch_id, studio_id) references public.import_batches (id, studio_id) on delete cascade,
  constraint import_batch_leads_lead_fkey  foreign key (lead_id, studio_id)  references public.leads (id, studio_id) on delete cascade
);
create index if not exists import_batch_leads_lead_idx on public.import_batch_leads (lead_id);

alter table public.import_batches     enable row level security;
alter table public.import_batch_leads enable row level security;

drop policy if exists managers_read on public.import_batches;
create policy managers_read on public.import_batches for select to authenticated
  using (public.has_studio_role(studio_id, array['owner','manager']::public.member_role[]));
drop policy if exists managers_read on public.import_batch_leads;
create policy managers_read on public.import_batch_leads for select to authenticated
  using (public.has_studio_role(studio_id, array['owner','manager']::public.member_role[]));

-- no write policies and no write grants: the RPCs (security definer) are the only writers
revoke all on public.import_batches, public.import_batch_leads from anon, authenticated;
grant select on public.import_batches, public.import_batch_leads to authenticated;
grant all on public.import_batches, public.import_batch_leads to service_role;

-- ---------- helpers (internal) -----------------------------------------------
-- A date or null: never raises.
create or replace function public._import_date(p text)
returns date language plpgsql immutable set search_path = '' as $$
begin
  if p is null or p !~ '^\d{4}-\d{2}-\d{2}$' then return null; end if;
  return p::date;
exception when others then return null;
end $$;
revoke execute on function public._import_date(text) from public, anon, authenticated;

-- Fingerprint of everything an import sets (and the fields a person would change when working a lead).
create or replace function public._lead_import_hash(l public.leads)
returns text language sql immutable set search_path = '' as $$
  select md5(jsonb_build_array(l.name, l.partner_name, l.phone, l.email, l.city, l.wedding_date, l.budget, l.source,
                               l.status, l.events_note, l.raw_message, l.notes, l.lost_reason, l.follow_up_on, l.client_id)::text);
$$;
revoke execute on function public._lead_import_hash(public.leads) from public, anon, authenticated;

-- ---------- import_leads ---------------------------------------------------------
-- p_rows: [{name, partner_name, phone (E.164 or null), email, city, wedding_date, budget, events_note, notes, follow_up_on}]
-- Returns {batch_id, imported, skipped_duplicates}. Source is always 'csv', status always 'new'.
create or replace function public.import_leads(p_studio_id uuid, p_filename text, p_rows jsonb)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_n     int;
  v_err   text;
  v_bad   int;
  v_batch uuid;
  v_ins   int;
  v_dups  int;
begin
  if auth.uid() is null or not public.has_studio_role(p_studio_id, array['owner','manager']::public.member_role[]) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_rows is null or jsonb_typeof(p_rows) <> 'array' then
    raise exception 'rows must be a list' using errcode = '22023';
  end if;
  v_n := jsonb_array_length(p_rows);
  if v_n < 1 or v_n > 1000 then
    raise exception 'an import takes 1 to 1000 rows' using errcode = '22023';
  end if;
  perform 1 from public.studios where id = p_studio_id for update;   -- one import at a time per studio

  drop table if exists pg_temp._imp;
  drop table if exists pg_temp._dup;
  create temporary table _imp on commit drop as
  select ord::int as n,
         jsonb_typeof(x) = 'object' as is_obj,
         left(btrim(coalesce(x ->> 'name', '')), 200)                  as name,
         nullif(btrim(coalesce(x ->> 'partner_name', '')), '')         as partner_name,
         nullif(btrim(coalesce(x ->> 'phone', '')), '')                as phone,
         nullif(lower(btrim(coalesce(x ->> 'email', ''))), '')         as email,
         nullif(btrim(coalesce(x ->> 'city', '')), '')                 as city,
         nullif(btrim(coalesce(x ->> 'wedding_date', '')), '')         as wedding_date_txt,
         nullif(btrim(coalesce(x ->> 'budget', '')), '')               as budget_txt,
         nullif(btrim(coalesce(x ->> 'events_note', '')), '')          as events_note,
         nullif(btrim(coalesce(x ->> 'notes', '')), '')                as notes,
         nullif(btrim(coalesce(x ->> 'follow_up_on', '')), '')         as follow_up_txt
    from jsonb_array_elements(p_rows) with ordinality t(x, ord);

  select n, err into v_bad, v_err from (
    select n, case
      when not is_obj then 'not a row'
      when length(name) < 2 or length(name) > 120 then 'name must be 2 to 120 characters'
      when length(partner_name) > 120 then 'partner name is longer than 120 characters'
      when phone is null and email is null then 'needs a phone number or an email'
      when phone is not null and phone !~ '^\+[1-9][0-9]{7,14}$' then 'phone must be a valid number'
      when email is not null and (length(email) > 254 or email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$') then 'email is not valid'
      when length(city) > 80 then 'city is longer than 80 characters'
      when wedding_date_txt is not null and (public._import_date(wedding_date_txt) is null
           or public._import_date(wedding_date_txt) not between date '2000-01-01' and date '2100-12-31') then 'wedding date is not a valid date'
      when follow_up_txt is not null and (public._import_date(follow_up_txt) is null
           or public._import_date(follow_up_txt) not between date '2000-01-01' and date '2100-12-31') then 'follow-up date is not a valid date'
      when budget_txt is not null and (budget_txt !~ '^[0-9]{1,11}(\.[0-9]+)?$' or budget_txt::numeric > 99999999999) then 'budget must be a number of rupees'
      when length(events_note) > 500 then 'events note is longer than 500 characters'
      when length(notes) > 4000 then 'notes are longer than 4000 characters'
    end as err from pg_temp._imp) e
   where err is not null order by n limit 1;
  if v_err is not null then
    raise exception 'row %: %', v_bad, v_err using errcode = '22023';
  end if;

  -- duplicates: same phone or email as an existing enquiry, or as an earlier row of this file
  create temporary table _dup on commit drop as
  select i.n from pg_temp._imp i
   where exists (select 1 from public.leads l where l.studio_id = p_studio_id
                  and ((i.phone is not null and l.phone = i.phone) or (i.email is not null and lower(l.email) = i.email)))
      or exists (select 1 from pg_temp._imp j where j.n < i.n
                  and ((i.phone is not null and j.phone = i.phone) or (i.email is not null and j.email = i.email)));
  select count(*) into v_dups from pg_temp._dup;
  if v_dups = v_n then
    drop table pg_temp._imp, pg_temp._dup;
    return jsonb_build_object('batch_id', null, 'imported', 0, 'skipped_duplicates', v_dups);
  end if;

  insert into public.import_batches (studio_id, filename, row_count, skipped_duplicates, created_by)
  values (p_studio_id, nullif(left(btrim(coalesce(p_filename, '')), 200), ''), v_n - v_dups, v_dups, auth.uid())
  returning id into v_batch;

  perform set_config('app.lead_event_note', 'Imported from CSV', true);
  with ins as (
    insert into public.leads (studio_id, name, partner_name, phone, email, city, wedding_date, budget,
                              source, status, events_note, notes, follow_up_on)
    select p_studio_id, i.name, i.partner_name, i.phone, i.email, i.city, public._import_date(i.wedding_date_txt),
           round(i.budget_txt::numeric), 'csv', 'new', i.events_note, i.notes, public._import_date(i.follow_up_txt)
      from pg_temp._imp i where i.n not in (select n from pg_temp._dup)
     order by i.n
    returning *
  )
  insert into public.import_batch_leads (batch_id, lead_id, studio_id, row_hash)
  select v_batch, ins.id, p_studio_id, public._lead_import_hash(ins) from ins;
  get diagnostics v_ins = row_count;
  perform set_config('app.lead_event_note', '', true);
  drop table pg_temp._imp, pg_temp._dup;

  return jsonb_build_object('batch_id', v_batch, 'imported', v_ins, 'skipped_duplicates', v_dups);
end $$;
revoke execute on function public.import_leads(uuid, text, jsonb) from public, anon;
grant execute on function public.import_leads(uuid, text, jsonb) to authenticated, service_role;

-- ---------- undo_import --------------------------------------------------------------
create or replace function public.undo_import(p_batch uuid)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  b         public.import_batches%rowtype;
  v_touched int;
  v_deleted int;
begin
  select * into b from public.import_batches where id = p_batch for update;
  if not found or auth.uid() is null
     or not public.has_studio_role(b.studio_id, array['owner','manager']::public.member_role[]) then
    raise exception 'import not found' using errcode = '42501';
  end if;
  if b.undone_at is not null then
    raise exception 'this import was already undone' using errcode = '22023';
  end if;
  if b.created_at < now() - interval '7 days' then
    raise exception 'an import can only be undone for 7 days' using errcode = '22023';
  end if;

  select count(*) into v_touched
    from public.import_batch_leads x
    join public.leads l on l.id = x.lead_id
   where x.batch_id = b.id
     and (public._lead_import_hash(l) <> x.row_hash
          or exists (select 1 from public.quotes q   where q.lead_id = l.id)
          or exists (select 1 from public.projects p where p.lead_id = l.id)
          or exists (select 1 from public.lead_events e where e.lead_id = l.id and e.kind <> 'created'));
  if v_touched > 0 then
    raise exception '% imported enquir% been changed or used since the import, so it can''t be undone',
      v_touched, case when v_touched = 1 then 'y has' else 'ies have' end using errcode = '22023';
  end if;

  delete from public.leads where id in (select lead_id from public.import_batch_leads where batch_id = b.id);
  get diagnostics v_deleted = row_count;
  update public.import_batches set undone_at = now() where id = b.id;
  return jsonb_build_object('deleted', v_deleted);
end $$;
revoke execute on function public.undo_import(uuid) from public, anon;
grant execute on function public.undo_import(uuid) to authenticated, service_role;

commit;
