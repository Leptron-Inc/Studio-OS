-- Day 12: "Load demo wedding".
-- One transaction, safe to run twice. No new tables.
--
--  1. is_demo marker on leads, clients, quotes, projects, team_members. Everything else
--     (events, crew slots, payments, deliverables, requests...) hangs off a project and goes with it.
--     Users can never set or change is_demo: a trigger refuses it for the `authenticated` and `anon`
--     roles (table-level grants on leads/clients would otherwise let them). Only the two
--     security-definer functions below, and service_role (scripts), can write it.
--  2. One demo project per studio (partial unique index).
--  3. v_project_finance gets is_demo as its last column, so every money read can leave demo out.
--  4. demo_state / load_demo_wedding / remove_demo_wedding (owner and manager only).
--     load refuses unless the studio has no real lead and no real project.
--  5. The demo quote link is off: get_public_quote does not return demo quotes.
begin;

-- ---------- 1. marker ---------------------------------------------------
alter table public.leads        add column if not exists is_demo boolean not null default false;
alter table public.clients      add column if not exists is_demo boolean not null default false;
alter table public.quotes       add column if not exists is_demo boolean not null default false;
alter table public.projects     add column if not exists is_demo boolean not null default false;
alter table public.team_members add column if not exists is_demo boolean not null default false;

-- team_members is column-level readable: the app needs to see which people are demo
grant select (is_demo) on public.team_members to authenticated;

create or replace function public.guard_is_demo() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_user in ('authenticated', 'anon') then
    if tg_op = 'INSERT' and new.is_demo then
      raise exception 'demo rows can only be created by load_demo_wedding' using errcode = '42501';
    end if;
    if tg_op = 'UPDATE' and new.is_demo is distinct from old.is_demo then
      raise exception 'the demo marker can''t be changed' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;
revoke execute on function public.guard_is_demo() from public, anon, authenticated;

do $$
declare t text;
begin
  foreach t in array array['leads', 'clients', 'quotes', 'projects', 'team_members'] loop
    execute format('drop trigger if exists guard_is_demo on public.%I', t);
    execute format('create trigger guard_is_demo before insert or update on public.%I
                    for each row execute function public.guard_is_demo()', t);
  end loop;
end $$;

-- ---------- 2. one demo project per studio ------------------------------
create unique index if not exists projects_one_demo_per_studio on public.projects (studio_id) where is_demo;

-- ---------- 3. finance view: is_demo last ---------------------------------
create or replace view public.v_project_finance with (security_invoker = true) as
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
       pay.received - coalesce(po.payouts, 0) - coalesce(ex.expenses, 0) as profit,
       coalesce(po.paid, 0)     as paid_out,
       p.is_demo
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
left join lateral (
  select sum(c.amount) as payouts, sum(c.amount) filter (where c.status = 'paid') as paid
  from public.crew_payouts c where c.project_id = p.id
) po on true
left join lateral (select sum(e.amount) as expenses from public.expenses e where e.project_id = p.id) ex on true
where public.has_studio_role(p.studio_id, array['owner','manager']::public.member_role[]);

grant select on public.v_project_finance to authenticated;
grant all on public.v_project_finance to service_role;

-- ---------- 4a. demo_state ------------------------------------------------
-- {demo_project_id, has_real_data}. has_real_data = any non-demo lead or project.
create or replace function public.demo_state(p_studio_id uuid)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.has_studio_role(p_studio_id, array['owner','manager']::public.member_role[]) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'demo_project_id', (select id from public.projects where studio_id = p_studio_id and is_demo limit 1),
    'has_real_data', exists (select 1 from public.leads    where studio_id = p_studio_id and not is_demo)
                  or exists (select 1 from public.projects where studio_id = p_studio_id and not is_demo));
end $$;
revoke execute on function public.demo_state(uuid) from public, anon;
grant execute on function public.demo_state(uuid) to authenticated, service_role;

