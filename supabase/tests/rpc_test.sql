-- Onboarding/settings RPCs, table grants and RLS. Rollback-only.
-- Run: npx supabase db query --remote --yes -f supabase/tests/rpc_test.sql
-- Nothing is kept: the block always ends in RAISE EXCEPTION carrying the report.
-- Report: summary first ("ALL PASSED" / "n FAILED"), PASS ids on one line, full text for each FAIL.
-- (The client truncates long error messages, so passes are kept short.)
-- Owner = first signed-up user. Crew = a throwaway auth.users row (rolled back too).
-- (Not a pgTAP file: `supabase test db` will report it as failing.)
do $$
declare
  v_owner  uuid := (select id from auth.users order by created_at limit 1);
  v_crew   uuid := gen_random_uuid();
  v_studio uuid;
  v_project uuid;
  v_lead   uuid;
  v_asha   uuid;
  v_out    text := '';
  v_fail   int  := 0;
  v_txt    text;
  v_n      int;
begin
  if v_owner is null then
    raise exception 'no users in auth.users: sign in once first';
  end if;

  -- ---------- 0. structure checks (as postgres) ----------------------
  select string_agg(c.relname, ', ') into v_txt
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity;
  if v_txt is null then v_out := v_out || 'PASS 0a  ';
  else v_fail := v_fail + 1; v_out := v_out || E'FAIL 0a RLS disabled on: ' || v_txt || E'\n'; end if;

  select string_agg(distinct c.relname, ', ') into v_txt
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  cross join unnest(array['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER']) p(priv)
  where n.nspname = 'public' and c.relkind in ('r','v','m') and has_table_privilege('anon', c.oid, p.priv);
  if v_txt is null then v_out := v_out || 'PASS 0b  ';
  else v_fail := v_fail + 1; v_out := v_out || E'FAIL 0b anon has privileges on: ' || v_txt || E'\n'; end if;

  select string_agg(c.relname, ', ') into v_txt
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind in ('r','v') and not has_table_privilege('authenticated', c.oid, 'SELECT')
    and c.relname <> all (array['enquiry_rate_limits']);  -- internal: only security-definer RPCs touch it
  if v_txt is null then v_out := v_out || 'PASS 0c  ';
  else v_fail := v_fail + 1; v_out := v_out || E'FAIL 0c authenticated lacks SELECT on: ' || v_txt || E'\n'; end if;

  select string_agg(c.relname, ', ') into v_txt
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind in ('r','v')
    and not (has_table_privilege('service_role', c.oid, 'SELECT') and (c.relkind = 'v' or
             (has_table_privilege('service_role', c.oid, 'INSERT') and has_table_privilege('service_role', c.oid, 'UPDATE')
              and has_table_privilege('service_role', c.oid, 'DELETE'))));
  if v_txt is null then v_out := v_out || 'PASS 0d  ';
  else v_fail := v_fail + 1; v_out := v_out || E'FAIL 0d service_role lacks access on: ' || v_txt || E'\n'; end if;

  if has_column_privilege('authenticated', 'public.studios', 'plan', 'UPDATE')
     or has_column_privilege('authenticated', 'public.studios', 'slug', 'UPDATE') then
    v_fail := v_fail + 1; v_out := v_out || E'FAIL 0e authenticated can UPDATE studios.plan/slug\n';
  else v_out := v_out || 'PASS 0e  '; end if;

  select string_agg(distinct p.priv, ', ') into v_txt
  from unnest(array['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER']) p(priv)
  where has_table_privilege('authenticated', 'public.enquiry_rate_limits', p.priv)
     or has_table_privilege('anon', 'public.enquiry_rate_limits', p.priv);
  if v_txt is null then v_out := v_out || 'PASS 0f  ';
  else v_fail := v_fail + 1; v_out := v_out || E'FAIL 0f enquiry_rate_limits exposed: ' || v_txt || E'\n'; end if;

  -- has_function_privilege includes PUBLIC, so this also covers "revoked from public"
  if has_function_privilege('anon', 'public.log_lead_event()', 'EXECUTE')
     or has_function_privilege('authenticated', 'public.log_lead_event()', 'EXECUTE')
     or not (select prosecdef and proconfig @> array['search_path=""'] from pg_proc where oid = 'public.log_lead_event()'::regprocedure) then
    v_fail := v_fail + 1; v_out := v_out || E'FAIL 0g log_lead_event executable by clients, or not definer with fixed search_path\n';
  else v_out := v_out || 'PASS 0g  '; end if;

  select string_agg(format('%s=>%s', i, coalesce(public.normalize_phone(i), 'null')), ' ') into v_txt
  from unnest(array['98200 12345', '098200 12345', '919820012345', '+91 98200-12345', '+14155552671', '12345', '5820012345', '']) i;
  if v_txt = '98200 12345=>+919820012345 098200 12345=>+919820012345 919820012345=>+919820012345 '
          || '+91 98200-12345=>+919820012345 +14155552671=>+14155552671 12345=>null 5820012345=>null =>null' then
    v_out := v_out || 'PASS 0h  ';
  else v_fail := v_fail + 1; v_out := v_out || E'FAIL 0h normalize_phone: ' || v_txt || E'\n'; end if;

  -- throwaway crew login (auth trigger creates its profile)
  insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at)
  values (v_crew, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
          'rpc-test-crew@example.invalid', '{"full_name":"RPC Test Crew"}', now(), now());

  -- ---------- 1-5. owner: onboarding + settings RPCs -----------------
  perform set_config('request.jwt.claims', json_build_object('sub', v_owner, 'role', 'authenticated')::text, true);
  set local role authenticated;

  begin
    if not public.is_slug_available('ab') and public.is_slug_available('rpc-test-studio-zz') then
      v_out := v_out || 'PASS 1  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 1 slug check returned wrong values\n'; end if;
  exception when others then v_fail := v_fail + 1; v_out := v_out || E'FAIL 1 slug check: ' || sqlerrm || E'\n';
  end;

  begin
    v_studio := public.create_studio('RPC Test', 'rpc-test-studio-zz', '+919820012345', 'Mumbai');
    if not public.is_slug_available('rpc-test-studio-zz') then
      v_out := v_out || 'PASS 2  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 2 slug still available after create_studio\n'; end if;
  exception when others then v_fail := v_fail + 1; v_out := v_out || E'FAIL 2 create_studio: ' || sqlerrm || E'\n';
  end;

  begin
    select format('%s/%s/%s, split %s, terms %s',
      (select count(*) from public.crew_roles where studio_id = v_studio),
      (select count(*) from public.services where studio_id = v_studio),
      (select count(*) from public.deliverable_types where studio_id = v_studio),
      (select string_agg(percent::int::text, '/' order by sort_order) from public.payment_split_items where studio_id = v_studio),
      (select default_terms is not null from public.studios where id = v_studio))
    into v_txt;
    if v_txt = '6/3/5, split 50/40/10, terms t' then v_out := v_out || 'PASS 3  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 3 seeded defaults: ' || v_txt || E'\n'; end if;
  exception when others then v_fail := v_fail + 1; v_out := v_out || E'FAIL 3 seeded read: ' || sqlerrm || E'\n';
  end;

  begin
    perform public.save_payment_split(v_studio,
      '[{"name":"A","percent":60,"anchor":"on_booking","offset_days":0},
        {"name":"B","percent":30,"anchor":"after_last_event","offset_days":10}]');
    v_fail := v_fail + 1; v_out := v_out || E'FAIL 4 a 90% split was accepted\n';
  exception when others then
    if sqlerrm like 'payment split must total 100%' then v_out := v_out || 'PASS 4  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 4 90% split failed for the wrong reason: ' || sqlerrm || E'\n'; end if;
  end;

  begin
    perform public.save_payment_split(v_studio,
      '[{"name":"A","percent":33.33,"anchor":"on_booking","offset_days":5},
        {"name":"B","percent":33.33,"anchor":"before_first_event","offset_days":7},
        {"name":"C","percent":33.34,"anchor":"after_last_event","offset_days":45}]');
    select string_agg(name || ':' || percent || ':' || offset_days, ', ' order by sort_order) into v_txt
      from public.payment_split_items where studio_id = v_studio;
    if v_txt = 'A:33.33:0, B:33.33:7, C:33.34:45' then v_out := v_out || 'PASS 5  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 5 split saved as: ' || coalesce(v_txt, '(no rows)') || E'\n'; end if;
  exception when others then v_fail := v_fail + 1; v_out := v_out || E'FAIL 5 100% split: ' || sqlerrm || E'\n';
  end;

  -- owner settings writes the app makes
  begin
    update public.studios set upi_id = 'rpc@okhdfcbank', default_terms = 'x' where id = v_studio;
    insert into public.packages (studio_id, name) values (v_studio, 'RPC Package');
    v_out := v_out || 'PASS 6a  ';
  exception when others then v_fail := v_fail + 1; v_out := v_out || E'FAIL 6a owner settings write: ' || sqlerrm || E'\n';
  end;

  begin
    update public.studios set plan = 'pro' where id = v_studio;
    v_fail := v_fail + 1; v_out := v_out || E'FAIL 6b owner could change studios.plan\n';
  exception when insufficient_privilege then v_out := v_out || 'PASS 6b  ';
  end;

  -- money data for the crew checks: lead, client, project, payment, expense, payout
  begin
    insert into public.leads (studio_id, name) values (v_studio, 'RPC Lead') returning id into v_lead;
    insert into public.projects (studio_id, name, total_amount) values (v_studio, 'RPC Wedding', 200000)
      returning id into v_project;
    insert into public.payments (studio_id, project_id, name, amount, paid_amount, status)
      values (v_studio, v_project, 'Advance', 100000, 100000, 'paid');
    insert into public.expenses (studio_id, project_id, description, amount)
      values (v_studio, v_project, 'Travel', 5000);
    select count(*) into v_n from public.v_project_finance where project_id = v_project and received = 100000;
    select count(*) + v_n into v_n from public.v_crew_clashes where studio_id = v_studio;  -- readable, 0 rows
    if v_n = 1 then v_out := v_out || 'PASS 7  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 7 owner view read returned ' || v_n || E' rows\n'; end if;
  exception when others then v_fail := v_fail + 1; v_out := v_out || E'FAIL 7 owner money setup/views: ' || sqlerrm || E'\n';
  end;

  -- ---------- 8. crew -----------------------------------------------
  reset role;
  insert into public.studio_members (studio_id, user_id, role) values (v_studio, v_crew, 'crew');
  perform set_config('request.jwt.claims', json_build_object('sub', v_crew, 'role', 'authenticated')::text, true);
  set local role authenticated;

  begin
    select format('leads=%s lead_events=%s clients=%s quotes=%s payments=%s expenses=%s payouts=%s packages=%s split=%s finance_view=%s',
      (select count(*) from public.leads), (select count(*) from public.lead_events), (select count(*) from public.clients),
      (select count(*) from public.quotes), (select count(*) from public.payments),
      (select count(*) from public.expenses), (select count(*) from public.crew_payouts),
      (select count(*) from public.packages), (select count(*) from public.payment_split_items),
      (select count(*) from public.v_project_finance))
    into v_txt;
    if v_txt = 'leads=0 lead_events=0 clients=0 quotes=0 payments=0 expenses=0 payouts=0 packages=0 split=0 finance_view=0' then
      v_out := v_out || 'PASS 8a  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 8a crew sees money: ' || v_txt || E'\n'; end if;
  exception when others then v_fail := v_fail + 1; v_out := v_out || E'FAIL 8a crew money read: ' || sqlerrm || E'\n';
  end;

  begin
    select format('projects=%s roles=%s clashes_view_ok=%s',
      (select count(*) from public.projects), (select count(*) from public.crew_roles),
      (select count(*) >= 0 from public.v_crew_clashes))
    into v_txt;
    if v_txt = 'projects=1 roles=6 clashes_view_ok=t' then v_out := v_out || 'PASS 8b  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 8b crew operational read: ' || v_txt || E'\n'; end if;
  exception when others then v_fail := v_fail + 1; v_out := v_out || E'FAIL 8b crew operational read: ' || sqlerrm || E'\n';
  end;

  begin
    insert into public.payments (studio_id, project_id, name, amount) values (v_studio, v_project, 'Crew sneaky', 1);
    v_fail := v_fail + 1; v_out := v_out || E'FAIL 8c crew inserted a payment\n';
  exception when insufficient_privilege then v_out := v_out || 'PASS 8c  ';
  end;

  begin
    insert into public.crew_roles (studio_id, name) values (v_studio, 'Crew-made role');
    v_fail := v_fail + 1; v_out := v_out || E'FAIL 8d crew changed settings\n';
  exception when insufficient_privilege then v_out := v_out || 'PASS 8d  ';
  end;

  begin
    update public.studios set upi_id = 'crew@hack' where id = v_studio;
    get diagnostics v_n = row_count;
    if v_n = 0 then v_out := v_out || 'PASS 8e  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 8e crew updated the studio\n'; end if;
  exception when insufficient_privilege then v_out := v_out || 'PASS 8e  ';
  end;

  begin
    perform public.save_payment_split(v_studio, '[{"name":"All","percent":100,"anchor":"on_booking","offset_days":0}]');
    v_fail := v_fail + 1; v_out := v_out || E'FAIL 8f crew saved the payment split\n';
  exception when insufficient_privilege then v_out := v_out || 'PASS 8f  ';
  end;

  begin
    if public.set_lead_status(v_lead, 'contacted') then
      v_fail := v_fail + 1; v_out := v_out || E'FAIL 8g crew changed a lead status\n';
    else
      begin
        insert into public.lead_events (studio_id, lead_id, kind) values (v_studio, v_lead, 'created');
        v_fail := v_fail + 1; v_out := v_out || E'FAIL 8g crew wrote lead activity\n';
      exception when insufficient_privilege then v_out := v_out || 'PASS 8g  ';
      end;
    end if;
  exception when others then v_fail := v_fail + 1; v_out := v_out || E'FAIL 8g crew lead status: ' || sqlerrm || E'\n';
  end;

  -- ---------- 9. anon: public enquiry form ---------------------------
  reset role;
  perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
  set local role anon;

  begin
    if (public.get_public_studio(' RPC-TEST-STUDIO-ZZ ') ->> 'name') = 'RPC Test'
       and public.get_public_studio('no-such-studio-zz') is null then v_out := v_out || 'PASS 9a  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 9a get_public_studio wrong result\n'; end if;
  exception when others then v_fail := v_fail + 1; v_out := v_out || E'FAIL 9a get_public_studio: ' || sqlerrm || E'\n';
  end;

  begin
    v_txt := public.submit_enquiry('rpc-test-studio-zz', ' Asha ', '098200 12345', 'asha@example.com', null, 'Pune', 'Hi', 'key-a')
      || '/' || public.submit_enquiry('rpc-test-studio-zz', 'Asha again', '+91 98200-12345', null, null, null, null, 'key-a');
    if v_txt = 'ok/duplicate' then v_out := v_out || 'PASS 9b  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 9b submit + duplicate: ' || v_txt || E'\n'; end if;
  exception when others then v_fail := v_fail + 1; v_out := v_out || E'FAIL 9b submit_enquiry: ' || sqlerrm || E'\n';
  end;

  begin
    perform public.submit_enquiry('rpc-test-studio-zz', 'Bad', '12345', null, null, null, null, 'key-a');
    v_fail := v_fail + 1; v_out := v_out || E'FAIL 9c invalid phone accepted\n';
  exception when others then
    if sqlerrm = 'invalid phone' then v_out := v_out || 'PASS 9c  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 9c wrong error: ' || sqlerrm || E'\n'; end if;
  end;

  begin
    -- key-a already has 1 counted submission (duplicates aren't counted): 4 more ok, then limited
    select string_agg(r, ',' order by i) into v_txt
    from (select i, public.submit_enquiry('rpc-test-studio-zz', 'Guest ' || i, '+9198200000' || lpad(i::text, 2, '0'),
                                          null, null, null, null, 'key-a') r
          from generate_series(1, 5) i) x;
    if v_txt = 'ok,ok,ok,ok,rate_limited' then v_out := v_out || 'PASS 9d  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 9d per-key limit: ' || v_txt || E'\n'; end if;
  exception when others then v_fail := v_fail + 1; v_out := v_out || E'FAIL 9d per-key limit: ' || sqlerrm || E'\n';
  end;

  begin
    perform count(*) from public.leads;
    v_fail := v_fail + 1; v_out := v_out || E'FAIL 9e anon read leads\n';
  exception when insufficient_privilege then
    begin
      perform public.set_lead_status(v_lead, 'won');
      v_fail := v_fail + 1; v_out := v_out || E'FAIL 9e anon ran set_lead_status\n';
    exception when insufficient_privilege then v_out := v_out || 'PASS 9e  ';
    end;
  end;

  -- per-studio cap (30/hour), which direct callers with made-up keys can't get around
  reset role;
  insert into public.enquiry_rate_limits (studio_id) select v_studio from generate_series(1, 30);
  set local role anon;
  begin
    v_txt := public.submit_enquiry('rpc-test-studio-zz', 'Fresh', '+919811100000', null, null, null, null, 'key-b');
    if v_txt = 'rate_limited' then v_out := v_out || 'PASS 9f  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 9f per-studio cap: ' || v_txt || E'\n'; end if;
  exception when others then v_fail := v_fail + 1; v_out := v_out || E'FAIL 9f per-studio cap: ' || sqlerrm || E'\n';
  end;

  -- ---------- 10. what was stored, and the owner's status flow --------
  reset role;
  begin
    select format('%s leads, asha=%s/%s/%s, created_events=%s',
      (select count(*) from public.leads where studio_id = v_studio and source = 'enquiry_form'),
      (select phone from public.leads where studio_id = v_studio and name = 'Asha'),
      (select email from public.leads where studio_id = v_studio and name = 'Asha'),
      (select raw_message from public.leads where studio_id = v_studio and name = 'Asha'),
      (select count(*) from public.lead_events e join public.leads l on l.id = e.lead_id
        where l.studio_id = v_studio and l.source = 'enquiry_form' and e.kind = 'created' and e.note = 'enquiry_form'))
    into v_txt;
    if v_txt = '5 leads, asha=+919820012345/asha@example.com/Hi, created_events=5' then v_out := v_out || 'PASS 10a  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 10a stored enquiries: ' || v_txt || E'\n'; end if;
  exception when others then v_fail := v_fail + 1; v_out := v_out || E'FAIL 10a stored enquiries: ' || sqlerrm || E'\n';
  end;
  select id into v_asha from public.leads where studio_id = v_studio and name = 'Asha';

  perform set_config('request.jwt.claims', json_build_object('sub', v_owner, 'role', 'authenticated')::text, true);
  set local role authenticated;

  begin
    perform public.set_lead_status(v_lead, 'lost');
    v_fail := v_fail + 1; v_out := v_out || E'FAIL 10b lost without a reason accepted\n';
  exception when others then
    if sqlerrm like 'a reason is required%' then v_out := v_out || 'PASS 10b  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 10b wrong error: ' || sqlerrm || E'\n'; end if;
  end;

  begin
    if public.set_lead_status(v_lead, 'lost', ' Budget ') then
      select format('%s|%s', (select lost_reason from public.leads where id = v_lead),
        (select from_status || '>' || to_status || ':' || note from public.lead_events
          where lead_id = v_lead and kind = 'status_changed' order by created_at desc limit 1))
      into v_txt;
      if v_txt = 'Budget|new>lost:Budget' then v_out := v_out || 'PASS 10c  ';
      else v_fail := v_fail + 1; v_out := v_out || E'FAIL 10c lost: ' || v_txt || E'\n'; end if;
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 10c set lost returned false\n'; end if;
  exception when others then v_fail := v_fail + 1; v_out := v_out || E'FAIL 10c lost with reason: ' || sqlerrm || E'\n';
  end;

  begin
    -- WhatsApp intro: only new -> contacted, logged with a note; Undo goes back
    -- separate statements: one expression would read the log from a snapshot taken before the updates
    v_txt := public.set_lead_status(v_lead, 'contacted', null, 'WhatsApp intro sent', 'new')::text;
    v_txt := v_txt || '/' || public.set_lead_status(v_asha, 'contacted', null, 'WhatsApp intro sent', 'new')::text;
    v_txt := v_txt || '/' || public.set_lead_status(v_asha, 'new', null, 'Undo: WhatsApp intro', 'contacted')::text;
    v_txt := v_txt || '/' || (select status from public.leads where id = v_asha);
    v_txt := v_txt || '/' || (select string_agg(coalesce(from_status::text, '-') || '>' || to_status || ':' || coalesce(note, 'NULL'), ',' order by created_at)
                              from public.lead_events where lead_id = v_asha);
    if v_txt = 'false/true/true/new/->new:enquiry_form,new>contacted:WhatsApp intro sent,contacted>new:Undo: WhatsApp intro' then
      v_out := v_out || 'PASS 10d  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 10d intro flow: ' || v_txt || E'\n'; end if;
  exception when others then v_fail := v_fail + 1; v_out := v_out || E'FAIL 10d intro flow: ' || sqlerrm || E'\n';
  end;

  begin
    update public.leads set status = 'lost', lost_reason = null where id = v_asha;
    v_fail := v_fail + 1; v_out := v_out || E'FAIL 10e lost without reason via direct update\n';
  exception when check_violation then v_out := v_out || 'PASS 10e  ';
  end;

  begin
    insert into public.lead_events (studio_id, lead_id, kind) values (v_studio, v_asha, 'created');
    v_fail := v_fail + 1; v_out := v_out || E'FAIL 10f owner wrote lead activity directly\n';
  exception when insufficient_privilege then v_out := v_out || 'PASS 10f  ';
  end;

  begin
    begin
      update public.studios set whatsapp = '98200 12345' where id = v_studio;
      v_fail := v_fail + 1; v_out := v_out || E'FAIL 10g non-E.164 studio whatsapp saved\n';
    exception when check_violation then
      begin
        insert into public.leads (studio_id, name, phone) values (v_studio, 'Bad phone', '98200 12345');
        v_fail := v_fail + 1; v_out := v_out || E'FAIL 10g non-E.164 lead phone saved\n';
      exception when check_violation then
        insert into public.leads (studio_id, name, phone) values (v_studio, 'No phone', null);
        v_out := v_out || 'PASS 10g  ';
      end;
    end;
  exception when others then v_fail := v_fail + 1; v_out := v_out || E'FAIL 10g phone constraints: ' || sqlerrm || E'\n';
  end;

  begin
    perform public.set_lead_status(v_lead, 'contacted');
    if (select lost_reason is null and status = 'contacted' from public.leads where id = v_lead) then v_out := v_out || 'PASS 10h  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 10h reopening kept the lost reason\n'; end if;
  exception when others then v_fail := v_fail + 1; v_out := v_out || E'FAIL 10h reopen: ' || sqlerrm || E'\n';
  end;

  -- summary first: long error messages can get cut off by the client
  raise exception E'RESULTS (rolled back): %\n%',
    case when v_fail = 0 then 'ALL PASSED' else v_fail || ' FAILED' end, v_out;
end $$;
