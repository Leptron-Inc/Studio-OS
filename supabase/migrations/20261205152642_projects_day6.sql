-- =====================================================================
-- Day 6: projects.
--  1. Money out of reach of crew: projects.total_amount, portal_token (the portal
--     shows payments) and notes move to project_private (owner/manager only).
--     Postgres can't hide a column from crew alone (everyone is `authenticated`).
--  2. projects / events / event_crew: every member reads, only owner/manager writes.
--     Projects are created and deleted only through RPCs.
--  3. Composite (id, studio_id) keys so child rows can't point at another studio.
--  4. RPCs: create_project (manual, no quote) and delete_project (typed name;
--     refused if money is recorded; a quote-made booking goes back to draft).
-- One migration file = one transaction (supabase db push).
-- =====================================================================

-- ---------- 3. studio-safe keys --------------------------------------
alter table public.projects add constraint projects_id_studio_key unique (id, studio_id);
alter table public.events   add constraint events_id_studio_key   unique (id, studio_id);

alter table public.events          drop constraint events_project_id_fkey,
  add constraint events_project_studio_fkey
  foreign key (project_id, studio_id) references public.projects (id, studio_id) on delete cascade;
alter table public.payments        drop constraint payments_project_id_fkey,
  add constraint payments_project_studio_fkey
  foreign key (project_id, studio_id) references public.projects (id, studio_id) on delete cascade;
alter table public.deliverables    drop constraint deliverables_project_id_fkey,
  add constraint deliverables_project_studio_fkey
  foreign key (project_id, studio_id) references public.projects (id, studio_id) on delete cascade;
alter table public.client_requests drop constraint client_requests_project_id_fkey,
  add constraint client_requests_project_studio_fkey
  foreign key (project_id, studio_id) references public.projects (id, studio_id) on delete cascade;
alter table public.event_crew      drop constraint event_crew_event_id_fkey,
  add constraint event_crew_event_studio_fkey
  foreign key (event_id, studio_id) references public.events (id, studio_id) on delete cascade;
alter table public.footage_logs    drop constraint footage_logs_event_id_fkey,
  add constraint footage_logs_event_studio_fkey
  foreign key (event_id, studio_id) references public.events (id, studio_id) on delete cascade;

create index if not exists events_project_date_idx on public.events (project_id, date);

-- ---------- 1. project_private ---------------------------------------
create table public.project_private (
  project_id    uuid primary key,
  studio_id     uuid not null references public.studios(id) on delete cascade,
  total_amount  numeric(12,2) not null default 0
                check (total_amount >= 0 and total_amount = trunc(total_amount)),
  portal_token  text not null unique default public.new_token(),
  notes         text check (length(notes) <= 10000),
  constraint project_private_project_studio_fkey
    foreign key (project_id, studio_id) references public.projects (id, studio_id) on delete cascade
);

alter table public.project_private enable row level security;
create policy managers_read on public.project_private for select to authenticated
  using (public.has_studio_role(studio_id, array['owner','manager']::public.member_role[]));
create policy managers_update on public.project_private for update to authenticated
  using (public.has_studio_role(studio_id, array['owner','manager']::public.member_role[]))
  with check (public.has_studio_role(studio_id, array['owner','manager']::public.member_role[]));
-- Rows are created by create_project()/_convert_quote() and removed with the project.
grant select on public.project_private to authenticated;
grant update (total_amount, notes) on public.project_private to authenticated;
grant all on public.project_private to service_role;

insert into public.project_private (project_id, studio_id, total_amount, portal_token, notes)
select id, studio_id, total_amount, portal_token, notes from public.projects;

-- the finance view reads projects.total_amount: rebuild it on project_private
drop view public.v_project_finance;
alter table public.projects drop column total_amount, drop column portal_token, drop column notes;

create view public.v_project_finance with (security_invoker = true) as
select p.id as project_id,
       p.studio_id,
       p.name,
       p.status,
       pp.total_amount,
       pay.received,
       pay.balance_due,
       pay.overdue,
       pay.next_due_date,
       coalesce(po.payouts, 0)  as crew_payouts,
       coalesce(ex.expenses, 0) as expenses,
       pay.received - coalesce(po.payouts, 0) - coalesce(ex.expenses, 0) as profit