-- ---------- 4b. load_demo_wedding ------------------------------------------
-- Builds the sample through the real functions: save_quote, send_quote, accept_quote (the client
-- path, so the quote ends up exactly as a couple accepting it leaves it), which converts it into a
-- project, events, crew slots, deliverables and the payment schedule; record_receipt for the advance.
-- Then marks the rows demo, switches the portal off and assigns the demo crew.
create or replace function public.load_demo_wedding(p_studio_id uuid)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_today   date := public.today_ist();
  v_project uuid;
  v_lead    uuid;
  v_lead2   uuid;
  v_quote   uuid;
  v_token   text;
  v_client  uuid;
  v_cand    uuid; v_trad uuid; v_cine uuid; v_vid uuid; v_asst uuid;
  v_led     uuid;
  v_photos  uuid; v_film uuid; v_reel uuid; v_album uuid;
  v_m1 uuid; v_m2 uuid; v_m3 uuid;
  v_events  jsonb;
  v_lines   jsonb;
  v_total   numeric;
  v_adv     public.payments%rowtype;
begin
  if auth.uid() is null or not public.has_studio_role(p_studio_id, array['owner','manager']::public.member_role[]) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  perform 1 from public.studios where id = p_studio_id for update;   -- two clicks at once: one wins

  if exists (select 1 from public.leads    where studio_id = p_studio_id and not is_demo)
     or exists (select 1 from public.projects where studio_id = p_studio_id and not is_demo) then
    raise exception 'the demo wedding can only be loaded into an empty studio' using errcode = '22023';
  end if;
  select id into v_project from public.projects where studio_id = p_studio_id and is_demo;
  if found then return v_project; end if;

  -- catalogue items by name (null when the studio renamed or deleted them: the lines still work)
  select id into v_cand  from public.crew_roles where studio_id = p_studio_id and name = 'Candid Photographer'      limit 1;
  select id into v_trad  from public.crew_roles where studio_id = p_studio_id and name = 'Traditional Photographer' limit 1;
  select id into v_cine  from public.crew_roles where studio_id = p_studio_id and name = 'Cinematographer'         limit 1;
  select id into v_vid   from public.crew_roles where studio_id = p_studio_id and name = 'Traditional Videographer' limit 1;
  select id into v_asst  from public.crew_roles where studio_id = p_studio_id and name = 'Assistant'               limit 1;
  select id into v_led   from public.services   where studio_id = p_studio_id and name = 'LED Screen'              limit 1;
  select id into v_photos from public.deliverable_types where studio_id = p_studio_id and name = 'Edited Photos'    limit 1;
  select id into v_film   from public.deliverable_types where studio_id = p_studio_id and name = 'Highlight Film'   limit 1;
  select id into v_reel   from public.deliverable_types where studio_id = p_studio_id and name = 'Teaser / Reel'   limit 1;
  select id into v_album  from public.deliverable_types where studio_id = p_studio_id and name = 'Album'           limit 1;

  -- demo crew (fake number: the WhatsApp buttons treat it as no number)
  insert into public.team_members (studio_id, name, phone, role_title, member_type, default_crew_role_id, day_rate, priority, is_demo)
  values (p_studio_id, 'Rohan Mehta (Demo)', '+910000000000', 'Lead photographer', 'in_house', v_cand, 15000, 1, true)
  returning id into v_m1;
  insert into public.team_members (studio_id, name, phone, role_title, member_type, default_crew_role_id, day_rate, priority, is_demo)
  values (p_studio_id, 'Isha Nair (Demo)', '+910000000000', 'Cinematographer', 'in_house', v_cine, 18000, 2, true)
  returning id into v_m2;
  insert into public.team_members (studio_id, name, phone, role_title, member_type, default_crew_role_id, day_rate, priority, is_demo)
  values (p_studio_id, 'Kabir Singh (Demo)', '+910000000000', 'Second photographer', 'freelancer', v_cand, 9000, 3, true)
  returning id into v_m3;

  -- the enquiry that became this wedding, and one still open
  insert into public.leads (studio_id, name, partner_name, phone, city, wedding_date, budget, source, events_note, notes, is_demo)
  values (p_studio_id, 'Aarav Sharma (Demo)', 'Meera Iyer', '+910000000000', 'Jaipur', v_today + 5, 250000, 'instagram',
          'Haldi, Wedding and Reception', 'Sample enquiry created by Load demo wedding.', true)
  returning id into v_lead;
  insert into public.leads (studio_id, name, partner_name, phone, city, wedding_date, budget, source, status, follow_up_on, notes, is_demo)
  values (p_studio_id, 'Neha Kapoor (Demo)', 'Vikram Rao', '+910000000000', 'Udaipur', v_today + 120, 300000, 'referral',
          'contacted', v_today, 'Sample enquiry: follow up due today.', true)
  returning id into v_lead2;

  -- the quote, built and sent like the quote builder does
  insert into public.quotes (studio_id, lead_id, title, valid_until, notes, terms, is_demo)
  values (p_studio_id, v_lead, 'Aarav & Meera Wedding (Demo)', null,
          'Sample quote. Replace it with your own after you remove the demo.', null, true)
  returning id into v_quote;

  v_events := jsonb_build_array(
    jsonb_build_object('key', 'e1', 'name', 'Haldi',     'date', v_today + 3, 'start_time', '10:00', 'end_time', '13:00', 'venue', 'Sample Farmhouse', 'city', 'Jaipur'),
    jsonb_build_object('key', 'e2', 'name', 'Wedding',   'date', v_today + 5, 'start_time', '09:00', 'end_time', '15:00', 'venue', 'Sample Palace',    'city', 'Jaipur'),
    jsonb_build_object('key', 'e3', 'name', 'Reception', 'date', v_today + 5, 'start_time', '19:00', 'end_time', '23:00', 'venue', 'Sample Banquet',   'city', 'Jaipur'));
  v_lines := jsonb_build_array(
    jsonb_build_object('event_key', 'e1', 'kind', 'crew', 'ref_id', v_cand, 'description', 'Candid Photographer (half day)',      'qty', 1, 'day', 'half', 'unit_price',  9000, 'amount',  9000),
    jsonb_build_object('event_key', 'e1', 'kind', 'crew', 'ref_id', v_cine, 'description', 'Cinematographer (half day)',         'qty', 1, 'day', 'half', 'unit_price', 11000, 'amount', 11000),
    jsonb_build_object('event_key', 'e2', 'kind', 'crew', 'ref_id', v_cand, 'description', 'Candid Photographer (full day)',      'qty', 2, 'day', 'full', 'unit_price', 15000, 'amount', 30000),
    jsonb_build_object('event_key', 'e2', 'kind', 'crew', 'ref_id', v_trad, 'description', 'Traditional Photographer (full day)', 'qty', 1, 'day', 'full', 'unit_price', 12000, 'amount', 12000),
    jsonb_build_object('event_key', 'e2', 'kind', 'crew', 'ref_id', v_cine, 'description', 'Cinematographer (full day)',         'qty', 1, 'day', 'full', 'unit_price', 18000, 'amount', 18000),
    jsonb_build_object('event_key', 'e2', 'kind', 'crew', 'ref_id', v_vid,  'description', 'Traditional Videographer (full day)', 'qty', 1, 'day', 'full', 'unit_price', 12000, 'amount', 12000),
    jsonb_build_object('event_key', 'e3', 'kind', 'crew', 'ref_id', v_cand, 'description', 'Candid Photographer (half day)',      'qty', 1, 'day', 'half', 'unit_price',  9000, 'amount',  9000),
    jsonb_build_object('event_key', 'e3', 'kind', 'crew', 'ref_id', v_cine, 'description', 'Cinematographer (half day)',         'qty', 1, 'day', 'half', 'unit_price', 11000, 'amount', 11000),
    jsonb_build_object('kind', 'service',     'ref_id', v_led,    'description', 'LED Screen',     'qty', 1, 'unit_price', 18000, 'amount', 18000),
    jsonb_build_object('kind', 'deliverable', 'ref_id', v_photos, 'description', 'Edited Photos',  'spec', '500 photos',       'qty', 1, 'unit_price', 20000, 'amount', 20000),
    jsonb_build_object('kind', 'deliverable', 'ref_id', v_film,   'description', 'Highlight Film', 'spec', '4-5 minutes',      'qty', 1, 'unit_price', 35000, 'amount', 35000),
    jsonb_build_object('kind', 'deliverable', 'ref_id', v_reel,   'description', 'Teaser / Reel',  'spec', '60 seconds',       'qty', 1, 'unit_price', 10000, 'amount', 10000),
    jsonb_build_object('kind', 'deliverable', 'ref_id', v_album,  'description', 'Album',          'spec', '12x36, 40 sheets', 'qty', 1, 'unit_price', 25000, 'amount', 25000));
  v_total := 226000;

  perform public.save_quote(v_quote,
    jsonb_build_object('title', 'Aarav & Meera Wedding (Demo)', 'valid_until', null,
                       'notes', 'Sample quote. Replace it with your own after you remove the demo.', 'terms', null,
                       'subtotal', v_total, 'discount', 0, 'tax_percent', 0, 'tax_amount', 0, 'total', v_total, 'total_override', null),
    v_events, v_lines);
  v_token := public.send_quote(v_quote);
  perform public.accept_quote(v_token, 'Aarav Sharma (Demo)', v_total);   -- the couple's path

  select id into v_project from public.projects where quote_id = v_quote;
  select client_id into v_client from public.projects where id = v_project;
  update public.projects set is_demo = true where id = v_project;
  update public.clients  set is_demo = true where id = v_client;
  update public.project_private set portal_enabled = false, notes = 'Sample wedding created by Load demo wedding.'
   where project_id = v_project;

  -- crew: the Haldi and most of the Wedding are staffed; the rest stay open (red dots on the dashboard)
  update public.event_crew ec set team_member_id = a.m
    from (values ('Haldi',    'Candid Photographer (half day)',         v_m1),
                 ('Haldi',    'Cinematographer (half day)',             v_m2),
                 ('Wedding',  'Candid Photographer (full day) #1',      v_m1),
                 ('Wedding',  'Candid Photographer (full day) #2',      v_m3),
                 ('Wedding',  'Cinematographer (full day)',             v_m2)) a(ev, slot, m)
    join public.events e on e.project_id = v_project and e.name = a.ev
   where ec.event_id = e.id and ec.slot_label = a.slot;

  -- the advance is in; the second instalment is due before the first event, so it is overdue
  select * into v_adv from public.payments where project_id = v_project order by sort_order limit 1;
  perform public.record_receipt(v_adv.id, v_adv.amount, v_today, 'upi', 'DEMO-UPI-0001', 'demo-advance-' || v_project::text);

  -- post-production and client requests, so those cards have something to show
  update public.deliverables set status = 'in_progress' where project_id = v_project and name = 'Teaser / Reel';
  update public.deliverables set status = 'review'      where project_id = v_project and name = 'Edited Photos';
  insert into public.client_requests (studio_id, project_id, category, description, source)
  values (p_studio_id, v_project, 'album', 'Please add the family group photos from the Haldi to the album.', 'portal');

  return v_project;
