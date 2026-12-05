-- =====================================================================
-- Day 4: quote builder (studio side)
-- - new_token(): 128 random bits from pgcrypto (was a v4 UUID = 122 bits)
-- - quote_lines.day (full/half) + line invariants (whole rupees, amount = qty x price)
-- - quotes.total_override / tax_amount / accepted_via / accepted_by + money invariants
-- - composite FKs so quote rows can't point across studios or quotes
-- - writes go through RPCs only:
--     save_quote()               owner/manager; replaces events + lines atomically
--     send_quote()               owner/manager; draft -> sent, lead -> quoted
--     convert_quote_to_project() manual accept: records who, lead -> won
-- Totals are calculated in the app (src/features/quotes/totals.ts) and passed in;
-- the database only enforces invariants (whole rupees, non-negative, consistent).
-- =====================================================================

-- The quote tables were empty when this was written; refuse to run otherwise
-- so the new constraints never meet rows they weren't designed for.
do $$
begin
  if exists (select 1 from public.quotes) or exists (select 1 from public.quote_events)
     or exists (select 1 from public.quote_lines) then
    raise exception 'quote tables are not empty: review the new constraints against existing rows first';
  end if;
end $$;

-- ---------- Tokens: 128 bits from a CSPRNG -----------------------------
-- Same shape as before (32 lowercase hex chars), so existing URLs keep working.
create or replace function public.new_token()
returns text language sql volatile set search_path = '' as $$
  select encode(extensions.gen_random_bytes(16), 'hex');
$$;

-- ---------- Same-studio / same-quote integrity ------------------------
alter table public.quotes       add constraint quotes_id_studio_key       unique (id, studio_id);
alter table public.leads        add constraint leads_id_studio_key        unique (id, studio_id);
alter table public.quote_events add constraint quote_events_id_quote_key  unique (id, quote_id);

alter table public.quote_events
  add constraint quote_events_quote_same_studio
  foreign key (quote_id, studio_id) references public.quotes (id, studio_id) on delete cascade;
alter table public.quote_lines
  add constraint quote_lines_quote_same_studio
  foreign key (quote_id, studio_id) references public.quotes (id, studio_id) on delete cascade;
alter table public.quote_lines
  add constraint quote_lines_event_same_quote
  foreign key (quote_event_id, quote_id) references public.quote_events (id, quote_id) on delete cascade;
alter table public.quotes
  add constraint quotes_lead_same_studio
  foreign key (lead_id, studio_id) references public.leads (id, studio_id) on delete set null (lead_id);

create index on public.quotes (studio_id, lead_id);
create index on public.quote_lines (quote_event_id);

-- ---------- Lines ----------------------------------------------------
alter table public.quote_lines add column day text check (day in ('full', 'half'));

alter table public.quote_lines
  add constraint quote_lines_crew_shape
    check ((kind = 'crew') = (quote_event_id is not null) and (kind = 'crew') = (day is not null)),
  add constraint quote_lines_whole_qty      check (qty = trunc(qty) and qty >= 1),
  add constraint quote_lines_price_rupees   check (unit_price >= 0 and unit_price = trunc(unit_price)),
  add constraint quote_lines_amount         check (amount = qty * unit_price);

-- ---------- Quote money + acceptance ---------------------------------
alter table public.quotes
  add column tax_amount     numeric(12,2) not null default 0,
  add column total_override numeric(12,2),
  add column accepted_via   text check (accepted_via in ('client', 'manual')),
  add column accepted_by    uuid references auth.users (id) on delete set null;

comment on column public.quotes.total_override is
  'Final price incl. GST ("package price"). When set, total = total_override and discount/GST are ignored.';

alter table public.quotes
  add constraint quotes_money_rupees check (
    subtotal = trunc(subtotal) and discount = trunc(discount) and tax_amount = trunc(tax_amount)
    and total = trunc(total) and (total_override is null or total_override = trunc(total_override))),
  add constraint quotes_money_range check (
    subtotal >= 0 and discount >= 0 and discount <= subtotal and tax_amount >= 0 and total >= 0
    and tax_percent >= 0 and tax_percent <= 28
    and (total_override is null or total_override > 0)),
  add constraint quotes_override_is_total check (total_override is null or total = total_override);

-- ---------- Privileges -----------------------------------------------
-- Reads stay direct (RLS: owner/manager). Create is a plain insert of the
-- header; everything else goes through the RPCs below, which check the role
-- and refuse to edit accepted quotes.
revoke insert, update on public.quotes from authenticated;
grant insert (studio_id, lead_id, title, valid_until, terms, notes) on public.quotes to authenticated;
revoke insert, update, delete on public.quote_events, public.quote_lines from authenticated;
-- select (quotes, quote_events, quote_lines) and delete (quotes) remain from 20261204183029.