from public.projects p
join public.project_private pp on pp.project_id = p.id
cross join lateral (
  select coalesce(sum(x.paid_amount), 0) as received,
         coalesce(sum(x.amount - x.paid_amount) filter (where x.status <> 'waived'), 0) as balance_due,
         coalesce(sum(x.amount - x.paid_amount)
                  filter (where x.status in ('due', 'partially_paid') and x.due_date < public.today_ist()), 0) as overdue,
         min(x.due_date) filter (where x.status in ('due', 'partially_paid')) as next_due_date
  from public.payments x where x.project_id = p.id
) pay
left join lateral (select sum(c.amount) as payouts from public.crew_payouts c where c.project_id = p.id) po on true
left join lateral (select sum(e.amount) as expenses from public.expenses e where e.project_id = p.id) ex on true
where public.has_studio_role(p.studio_id, array['owner','manager']::public.member_role[]);

grant select on public.v_project_finance to authenticated;
grant all on public.v_project_finance to service_role;

-- ---------- functions that read the moved columns (bodies otherwise unchanged) ----------
CREATE OR REPLACE FUNCTION public._convert_quote(p_quote_id uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  q          public.quotes%rowtype;
  l          public.leads%rowtype;
  v_client   uuid;
  v_project  uuid;
  v_first    date;
  v_last     date;
  v_map      jsonb := '{}'::jsonb;
  v_new_ev   uuid;
  e          record;
  ln         record;
  s          record;
  i          int;
  v_total    numeric;
  v_running  numeric := 0;
  v_amount   numeric;
  v_count    int;
  v_idx      int := 0;
  v_due      date;
begin
  select * into q from quotes where id = p_quote_id for update;
  if not found then
    raise exception 'quote not found';
  end if;

  select id into v_project from projects where quote_id = q.id;
  if v_project is not null then
    return v_project;  -- already converted
  end if;

  v_client := q.client_id;
  if v_client is null and q.lead_id is not null then
    select * into l from leads where id = q.lead_id;
    v_client := l.client_id;
    if v_client is null then
      insert into clients (studio_id, name, partner_name, phone, email, city)
      values (q.studio_id, l.name, l.partner_name, l.phone, l.email, l.city)
      returning id into v_client;
    end if;
    update leads set client_id = v_client, status = 'won' where id = l.id;
  end if;
  if v_client is null then
    raise exception 'quote has no client or lead';
  end if;
  update quotes set client_id = v_client where id = q.id;

  insert into projects (studio_id, client_id, quote_id, lead_id, name)
  values (q.studio_id, v_client, q.id, q.lead_id, q.title)
  returning id into v_project;
  -- money + portal token live in the manager-only table (Day 6)
  insert into project_private (project_id, studio_id, total_amount)
  values (v_project, q.studio_id, q.total);

  for e in select * from quote_events where quote_id = q.id order by sort_order, date loop
    insert into events (studio_id, project_id, name, date, start_time, end_time, venue, city, sort_order)
    values (q.studio_id, v_project, e.name, e.date, e.start_time, e.end_time, e.venue, e.city, e.sort_order)
    returning id into v_new_ev;
    v_map := v_map || jsonb_build_object(e.id::text, v_new_ev);
  end loop;

  select min(date), max(date) into v_first, v_last from events where project_id = v_project;

  -- crew lines -> one event_crew slot per unit
  for ln in
    select * from quote_lines
    where quote_id = q.id and kind = 'crew' and quote_event_id is not null
    order by sort_order
  loop
    for i in 1 .. greatest(ceil(ln.qty)::int, 1) loop
      insert into event_crew (studio_id, event_id, crew_role_id, slot_label)
      values (
        q.studio_id,
        (v_map ->> ln.quote_event_id::text)::uuid,
        ln.ref_id,
        case when ln.qty > 1 then ln.description || ' #' || i else ln.description end
      );
    end loop;
  end loop;

  -- deliverable lines -> deliverables with due dates from turnaround
  insert into deliverables (studio_id, project_id, deliverable_type_id, name, spec, due_date, sort_order)
  select q.studio_id, v_project, dt.id, ql.description, coalesce(ql.spec, dt.default_spec),
         case when v_last is not null and dt.turnaround_days is not null
              then v_last + dt.turnaround_days end,
         ql.sort_order
  from quote_lines ql
  left join deliverable_types dt on dt.id = ql.ref_id
  where ql.quote_id = q.id and ql.kind = 'deliverable';

  -- payment schedule from the studio's split (last instalment absorbs rounding)
  v_total := coalesce(q.total, 0);
  select count(*) into v_count from payment_split_items where studio_id = q.studio_id;
  for s in select * from payment_split_items where studio_id = q.studio_id order by sort_order loop
    v_idx := v_idx + 1;
    if v_idx = v_count then
      v_amount := v_total - v_running;
    else
      v_amount := round(v_total * s.percent / 100);
      v_running := v_running + v_amount;
    end if;
    v_due := case s.anchor
      when 'on_booking'         then today_ist() + s.offset_days
      when 'before_first_event' then coalesce(v_first, today_ist()) - s.offset_days
      when 'after_last_event'   then coalesce(v_last,  today_ist()) + s.offset_days
    end;
    insert into payments (studio_id, project_id, name, percent, amount, due_date, sort_order)
    values (q.studio_id, v_project, s.name, s.percent, v_amount, v_due, s.sort_order);
  end loop;

  return v_project;
end $function$;

CREATE OR REPLACE FUNCTION public.accept_quote(p_token text, p_name text, p_expected_total numeric)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  q          public.quotes%rowtype;
  v_name     text := left(btrim(coalesce(p_name, '')), 120);
  v_project  uuid;
  v_portal   text;
  v_pname    text;
  v_pamount  numeric;
  v_pdue     date;
begin
  if p_token is null or p_token !~ '^[0-9a-f]{32}$' then
    raise exception 'quote is not open for acceptance';
  end if;
  select * into q from quotes where public_token = p_token for update;
  if not found or q.status not in ('sent', 'changes_requested') then
    raise exception 'quote is not open for acceptance';
  end if;
  if q.valid_until is not null and q.valid_until < today_ist() then
    raise exception 'quote has expired';
  end if;
  if p_expected_total is null or q.total <> p_expected_total then
    raise exception 'quote changed';
  end if;
  if length(v_name) < 2 then
    raise exception 'please type your full name to accept';
  end if;

  update quotes
     set status = 'accepted', accepted_name = v_name, accepted_at = now(), accepted_via = 'client'
   where id = q.id;

  perform set_config('app.lead_event_note', 'Quote accepted on the link', true);
  v_project := _convert_quote(q.id);
  update leads set status = 'won', lost_reason = null where id = q.lead_id and status <> 'won';
  perform set_config('app.lead_event_note', '', true);

  select portal_token into v_portal from project_private where project_id = v_project;
  select name, amount, due_date into v_pname, v_pamount, v_pdue
    from payments where project_id = v_project order by sort_order limit 1;

  return jsonb_build_object(
    'portal_token', v_portal,
    'first_payment', jsonb_build_object('name', v_pname, 'amount', v_pamount, 'due_date', v_pdue)
  );
end $function$;

CREATE OR REPLACE FUNCTION public.get_public_quote(p_token text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  q        public.quotes%rowtype;
  v_today  date := public.today_ist();
  v_result jsonb;
begin
  if p_token is null or p_token !~ '^[0-9a-f]{32}$' then
    return null;
  end if;
  select * into q from public.quotes where public_token = p_token and status <> 'draft';
  if not found then
    return null;
  end if;

  select jsonb_build_object(
    'quote', jsonb_build_object(
      'title', q.title,
      'status', q.status,
      'expired', q.status in ('sent', 'changes_requested') and q.valid_until is not null and q.valid_until < v_today,
      'valid_until', q.valid_until,
      'total', q.total,
      'package_price', q.total_override is not null,
      -- breakdown only when the total is calculated (no package price)
      'breakdown', case when q.total_override is null then jsonb_build_object(
                     'subtotal', q.subtotal, 'discount', q.discount,
                     'tax_percent', q.tax_percent, 'tax_amount', q.tax_amount) end,
      'notes', q.notes,
      'terms', q.terms,
      'accepted_name', case when q.status = 'accepted' then q.accepted_name end,
      'accepted_at', case when q.status = 'accepted' then q.accepted_at end,
      'change_request', case when q.status = 'changes_requested' then q.change_request end,
      'change_requested_at', case when q.status = 'changes_requested' then q.change_requested_at end),
    'client', (select jsonb_build_object('name', coalesce(c.name, l.name), 'partner_name', coalesce(c.partner_name, l.partner_name))
               from (select 1) x
               left join public.clients c on c.id = q.client_id
               left join public.leads   l on l.id = q.lead_id),
    'studio', (select jsonb_build_object('name', s.name, 'logo_url', s.logo_url, 'city', s.city,
                                         'whatsapp', s.whatsapp, 'upi_id', s.upi_id, 'upi_payee_name', s.upi_payee_name)
               from public.studios s where s.id = q.studio_id),
    'events', coalesce((
      select jsonb_agg(jsonb_build_object(
               'name', e.name, 'date', e.date, 'start_time', e.start_time, 'end_time', e.end_time,
               'venue', e.venue, 'city', e.city,
               'crew', coalesce((
                 select jsonb_agg(jsonb_build_object('role', c.description, 'qty', c.qty) order by c.first_sort)
                 from (select ql.description, sum(ql.qty)::int as qty, min(ql.sort_order) as first_sort
                       from public.quote_lines ql
                       where ql.quote_event_id = e.id and ql.kind = 'crew'
                       group by ql.description) c), '[]'::jsonb))
             order by e.sort_order)
      from public.quote_events e where e.quote_id = q.id), '[]'::jsonb),
    'services', coalesce((
      select jsonb_agg(jsonb_build_object('name', ql.description, 'qty', ql.qty::int) order by ql.sort_order)
      from public.quote_lines ql where ql.quote_id = q.id and ql.kind = 'service'), '[]'::jsonb),
    'deliverables', coalesce((
      select jsonb_agg(jsonb_build_object('name', ql.description, 'spec', ql.spec) order by ql.sort_order)
      from public.quote_lines ql where ql.quote_id = q.id and ql.kind = 'deliverable'), '[]'::jsonb),
    'payment_plan', coalesce((
      select jsonb_agg(jsonb_build_object('name', p.name, 'percent', p.percent, 'anchor', p.anchor,
                                          'offset_days', p.offset_days) order by p.sort_order)
      from public.payment_split_items p where p.studio_id = q.studio_id), '[]'::jsonb),
    -- after acceptance: the first instalment as booked, and the portal token
    'advance', (select jsonb_build_object('name', pay.name, 'amount', pay.amount, 'due_date', pay.due_date,
                                          'status', pay.status, 'paid_amount', pay.paid_amount)
                from public.projects pr join public.payments pay on pay.project_id = pr.id
                where pr.quote_id = q.id and q.status = 'accepted'
                order by pay.sort_order limit 1),
    'portal_token', (select pp.portal_token from public.projects pr join public.project_private pp on pp.project_id = pr.id
                     where pr.quote_id = q.id and q.status = 'accepted'),
    'today', v_today
  ) into v_result;

  return v_result;
end $function$;

CREATE OR REPLACE FUNCTION public.get_portal(p_token text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  pr public.projects%rowtype;
  v_total numeric;
begin
  select p.* into pr
    from projects p join project_private pp on pp.project_id = p.id
   where pp.portal_token = p_token and p.status <> 'cancelled';
  if not found then
    return null;
  end if;
  select total_amount into v_total from project_private where project_id = pr.id;

  return jsonb_build_object(
    'project', jsonb_build_object('name', pr.name, 'status', pr.status, 'total_amount', v_total),
    'client_name', (select c.name from clients c where c.id = pr.client_id),
    'studio', (select jsonb_build_object('name', s.name, 'logo_url', s.logo_url, 'whatsapp', s.whatsapp,
                                         'email', s.email, 'upi_id', s.upi_id,
                                         'upi_payee_name', s.upi_payee_name)
               from studios s where s.id = pr.studio_id),
    'events', coalesce((select jsonb_agg(jsonb_build_object(
                  'name', e.name, 'date', e.date, 'start_time', e.start_time, 'end_time', e.end_time,
                  'venue', e.venue, 'city', e.city,
                  'crew', coalesce((select jsonb_agg(jsonb_build_object(
                              'role', ec.slot_label,
                              'name', tm.name,
                              'phone', case when tm.show_phone_to_client then tm.phone end)
                              order by ec.slot_label)
                            from event_crew ec
                            join team_members tm on tm.id = ec.team_member_id
                            where ec.event_id = e.id), '[]'::jsonb))
                  order by e.date nulls last, e.sort_order)
               from events e where e.project_id = pr.id), '[]'::jsonb),
    'deliverables', coalesce((select jsonb_agg(jsonb_build_object(
                  'name', d.name, 'spec', d.spec, 'status', d.status, 'due_date', d.due_date,
                  'gallery_url', d.gallery_url)
                  order by d.sort_order)
               from deliverables d where d.project_id = pr.id and d.visible_to_client), '[]'::jsonb),
    'payments', coalesce((select jsonb_agg(jsonb_build_object(
                  'name', p.name, 'amount', p.amount, 'paid_amount', p.paid_amount,
                  'due_date', p.due_date, 'status', p.status,
                  'overdue', (p.status in ('due', 'partially_paid') and p.due_date < today_ist()))
                  order by p.sort_order)
               from payments p where p.project_id = pr.id and p.status <> 'waived'), '[]'::jsonb),
    'requests', coalesce((select jsonb_agg(jsonb_build_object(
                  'category', r.category, 'description', r.description, 'status', r.status,
                  'created_at', r.created_at)
                  order by r.created_at desc)
               from client_requests r where r.project_id = pr.id), '[]'::jsonb)
  );
end $function$;

CREATE OR REPLACE FUNCTION public.submit_portal_request(p_token text, p_category text, p_description text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  pr public.projects%rowtype;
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
  insert into client_requests (studio_id, project_id, category, description, source)
  values (pr.studio_id, pr.id, coalesce(nullif(p_category, ''), 'other'),
          left(trim(p_description), 4000), 'portal');
  return true;
end $function$;

-- ---------- 2. who may write projects / events / crew slots ----------
-- Before: members_all (crew could create, edit and delete). Now crew read only.
do $$
declare t text;
begin
  foreach t in array array['projects','events','event_crew'] loop
    execute format('drop policy members_all on public.%I', t);
    execute format('create policy members_read on public.%I for select to authenticated
                      using (public.is_studio_member(studio_id))', t);
    execute format('create policy managers_insert on public.%I for insert to authenticated
                      with check (public.has_studio_role(studio_id, array[''owner'',''manager'']::public.member_role[]))', t);
    execute format('create policy managers_update on public.%I for update to authenticated
                      using (public.has_studio_role(studio_id, array[''owner'',''manager'']::public.member_role[]))
                      with check (public.has_studio_role(studio_id, array[''owner'',''manager'']::public.member_role[]))', t);
    execute format('create policy managers_delete on public.%I for delete to authenticated
                      using (public.has_studio_role(studio_id, array[''owner'',''manager'']::public.member_role[]))', t);
  end loop;
end $$;

-- projects: created by create_project()/_convert_quote(), deleted by delete_project().
-- Direct updates only to these columns (not studio, client, quote or lead links).
revoke insert, update, delete on public.projects from authenticated;
grant update (name, type, status) on public.projects to authenticated;

-- events: add/delete directly (RLS: owner/manager); can't move to another project or studio.
revoke update on public.events from authenticated;
grant update (name, date, start_time, end_time, venue, city, notes, sort_order) on public.events to authenticated;

alter table public.projects add constraint projects_text_len
  check (length(name) between 1 and 120 and length(type) between 1 and 40);
alter table public.events add constraint events_text_len
  check (length(name) between 1 and 80 and coalesce(length(venue), 0) <= 200
         and coalesce(length(city), 0) <= 80 and coalesce(length(notes), 0) <= 2000);

-- ---------- 4a. create_project: manual project, no quote ---------------
-- p_project: {name, type, total_amount}
-- p_client:  {id} for an existing client, or {name, partner_name, phone, email, city}
-- p_events:  [{name, date, start_time, end_time, venue, city}]  (up to 30)
create function public.create_project(p_studio_id uuid, p_project jsonb, p_client jsonb, p_events jsonb default '[]'::jsonb)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_client  uuid;
  v_project uuid;
  v_name    text := nullif(trim(p_project ->> 'name'), '');
  v_type    text := coalesce(nullif(trim(p_project ->> 'type'), ''), 'wedding');
  v_total   numeric;
  v_cname   text;
  v_phone   text;
  v_email   text;
  e         jsonb;
  i         int := 0;
begin
  if not public.has_studio_role(p_studio_id, array['owner','manager']::public.member_role[]) then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  if v_name is null or length(v_name) > 120 then
    raise exception 'project name is required (up to 120 characters)';
  end if;
  if length(v_type) > 40 then
    raise exception 'project type is too long';
  end if;
  begin
    v_total := coalesce(nullif(p_project ->> 'total_amount', '')::numeric, 0);
  exception when others then
    raise exception 'total must be a number';
  end;
  if v_total < 0 or v_total > 1000000000 or v_total <> trunc(v_total) then
    raise exception 'total must be whole rupees, 0 or more';
  end if;

  if nullif(p_client ->> 'id', '') is not null then
    select c.id into v_client from public.clients c
     where c.id = (p_client ->> 'id')::uuid and c.studio_id = p_studio_id;
    if v_client is null then
      raise exception 'client not found';
    end if;
  else
    v_cname := nullif(trim(p_client ->> 'name'), '');
    v_phone := nullif(trim(p_client ->> 'phone'), '');
    v_email := nullif(lower(trim(p_client ->> 'email')), '');
    if v_cname is null or length(v_cname) > 120 then
      raise exception 'client name is required (up to 120 characters)';
    end if;
    if v_phone is not null and v_phone !~ '^\+[1-9][0-9]{7,14}$' then
      raise exception 'phone must be in international format, e.g. +919820012345';
    end if;
    if v_email is not null and (length(v_email) > 200 or v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$') then
      raise exception 'email is not valid';
    end if;
    insert into public.clients (studio_id, name, partner_name, phone, email, city)
    values (p_studio_id, v_cname, left(nullif(trim(p_client ->> 'partner_name'), ''), 120), v_phone, v_email,
            left(nullif(trim(p_client ->> 'city'), ''), 80))
    returning id into v_client;
  end if;

  if jsonb_typeof(coalesce(p_events, '[]'::jsonb)) <> 'array' or jsonb_array_length(coalesce(p_events, '[]'::jsonb)) > 30 then
    raise exception 'events must be a list of up to 30';
  end if;

  insert into public.projects (studio_id, client_id, name, type)
  values (p_studio_id, v_client, v_name, v_type)
  returning id into v_project;
  insert into public.project_private (project_id, studio_id, total_amount)
  values (v_project, p_studio_id, v_total);

  for e in select value from jsonb_array_elements(coalesce(p_events, '[]'::jsonb)) loop
    if nullif(trim(e ->> 'name'), '') is null or length(trim(e ->> 'name')) > 80 then
      raise exception 'every event needs a name (up to 80 characters)';
    end if;
    begin
      insert into public.events (studio_id, project_id, name, date, start_time, end_time, venue, city, sort_order)
      values (p_studio_id, v_project, trim(e ->> 'name'),
              nullif(e ->> 'date', '')::date, nullif(e ->> 'start_time', '')::time, nullif(e ->> 'end_time', '')::time,
              left(nullif(trim(e ->> 'venue'), ''), 200), left(nullif(trim(e ->> 'city'), ''), 80), i);
    exception when invalid_datetime_format or datetime_field_overflow then
      raise exception 'event % has an invalid date or time', i + 1;
    end;
    i := i + 1;
  end loop;

  return v_project;
end $$;

-- ---------- 4b. delete_project ----------------------------------------
-- Type the name to confirm. Refused once money is recorded (archive instead).
-- A project made from a quote: the booking is undone, the quote goes back to
-- draft (so the couple's link stops working) and the lead back to quoted.
create function public.delete_project(p_project_id uuid, p_confirm_name text)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  pr public.projects%rowtype;
begin
  select * into pr from public.projects where id = p_project_id for update;
  if not found or not public.has_studio_role(pr.studio_id, array['owner','manager']::public.member_role[]) then
    raise exception 'project not found';
  end if;
  if trim(coalesce(p_confirm_name, '')) <> trim(pr.name) then
    raise exception 'type the project name exactly to delete it';
  end if;
  if exists (select 1 from public.payments where project_id = pr.id and paid_amount > 0)
     or exists (select 1 from public.expenses where project_id = pr.id)
     or exists (select 1 from public.crew_payouts where project_id = pr.id) then
    raise exception 'money is recorded on this project: archive it instead';
  end if;

  if pr.quote_id is not null then
    update public.quotes
       set status = 'draft', accepted_at = null, accepted_name = null, accepted_via = null,
           accepted_by = null, viewed_at = null
     where id = pr.quote_id;
  end if;
  if pr.lead_id is not null then
    perform set_config('app.lead_event_note', 'Project deleted: booking undone', true);
    update public.leads set status = 'quoted' where id = pr.lead_id and status = 'won';
    perform set_config('app.lead_event_note', '', true);
  end if;

  delete from public.projects where id = pr.id;  -- events, slots, payments, deliverables, private row cascade
end $$;

revoke execute on function public.create_project(uuid, jsonb, jsonb, jsonb) from public, anon;
revoke execute on function public.delete_project(uuid, text) from public, anon;
grant execute on function public.create_project(uuid, jsonb, jsonb, jsonb) to authenticated, service_role;
grant execute on function public.delete_project(uuid, text) to authenticated, service_role;

-- ---------- self-check: nothing lost in the move -----------------------
do $$
begin
  if (select count(*) from public.projects) <> (select count(*) from public.project_private) then
    raise exception 'project_private row count does not match projects';
  end if;
end $$;