end $$;
revoke execute on function public.load_demo_wedding(uuid) from public, anon;
grant execute on function public.load_demo_wedding(uuid) to authenticated, service_role;

-- ---------- 4c. remove_demo_wedding ---------------------------------------
create or replace function public.remove_demo_wedding(p_studio_id uuid)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_projects int;
begin
  if auth.uid() is null or not public.has_studio_role(p_studio_id, array['owner','manager']::public.member_role[]) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  perform 1 from public.studios where id = p_studio_id for update;

  -- demo crew on a real project: stop, don't silently unassign real work
  if exists (select 1 from public.event_crew ec
             join public.team_members tm on tm.id = ec.team_member_id and tm.is_demo
             join public.events e on e.id = ec.event_id
             join public.projects p on p.id = e.project_id and not p.is_demo
             where ec.studio_id = p_studio_id) then
    raise exception 'a demo crew member is assigned on a real project: unassign them first' using errcode = '22023';
  end if;

  -- order matters: the project holds the links to the quote and lead; children go with it
  delete from public.projects     where studio_id = p_studio_id and is_demo;
  get diagnostics v_projects = row_count;
  delete from public.quotes       where studio_id = p_studio_id and is_demo;
  delete from public.leads        where studio_id = p_studio_id and is_demo;
  delete from public.clients      where studio_id = p_studio_id and is_demo;
  delete from public.team_members where studio_id = p_studio_id and is_demo;
  return jsonb_build_object('removed', v_projects > 0);
end $$;
revoke execute on function public.remove_demo_wedding(uuid) from public, anon;
grant execute on function public.remove_demo_wedding(uuid) to authenticated, service_role;

-- ---------- 5. the demo quote link is off ----------------------------------
-- Same body as before, one extra condition. The text is rewritten in place so the rest of the
-- function can't drift from what is deployed; the check makes this a no-op on a second run.
do $$
declare
  v_def text := pg_get_functiondef('public.get_public_quote(text)'::regprocedure);
  v_new text;
begin
  if v_def like '%and not is_demo%' then return; end if;
  v_new := replace(v_def, 'where public_token = p_token and status <> ''draft'';',
                          'where public_token = p_token and status <> ''draft'' and not is_demo;');
  if v_new = v_def then raise exception 'get_public_quote: expected text not found'; end if;
  execute v_new;
end $$;

commit;