-- ---------- save_quote -----------------------------------------------
-- p_quote:  { title, valid_until, notes, terms, subtotal, discount, tax_percent,
--             tax_amount, total, total_override }
-- p_events: [{ key, name, date, start_time, end_time, venue, city }]
-- p_lines:  [{ kind, event_key, ref_id, description, spec, qty, day, unit_price, amount }]
-- Events and lines are replaced; lines find their event through `key`.
create or replace function public.save_quote(
  p_quote_id uuid, p_quote jsonb, p_events jsonb, p_lines jsonb
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  q      public.quotes%rowtype;
  v_map  jsonb;
  v_bad  int;
begin
  select * into q from public.quotes where id = p_quote_id for update;
  if not found or not public.has_studio_role(q.studio_id, array['owner','manager']::public.member_role[]) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if q.status = 'accepted' then
    raise exception 'this quote is accepted and can no longer be edited' using errcode = '22023';
  end if;
  if jsonb_typeof(p_events) <> 'array' or jsonb_typeof(p_lines) <> 'array'
     or jsonb_array_length(p_events) > 30 or jsonb_array_length(p_lines) > 300 then
    raise exception 'too many events or lines' using errcode = '22023';
  end if;

  -- event key -> new id
  select coalesce(jsonb_object_agg(x ->> 'key', gen_random_uuid()), '{}'::jsonb),
         count(*) - count(distinct x ->> 'key') + count(*) filter (where coalesce(x ->> 'key', '') = '')
    into v_map, v_bad
  from jsonb_array_elements(p_events) x;
  if v_bad > 0 then
    raise exception 'every event needs a unique key' using errcode = '22023';
  end if;

  if exists (select 1 from jsonb_array_elements(p_lines) x
             where (x ->> 'event_key') is not null and not v_map ? (x ->> 'event_key')) then
    raise exception 'a line points at an unknown event' using errcode = '22023';
  end if;

  -- catalog references must belong to this studio
  if exists (
    select 1 from jsonb_array_elements(p_lines) x
    where (x ->> 'ref_id') is not null and not case x ->> 'kind'
      when 'crew'        then exists (select 1 from public.crew_roles r        where r.id = (x ->> 'ref_id')::uuid and r.studio_id = q.studio_id)
      when 'service'     then exists (select 1 from public.services s          where s.id = (x ->> 'ref_id')::uuid and s.studio_id = q.studio_id)
      when 'deliverable' then exists (select 1 from public.deliverable_types d where d.id = (x ->> 'ref_id')::uuid and d.studio_id = q.studio_id)
      else false end) then
    raise exception 'a line points at an item from another studio' using errcode = '22023';
  end if;

  update public.quotes set
    title          = left(btrim(p_quote ->> 'title'), 120),
    valid_until    = (p_quote ->> 'valid_until')::date,
    notes          = nullif(left(btrim(coalesce(p_quote ->> 'notes', '')), 4000), ''),
    terms          = nullif(left(btrim(coalesce(p_quote ->> 'terms', '')), 8000), ''),
    subtotal       = (p_quote ->> 'subtotal')::numeric,
    discount       = (p_quote ->> 'discount')::numeric,
    tax_percent    = (p_quote ->> 'tax_percent')::numeric,
    tax_amount     = (p_quote ->> 'tax_amount')::numeric,
    total          = (p_quote ->> 'total')::numeric,
    total_override = (p_quote ->> 'total_override')::numeric
  where id = q.id;

  delete from public.quote_lines  where quote_id = q.id;
  delete from public.quote_events where quote_id = q.id;

  insert into public.quote_events (id, studio_id, quote_id, name, date, start_time, end_time, venue, city, sort_order)
  select (v_map ->> (x ->> 'key'))::uuid, q.studio_id, q.id,
         left(btrim(x ->> 'name'), 60),
         (x ->> 'date')::date, (x ->> 'start_time')::time, (x ->> 'end_time')::time,
         nullif(left(btrim(coalesce(x ->> 'venue', '')), 200), ''),
         nullif(left(btrim(coalesce(x ->> 'city', '')), 80), ''),
         ord::int
  from jsonb_array_elements(p_events) with ordinality t(x, ord);

  insert into public.quote_lines (studio_id, quote_id, quote_event_id, kind, ref_id, description, spec,
                                  qty, day, unit_price, amount, sort_order)
  select q.studio_id, q.id,
         (v_map ->> (x ->> 'event_key'))::uuid,
         (x ->> 'kind')::public.line_kind,
         (x ->> 'ref_id')::uuid,
         left(btrim(x ->> 'description'), 120),
         nullif(left(btrim(coalesce(x ->> 'spec', '')), 120), ''),
         (x ->> 'qty')::numeric,
         x ->> 'day',
         (x ->> 'unit_price')::numeric,
         (x ->> 'amount')::numeric,
         ord::int
  from jsonb_array_elements(p_lines) with ordinality t(x, ord);
end $$;

revoke execute on function public.save_quote(uuid, jsonb, jsonb, jsonb) from public, anon;
grant execute on function public.save_quote(uuid, jsonb, jsonb, jsonb) to authenticated, service_role;

-- ---------- send_quote -----------------------------------------------
-- Returns the public token. The quote must have an event, a total above 0 and
-- not be past valid_until. Moves the lead new/contacted -> quoted (never backwards).
create or replace function public.send_quote(p_quote_id uuid)
returns text
language plpgsql security definer set search_path = '' as $$
declare
  q public.quotes%rowtype;
begin
  select * into q from public.quotes where id = p_quote_id for update;
  if not found or not public.has_studio_role(q.studio_id, array['owner','manager']::public.member_role[]) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if q.status not in ('draft', 'sent', 'changes_requested') then
    raise exception 'this quote is already accepted' using errcode = '22023';
  end if;
  if not exists (select 1 from public.quote_events where quote_id = q.id) then
    raise exception 'add at least one event before sending' using errcode = '22023';
  end if;
  if q.total <= 0 then
    raise exception 'the total must be more than 0 before sending' using errcode = '22023';
  end if;
  if q.valid_until is not null and q.valid_until < public.today_ist() then
    raise exception 'this quote has expired: change "valid until" before sending' using errcode = '22023';
  end if;

  update public.quotes set status = 'sent', sent_at = now() where id = q.id;

  if q.lead_id is not null then
    perform set_config('app.lead_event_note', 'Quote sent', true);
    update public.leads set status = 'quoted'
     where id = q.lead_id and status in ('new', 'contacted');
    perform set_config('app.lead_event_note', '', true);
  end if;

  return q.public_token;
end $$;

revoke execute on function public.send_quote(uuid) from public, anon;
grant execute on function public.send_quote(uuid) to authenticated, service_role;

-- ---------- Manual accept (client confirmed by phone) -----------------
-- Records that it was manual and who did it; the lead moves to won.
-- Already accepted -> returns the existing project, changes nothing.
create or replace function public.convert_quote_to_project(p_quote_id uuid)
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  q         public.quotes%rowtype;
  v_project uuid;
begin
  select * into q from quotes where id = p_quote_id for update;
  if not found or not has_studio_role(q.studio_id, array['owner','manager']::member_role[]) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if q.status = 'accepted' then
    return _convert_quote(p_quote_id);
  end if;
  if not exists (select 1 from quote_events where quote_id = q.id) then
    raise exception 'add at least one event before accepting' using errcode = '22023';
  end if;
  if q.total <= 0 then
    raise exception 'the total must be more than 0 before accepting' using errcode = '22023';
  end if;

  update quotes
     set status = 'accepted', accepted_at = now(), accepted_via = 'manual', accepted_by = auth.uid()
   where id = q.id;

  perform set_config('app.lead_event_note', 'Quote accepted (marked manually)', true);
  v_project := _convert_quote(p_quote_id);
  -- _convert_quote only touches the lead when it creates the client; make sure it's won
  update leads set status = 'won', lost_reason = null where id = q.lead_id and status <> 'won';
  perform set_config('app.lead_event_note', '', true);

  return v_project;
end $$;

-- ---------- Client accept: record the channel -------------------------
-- Same as 0001_init plus accepted_via and a lead note. Day 5 adds the
-- "total changed since you viewed it" check (p_expected_total).
create or replace function public.accept_quote(p_token text, p_name text)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  q          public.quotes%rowtype;
  v_project  uuid;
  v_portal   text;
  v_pname    text;
  v_pamount  numeric;
  v_pdue     date;
begin
  select * into q from quotes where public_token = p_token for update;
  if not found or q.status not in ('sent', 'changes_requested') then
    raise exception 'quote is not open for acceptance';
  end if;
  if q.valid_until is not null and q.valid_until < today_ist() then
    raise exception 'quote has expired';
  end if;
  if coalesce(trim(p_name), '') = '' then
    raise exception 'please type your full name to accept';
  end if;

  update quotes
     set status = 'accepted', accepted_name = left(trim(p_name), 120), accepted_at = now(),
         accepted_via = 'client'
   where id = q.id;

  perform set_config('app.lead_event_note', 'Quote accepted on the link', true);
  v_project := _convert_quote(q.id);
  update leads set status = 'won', lost_reason = null where id = q.lead_id and status <> 'won';
  perform set_config('app.lead_event_note', '', true);

  select portal_token into v_portal from projects where id = v_project;
  select name, amount, due_date into v_pname, v_pamount, v_pdue
    from payments where project_id = v_project order by sort_order limit 1;

  return jsonb_build_object(
    'portal_token', v_portal,
    'first_payment', jsonb_build_object('name', v_pname, 'amount', v_pamount, 'due_date', v_pdue)
  );
end $$;
