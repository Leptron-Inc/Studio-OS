-- Onboarding/settings/enquiry/quote/project RPCs, table grants and RLS. Rollback-only.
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
  v_quote  uuid;
  v_q2     uuid;
  v_role   uuid;
  v_role_x uuid;
  v_svc    uuid;
  v_dlv    uuid;
  v_proj2  uuid;
  v_ev     jsonb;
  v_ln     jsonb;
  v_hdr    jsonb;
  v_tok    text;
  v_tok2   text;
  v_tok3   text;
  v_draft  uuid;
  v_q4     uuid;
  v_q5     uuid;
  v_js     jsonb;
  v_email  text;
  v_other  text;
  v_p3     uuid;
  v_p4     uuid;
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
  where n.nspname = 'public' and c.relkind in ('r','v') and not has_any_column_privilege('authenticated', c.oid, 'SELECT')  -- team_members is column-level since day 7
    and c.relname <> all (array['enquiry_rate_limits', 'portal_rate_limits', 'public_rate_limits']);  -- internal: only security-definer RPCs touch them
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

  -- 0i. tokens: 32 hex chars from 16 random bytes (128 bits). A v4 UUID would have
  -- '4' at position 13 and one of 8/9/a/b at position 17 every time.
  select format('%s/%s/%s/%s/%s/%s',
    count(*) filter (where t ~ '^[0-9a-f]{32}$'), count(distinct t),
    count(distinct substr(t, 13, 1)) > 1, bool_or(substr(t, 17, 1) !~ '[89ab]'),
    (select prosrc ~ 'gen_random_bytes\(16\)' and prosrc !~ 'uuid' from pg_proc where oid = 'public.new_token()'::regprocedure),
    (select string_agg(pg_get_expr(d.adbin, d.adrelid), ',' order by c.relname)
       from pg_attrdef d join pg_class c on c.oid = d.adrelid
       join pg_attribute a on a.attrelid = d.adrelid and a.attnum = d.adnum
      where c.relname in ('quotes', 'project_private') and a.attname in ('public_token', 'portal_token')))
  into v_txt
  from (select public.new_token() t from generate_series(1, 200)) x;
  if v_txt = '200/200/t/t/t/new_token(),new_token()' then v_out := v_out || 'PASS 0i  ';
  else v_fail := v_fail + 1; v_out := v_out || E'FAIL 0i token: ' || v_txt || E'\n'; end if;

  -- 0j. quote writes only through RPCs: no direct UPDATE on quotes, no writes on events/lines,
  -- INSERT only on the header columns, RPCs not callable by anon
  select string_agg(x, ', ') into v_txt from (
    select 'quotes.' || c || ' update' x from unnest(array['status','public_token','accepted_at','accepted_via',
      'accepted_by','total','subtotal','total_override','title']) c
     where has_column_privilege('authenticated', 'public.quotes', c, 'UPDATE')
    union all
    select 'quotes.' || c || ' insert' from unnest(array['status','public_token','total','accepted_via','sent_at']) c
     where has_column_privilege('authenticated', 'public.quotes', c, 'INSERT')
    union all
    select t || ' ' || p from unnest(array['quote_events','quote_lines']) t, unnest(array['INSERT','UPDATE','DELETE']) p
     where has_table_privilege('authenticated', 'public.' || t, p)
    union all
    select f || ' anon' from unnest(array['public.save_quote(uuid,jsonb,jsonb,jsonb)','public.send_quote(uuid)',
      'public.convert_quote_to_project(uuid)']) f
     where has_function_privilege('anon', f, 'EXECUTE')) y;
  if v_txt is null and has_column_privilege('authenticated', 'public.quotes', 'title', 'INSERT') then
    v_out := v_out || 'PASS 0j  ';
  else v_fail := v_fail + 1; v_out := v_out || E'FAIL 0j quote privileges: ' || coalesce(v_txt, 'cannot insert title') || E'\n'; end if;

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
    v_project := public.create_project(v_studio, '{"name":"RPC Wedding","total_amount":200000}', '{"name":"RPC Client"}');
    -- payments are written only through RPCs now (day 8): schedule, then a receipt
    perform public.save_payment_schedule(v_project, '[{"name":"Advance","amount":100000},{"name":"Balance","amount":100000}]'::jsonb);
    perform public.record_receipt((select id from public.payments where project_id = v_project and name = 'Advance'),
                                  100000, public.today_ist(), 'upi', null, 'rpc-test-advance-1');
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
    -- since Day 14 step 4 a crew login that is not assigned to anything reads no project (27a-g cover assigned crew)
    if v_txt = 'projects=0 roles=6 clashes_view_ok=t' then v_out := v_out || 'PASS 8b  ';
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
  perform set_config('request.jwt.claims', json_build_object('role', 'service_role')::text, true);
  set local role service_role;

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

  reset role;
  set local role anon;  -- the public form's functions are server-only now; anon itself still can't read tables or run studio functions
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
  set local role service_role;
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

  -- ---------- 11. quotes (owner) -------------------------------------
  -- v_lead is 'contacted' after 10h. Split is 33.33/33.33/33.34 from test 5.
  select id into v_role from public.crew_roles where studio_id = v_studio order by sort_order limit 1;
  select id into v_svc  from public.services where studio_id = v_studio order by sort_order limit 1;
  select id into v_dlv  from public.deliverable_types where studio_id = v_studio order by sort_order limit 1;
  select id into v_role_x from public.crew_roles where studio_id <> v_studio limit 1;  -- the owner's real studio

  v_hdr := '{"title":"RPC Wedding","valid_until":"2099-01-01","notes":"n","terms":"t","subtotal":101000,
             "discount":1000,"tax_percent":18,"tax_amount":18000,"total":118000,"total_override":null}';
  v_ev  := '[{"key":"k1","name":"Haldi","date":"2099-01-10","venue":"Home"},
             {"key":"k2","name":"Wedding","date":"2099-01-12","start_time":"18:00","city":"Jaipur"}]';
  v_ln  := format('[{"kind":"crew","event_key":"k1","ref_id":"%1$s","description":"Candid","qty":2,"day":"full","unit_price":25000,"amount":50000},
             {"kind":"crew","event_key":"k2","ref_id":"%1$s","description":"Candid","qty":3,"day":"half","unit_price":12000,"amount":36000},
             {"kind":"service","ref_id":"%2$s","description":"LED","qty":1,"unit_price":15000,"amount":15000},
             {"kind":"deliverable","ref_id":"%3$s","description":"Photos","spec":"500 photos","qty":1,"unit_price":0,"amount":0}]',
             v_role, v_svc, v_dlv)::jsonb;

  begin
    insert into public.quotes (studio_id, lead_id, title, valid_until, terms)
      values (v_studio, v_lead, 'RPC Wedding', '2099-01-01', 'x') returning id into v_quote;
    begin
      update public.quotes set status = 'sent' where id = v_quote;
      v_fail := v_fail + 1; v_out := v_out || E'FAIL 11a owner updated quotes.status directly\n';
    exception when insufficient_privilege then
      begin
        insert into public.quote_lines (studio_id, quote_id, kind, description) values (v_studio, v_quote, 'custom', 'x');
        v_fail := v_fail + 1; v_out := v_out || E'FAIL 11a owner wrote quote_lines directly\n';
      exception when insufficient_privilege then v_out := v_out || 'PASS 11a  ';
      end;
    end;
  exception when others then v_fail := v_fail + 1; v_out := v_out || E'FAIL 11a create quote: ' || sqlerrm || E'\n';
  end;

  begin
    perform public.save_quote(v_quote, v_hdr, v_ev, v_ln);
    select format('%s|%s|%s',
      (select subtotal || '/' || discount || '/' || tax_amount || '/' || total || '/' || status from public.quotes where id = v_quote),
      (select string_agg(e.name || ':' || l.qty::int || ':' || l.day, ',' order by l.sort_order)
         from public.quote_lines l join public.quote_events e on e.id = l.quote_event_id where l.quote_id = v_quote),
      (select string_agg(kind || coalesce(':' || spec, ''), ',' order by sort_order) from public.quote_lines
        where quote_id = v_quote and quote_event_id is null))
    into v_txt;
    if v_txt = '101000.00/1000.00/18000.00/118000.00/draft|Haldi:2:full,Wedding:3:half|service,deliverable:500 photos' then
      v_out := v_out || 'PASS 11b  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 11b save_quote: ' || v_txt || E'\n'; end if;
  exception when others then v_fail := v_fail + 1; v_out := v_out || E'FAIL 11b save_quote: ' || sqlerrm || E'\n';
  end;

  -- bad payloads: each must fail; the quote must be unchanged afterwards
  v_txt := '';
  begin  -- crew line without an event
    perform public.save_quote(v_quote, v_hdr, v_ev, format('[{"kind":"crew","ref_id":"%s","description":"C","qty":1,"day":"full","unit_price":1,"amount":1}]', v_role)::jsonb);
    v_txt := v_txt || 'crew-no-event ';
  exception when check_violation then null; end;
  begin  -- amount <> qty x price
    perform public.save_quote(v_quote, v_hdr, v_ev, format('[{"kind":"service","ref_id":"%s","description":"S","qty":2,"unit_price":100,"amount":150}]', v_svc)::jsonb);
    v_txt := v_txt || 'amount ';
  exception when check_violation then null; end;
  begin  -- paise
    perform public.save_quote(v_quote, v_hdr, v_ev, format('[{"kind":"service","ref_id":"%s","description":"S","qty":1,"unit_price":100.5,"amount":100.5}]', v_svc)::jsonb);
    v_txt := v_txt || 'paise ';
  exception when check_violation then null; end;
  begin  -- override set but total differs
    perform public.save_quote(v_quote, v_hdr || '{"total_override":100000}', v_ev, v_ln);
    v_txt := v_txt || 'override ';
  exception when check_violation then null; end;
  begin  -- discount above subtotal
    perform public.save_quote(v_quote, v_hdr || '{"discount":200000}', v_ev, v_ln);
    v_txt := v_txt || 'discount ';
  exception when check_violation then null; end;
  begin  -- unknown event key
    perform public.save_quote(v_quote, v_hdr, v_ev, format('[{"kind":"crew","event_key":"zz","ref_id":"%s","description":"C","qty":1,"day":"full","unit_price":1,"amount":1}]', v_role)::jsonb);
    v_txt := v_txt || 'event-key ';
  exception when others then if sqlerrm not like 'a line points at an unknown event' then v_txt := v_txt || 'event-key(' || sqlerrm || ') '; end if; end;
  begin  -- duplicate event keys
    perform public.save_quote(v_quote, v_hdr, '[{"key":"a","name":"A"},{"key":"a","name":"B"}]', '[]');
    v_txt := v_txt || 'dup-key ';
  exception when others then if sqlerrm not like 'every event needs a unique key' then v_txt := v_txt || 'dup-key(' || sqlerrm || ') '; end if; end;
  begin  -- another studio's crew role
    if v_role_x is not null then
      perform public.save_quote(v_quote, v_hdr, v_ev, format('[{"kind":"crew","event_key":"k1","ref_id":"%s","description":"C","qty":1,"day":"full","unit_price":1,"amount":1}]', v_role_x)::jsonb);
      v_txt := v_txt || 'other-studio-ref ';
    end if;
  exception when others then if sqlerrm not like 'a line points at an item from another studio' then v_txt := v_txt || 'ref(' || sqlerrm || ') '; end if; end;
  if v_txt = '' and (select count(*) from public.quote_lines where quote_id = v_quote) = 4 then v_out := v_out || 'PASS 11c  ';
  else v_fail := v_fail + 1; v_out := v_out || E'FAIL 11c accepted bad payloads: ' || v_txt || E'\n'; end if;

  -- composite FKs (as postgres, past the grants): rows can't point across studios/quotes
  reset role;
  v_txt := '';
  begin
    insert into public.quote_events (studio_id, quote_id, name)
      select id, v_quote, 'X' from public.studios where id <> v_studio limit 1;
    if found then v_txt := v_txt || 'event-other-studio '; end if;
  exception when foreign_key_violation then null; end;
  begin
    select id into v_q2 from public.quote_events where quote_id = v_quote limit 1;
    insert into public.quotes (studio_id, title) values (v_studio, 'Other') returning id into v_proj2;
    insert into public.quote_lines (studio_id, quote_id, quote_event_id, kind, description, day)
      values (v_studio, v_proj2, v_q2, 'crew', 'X', 'full');
    v_txt := v_txt || 'line-other-quote ';
  exception when foreign_key_violation then null; end;
  begin
    insert into public.quotes (studio_id, lead_id, title)
      select s.id, v_lead, 'X' from public.studios s where s.id <> v_studio limit 1;
    if found then v_txt := v_txt || 'lead-other-studio '; end if;
  exception when foreign_key_violation then null; end;
  if v_txt = '' then v_out := v_out || 'PASS 11d  ';
  else v_fail := v_fail + 1; v_out := v_out || E'FAIL 11d cross rows accepted: ' || v_txt || E'\n'; end if;
  v_q2 := null; v_proj2 := null;
  set local role authenticated;

  -- send_quote guards: no events, total 0, expired
  begin
    insert into public.quotes (studio_id, lead_id, title, valid_until) values (v_studio, v_lead, 'Second', '2099-01-01')
      returning id into v_q2;
    v_txt := '';
    begin perform public.send_quote(v_q2); v_txt := v_txt || 'no-events-sent ';
    exception when others then if sqlerrm not like 'add at least one event%' then v_txt := v_txt || sqlerrm || ' '; end if; end;
    perform public.save_quote(v_q2, '{"title":"Second","valid_until":"2099-01-01","subtotal":0,"discount":0,
      "tax_percent":0,"tax_amount":0,"total":0}', '[{"key":"a","name":"Wedding"}]', '[]');
    begin perform public.send_quote(v_q2); v_txt := v_txt || 'zero-sent ';
    exception when others then if sqlerrm not like 'the total must be more than 0%' then v_txt := v_txt || sqlerrm || ' '; end if; end;
    perform public.save_quote(v_q2, '{"title":"Second","valid_until":"2000-01-01","subtotal":0,"discount":0,
      "tax_percent":0,"tax_amount":0,"total":50000,"total_override":50000}', '[{"key":"a","name":"Wedding"}]', '[]');
    begin perform public.send_quote(v_q2); v_txt := v_txt || 'expired-sent ';
    exception when others then if sqlerrm not like 'this quote has expired%' then v_txt := v_txt || sqlerrm || ' '; end if; end;
    if v_txt = '' and (select status from public.quotes where id = v_q2) = 'draft' then v_out := v_out || 'PASS 11e  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 11e send guards: ' || v_txt || E'\n'; end if;
  exception when others then v_fail := v_fail + 1; v_out := v_out || E'FAIL 11e send guards: ' || sqlerrm || E'\n';
  end;

  -- send: token back, status sent, lead contacted -> quoted with a note
  begin
    v_txt := public.send_quote(v_quote);
    v_txt := (v_txt = (select public_token from public.quotes where id = v_quote))::text
      || '/' || (select status || ':' || (sent_at is not null) from public.quotes where id = v_quote)
      || '/' || (select status from public.leads where id = v_lead)
      || '/' || (select from_status || '>' || to_status || ':' || note from public.lead_events
                  where lead_id = v_lead order by created_at desc limit 1);
    if v_txt = 'true/sent:true/quoted/contacted>quoted:Quote sent' then v_out := v_out || 'PASS 11f  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 11f send: ' || v_txt || E'\n'; end if;
  exception when others then v_fail := v_fail + 1; v_out := v_out || E'FAIL 11f send: ' || sqlerrm || E'\n';
  end;

  -- edit after send is allowed and keeps the status
  begin
    perform public.save_quote(v_quote, v_hdr, v_ev, v_ln);
    if (select status from public.quotes where id = v_quote) = 'sent' then v_out := v_out || 'PASS 11g  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 11g status changed on edit\n'; end if;
  exception when others then v_fail := v_fail + 1; v_out := v_out || E'FAIL 11g edit after send: ' || sqlerrm || E'\n';
  end;

  -- manual accept: who + how recorded, lead won, project built, payments add up
  begin
    v_proj2 := public.convert_quote_to_project(v_quote);
    select format('%s:%s:%s|%s|%s|crew=%s deliv=%s|pay=%s sum=%s',
      (select status from public.quotes where id = v_quote),
      (select accepted_via from public.quotes where id = v_quote),
      (select accepted_by = v_owner from public.quotes where id = v_quote),
      (select status from public.leads where id = v_lead),
      (select from_status || '>' || to_status || ':' || note from public.lead_events
        where lead_id = v_lead order by created_at desc limit 1),
      (select count(*) from public.event_crew c join public.events e on e.id = c.event_id where e.project_id = v_proj2),
      (select count(*) from public.deliverables where project_id = v_proj2),
      (select string_agg(amount::bigint::text, '/' order by sort_order) from public.payments where project_id = v_proj2),
      (select sum(amount)::bigint from public.payments where project_id = v_proj2))
    into v_txt;
    -- 118000 x 33.33% = 39329.4 -> 39329 (twice); last absorbs: 39342
    if v_txt = 'accepted:manual:t|won|quoted>won:Quote accepted (marked manually)|crew=5 deliv=1|pay=39329/39329/39342 sum=118000' then
      v_out := v_out || 'PASS 11h  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 11h manual accept: ' || v_txt || E'\n'; end if;
  exception when others then v_fail := v_fail + 1; v_out := v_out || E'FAIL 11h manual accept: ' || sqlerrm || E'\n';
  end;

  -- accepted is locked; accepting again returns the same project and adds nothing
  begin
    v_txt := '';
    begin perform public.save_quote(v_quote, v_hdr, v_ev, v_ln); v_txt := v_txt || 'edited ';
    exception when others then if sqlerrm not like 'this quote is accepted%' then v_txt := v_txt || sqlerrm || ' '; end if; end;
    begin perform public.send_quote(v_quote); v_txt := v_txt || 'resent ';
    exception when others then if sqlerrm not like 'this quote is already accepted' then v_txt := v_txt || sqlerrm || ' '; end if; end;
    if public.convert_quote_to_project(v_quote) <> v_proj2 then v_txt := v_txt || 'new-project '; end if;
    if (select count(*) from public.payments where project_id = v_proj2) <> 3 then v_txt := v_txt || 'extra-payments '; end if;
    if v_txt = '' then v_out := v_out || 'PASS 11i  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 11i accepted lock: ' || v_txt || E'\n'; end if;
  exception when others then v_fail := v_fail + 1; v_out := v_out || E'FAIL 11i accepted lock: ' || sqlerrm || E'\n';
  end;

  -- sending another quote for a won lead doesn't move it back to quoted
  begin
    perform public.save_quote(v_q2, '{"title":"Second","valid_until":"2099-01-01","subtotal":0,"discount":0,
      "tax_percent":0,"tax_amount":0,"total":50000,"total_override":50000}', '[{"key":"a","name":"Wedding"}]', '[]');
    perform public.send_quote(v_q2);
    if (select status from public.leads where id = v_lead) = 'won' then v_out := v_out || 'PASS 11j  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 11j won lead moved back\n'; end if;
  exception when others then v_fail := v_fail + 1; v_out := v_out || E'FAIL 11j send for won lead: ' || sqlerrm || E'\n';
  end;

  -- ---------- 12. crew can't see or touch quotes ----------------------
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', v_crew, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin
    select format('quotes=%s events=%s lines=%s', (select count(*) from public.quotes),
      (select count(*) from public.quote_events), (select count(*) from public.quote_lines)) into v_txt;
    begin perform public.save_quote(v_q2, v_hdr, v_ev, v_ln); v_txt := v_txt || ' saved';
    exception when insufficient_privilege then null; end;
    begin perform public.send_quote(v_q2); v_txt := v_txt || ' sent';
    exception when insufficient_privilege then null; end;
    begin perform public.convert_quote_to_project(v_q2); v_txt := v_txt || ' converted';
    exception when insufficient_privilege then null; end;
    begin
      insert into public.quotes (studio_id, title) values (v_studio, 'Crew quote');
      v_txt := v_txt || ' inserted';
    exception when insufficient_privilege then null; end;
    if v_txt = 'quotes=0 events=0 lines=0' then v_out := v_out || 'PASS 12  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 12 crew and quotes: ' || v_txt || E'\n'; end if;
  exception when others then v_fail := v_fail + 1; v_out := v_out || E'FAIL 12 crew and quotes: ' || sqlerrm || E'\n';
  end;

  -- ---------- 13. anon can't call the studio quote RPCs ---------------
  reset role;
  perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
  set local role anon;
  begin
    perform public.send_quote(v_q2);
    v_fail := v_fail + 1; v_out := v_out || E'FAIL 13 anon ran send_quote\n';
  exception when insufficient_privilege then v_out := v_out || 'PASS 13  ';
  end;
  reset role;

  -- ---------- 14. public quote page (anon) ---------------------------
  -- Setup as owner: a sent quote for Asha (with a secret lead note), a draft,
  -- one quote valid until today (IST) and one that expired yesterday.
  update public.leads set notes = 'SECRET-LEAD-NOTE', budget = 777777 where id = v_asha;
  select email into v_email from auth.users where id = v_owner;
  select string_agg(name, '|') into v_other from public.studios where id <> v_studio;
  perform set_config('request.jwt.claims', json_build_object('sub', v_owner, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin
    insert into public.quotes (studio_id, lead_id, title, valid_until) values (v_studio, v_asha, 'Asha Wedding', '2099-01-01')
      returning id into v_quote;
    perform public.save_quote(v_quote, v_hdr, v_ev, v_ln);
    v_tok := public.send_quote(v_quote);
    insert into public.quotes (studio_id, lead_id, title) values (v_studio, v_asha, 'Draft') returning id into v_draft;
    insert into public.quotes (studio_id, lead_id, title, valid_until) values (v_studio, v_lead, 'Today', public.today_ist())
      returning id into v_q4;
    perform public.save_quote(v_q4, v_hdr || jsonb_build_object('valid_until', public.today_ist()), v_ev, v_ln);
    v_tok2 := public.send_quote(v_q4);
    insert into public.quotes (studio_id, lead_id, title, valid_until) values (v_studio, v_lead, 'Yesterday', '2099-01-01')
      returning id into v_q5;
    perform public.save_quote(v_q5, v_hdr, v_ev, v_ln);
    v_tok3 := public.send_quote(v_q5);
  exception when others then v_fail := v_fail + 1; v_out := v_out || E'FAIL 14 setup: ' || sqlerrm || E'\n';
  end;
  reset role;
  update public.quotes set valid_until = public.today_ist() - 1 where id = v_q5;
  perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
  set local role anon;

  begin
    if public.get_public_quote((select public_token from public.quotes where id = v_draft)) is null then null; end if;
    v_fail := v_fail + 1; v_out := v_out || E'FAIL 14a anon read quotes table\n';
  exception when insufficient_privilege then
    reset role;
    perform set_config('request.jwt.claims', json_build_object('role', 'service_role')::text, true);
    set local role service_role;
    if public.get_public_quote('zz') is null and public.get_public_quote(repeat('0', 32)) is null
       and public.get_public_quote(null) is null then v_out := v_out || 'PASS 14a  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 14a bad token returned data\n'; end if;
  end;

  -- draft token: read it as postgres, then call as anon
  reset role;
  select public_token into v_txt from public.quotes where id = v_draft;
  set local role service_role;
  begin
    if public.get_public_quote(v_txt) is null then v_out := v_out || 'PASS 14b  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 14b draft visible on the public link\n'; end if;
  exception when others then v_fail := v_fail + 1; v_out := v_out || E'FAIL 14b draft: ' || sqlerrm || E'\n';
  end;

  -- what the couple sees, and what they must not
  begin
    v_js := public.get_public_quote(v_tok);
    v_txt := v_js::text;
    select format('%s|%s|%s|%s|%s|%s|%s|leaks:%s%s%s%s%s%s%s',
      v_js #>> '{quote,status}', v_js #>> '{quote,total}', v_js #>> '{quote,package_price}',
      v_js #>> '{quote,breakdown,subtotal}', v_js #>> '{client,name}',
      (select string_agg(e ->> 'name' || ':' || (select string_agg(c ->> 'role' || 'x' || (c ->> 'qty'), ',')
              from jsonb_array_elements(e -> 'crew') c), ';') from jsonb_array_elements(v_js -> 'events') e),
      (select string_agg(d ->> 'name' || ':' || coalesce(d ->> 'spec', ''), ',') from jsonb_array_elements(v_js -> 'deliverables') d),
      case when v_txt like '%SECRET-LEAD-NOTE%' then ' lead-note' else '' end,
      case when v_txt like '%777777%' then ' budget' else '' end,
      -- (the test studio's WhatsApp is the same number as Asha's phone, so check keys, not the digits)
      case when v_txt like '%asha@example.com%' or (v_js -> 'client') ?| array['phone', 'email', 'notes', 'budget']
           then ' lead-contact' else '' end,
      case when v_email is not null and v_txt like '%' || v_email || '%' then ' owner-email' else '' end,
      case when v_txt ~ '"(unit_price|amount|ref_id|studio_id|lead_id|accepted_by|accepted_via|public_token)"' then ' internal-keys' else '' end,
      case when v_txt like '%25000%' or v_txt like '%12000%' then ' line-prices' else '' end,
      case when v_other is not null and exists (select 1 from unnest(string_to_array(v_other, '|')) o where v_txt like '%' || o || '%') then ' other-studio' else '' end)
    into v_txt;
    if v_txt = 'sent|118000.00|false|101000.00|Asha|Haldi:Candidx2;Wedding:Candidx3|Photos:500 photos|leaks:' then
      v_out := v_out || 'PASS 14c  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 14c public payload: ' || coalesce(v_txt, 'null') || E'\n'; end if;
  exception when others then v_fail := v_fail + 1; v_out := v_out || E'FAIL 14c public payload: ' || sqlerrm || E'\n';
  end;

  -- package price: no breakdown
  begin
    reset role;
    select public_token into v_txt from public.quotes where id = v_q2;  -- 11j: override 50000
    set local role service_role;
    v_js := public.get_public_quote(v_txt);
    if (v_js #>> '{quote,package_price}') = 'true' and (v_js -> 'quote' -> 'breakdown') = 'null'::jsonb
       and (v_js #>> '{quote,total}') = '50000.00' then v_out := v_out || 'PASS 14d  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 14d package price: ' || (v_js -> 'quote')::text || E'\n'; end if;
  exception when others then v_fail := v_fail + 1; v_out := v_out || E'FAIL 14d package price: ' || sqlerrm || E'\n';
  end;

  -- viewed: reading doesn't mark; mark_quote_viewed does, once; drafts never
  begin
    reset role;
    v_txt := (select (viewed_at is null)::text from public.quotes where id = v_quote);
    select public_token into v_tok3 from public.quotes where id = v_q5;
    set local role service_role;
    perform public.mark_quote_viewed(v_tok);
    perform public.mark_quote_viewed(v_tok);
    reset role;
    perform public.mark_quote_viewed((select public_token from public.quotes where id = v_draft));
    v_txt := v_txt || '/' || (select (viewed_at is not null)::text from public.quotes where id = v_quote)
                   || '/' || (select (viewed_at is null)::text from public.quotes where id = v_draft);
    set local role service_role;
    if v_txt = 'true/true/true' then v_out := v_out || 'PASS 14e  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 14e viewed: ' || v_txt || E'\n'; end if;
  exception when others then v_fail := v_fail + 1; v_out := v_out || E'FAIL 14e viewed: ' || sqlerrm || E'\n';
  end;

  -- wrong total -> 'quote changed', nothing changes
  begin
    perform public.accept_quote(v_tok, 'Asha Rao', 117999);
    v_fail := v_fail + 1; v_out := v_out || E'FAIL 14f accepted with a stale total\n';
  exception when others then
    if sqlerrm = 'quote changed' then v_out := v_out || 'PASS 14f  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 14f wrong error: ' || sqlerrm || E'\n'; end if;
  end;

  -- the old 2-argument accept is gone; name must be real
  begin
    if to_regprocedure('public.accept_quote(text,text)') is null then
      begin
        perform public.accept_quote(v_tok, ' x ', 118000);
        v_fail := v_fail + 1; v_out := v_out || E'FAIL 14g one-letter name accepted\n';
      exception when others then
        if sqlerrm like 'please type your full name%' then v_out := v_out || 'PASS 14g  ';
        else v_fail := v_fail + 1; v_out := v_out || E'FAIL 14g wrong error: ' || sqlerrm || E'\n'; end if;
      end;
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 14g accept_quote(text,text) still exists\n'; end if;
  end;

  -- request changes, then accept with the right total
  begin
    if public.request_quote_changes(v_tok, ' Can we add a drone? ') then
      v_js := public.get_public_quote(v_tok);
      v_txt := (v_js #>> '{quote,status}') || ':' || (v_js #>> '{quote,change_request}');
      v_js := public.accept_quote(v_tok, ' Asha Rao ', 118000);
      v_txt := v_txt || '|' || (v_js #>> '{first_payment,amount}') || '|' || ((v_js ->> 'portal_token') ~ '^[0-9a-f]{32}$')::text;
      v_js := public.get_public_quote(v_tok);
      v_txt := v_txt || '|' || (v_js #>> '{quote,status}') || ':' || (v_js #>> '{quote,accepted_name}')
        || '|' || (v_js #>> '{advance,amount}') || ':' || (v_js #>> '{advance,status}')
        || '|' || coalesce(v_js #>> '{quote,change_request}', 'none');
    else v_txt := 'request returned false'; end if;
    reset role;
    v_txt := v_txt || '|' || (select accepted_via from public.quotes where id = v_quote)
                   || '|' || (select status from public.leads where id = v_asha);
    set local role service_role;
    if v_txt = 'changes_requested:Can we add a drone?|39329.00|true|accepted:Asha Rao|39329.00:due|none|client|won' then
      v_out := v_out || 'PASS 14h  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 14h changes then accept: ' || v_txt || E'\n'; end if;
  exception when others then v_fail := v_fail + 1; v_out := v_out || E'FAIL 14h changes then accept: ' || sqlerrm || E'\n';
  end;

  -- accepting twice is refused
  begin
    perform public.accept_quote(v_tok, 'Asha Rao', 118000);
    v_fail := v_fail + 1; v_out := v_out || E'FAIL 14i accepted twice\n';
  exception when others then
    if sqlerrm = 'quote is not open for acceptance' then v_out := v_out || 'PASS 14i  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 14i wrong error: ' || sqlerrm || E'\n'; end if;
  end;

  -- expiry boundary (IST): valid all of valid_until day, expired the day after
  begin
    v_js := public.get_public_quote(v_tok2);
    v_txt := 'today-expired=' || (v_js #>> '{quote,expired}');
    v_js := public.get_public_quote(v_tok3);
    v_txt := v_txt || ' yesterday-expired=' || (v_js #>> '{quote,expired}')
      || ' today-is-ist=' || ((v_js ->> 'today')::date = (now() at time zone 'Asia/Kolkata')::date)::text;
    begin
      perform public.accept_quote(v_tok3, 'Late Couple', 118000);
      v_txt := v_txt || ' expired-accepted';
    exception when others then
      if sqlerrm <> 'quote has expired' then v_txt := v_txt || ' expired-err:' || sqlerrm; end if;
    end;
    if public.request_quote_changes(v_tok3, 'too late?') then v_txt := v_txt || ' expired-changes-accepted'; end if;
    v_js := public.accept_quote(v_tok2, 'On Time', 118000);
    v_txt := v_txt || ' today-accepted=' || (v_js ? 'portal_token')::text;
    if v_txt = 'today-expired=false yesterday-expired=true today-is-ist=true today-accepted=true' then
      v_out := v_out || 'PASS 14j  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 14j expiry boundary: ' || v_txt || E'\n'; end if;
  exception when others then v_fail := v_fail + 1; v_out := v_out || E'FAIL 14j expiry boundary: ' || sqlerrm || E'\n';
  end;

  -- privileges: since Day 14 step 3 the four public quote RPCs are server-only (service_role); anon and authenticated can call none of them, nor anything studio-side
  reset role;
  select string_agg(f, ', ') into v_txt from (
    select f from unnest(array['public.get_public_quote(text)', 'public.mark_quote_viewed(text)',
      'public.accept_quote(text,text,numeric)', 'public.request_quote_changes(text,text)']) f
     where not has_function_privilege('service_role', f, 'EXECUTE') or has_function_privilege('anon', f, 'EXECUTE') or has_function_privilege('authenticated', f, 'EXECUTE')
    union all
    select f || ' (anon!)' from unnest(array['public.save_quote(uuid,jsonb,jsonb,jsonb)', 'public.send_quote(uuid)',
      'public.convert_quote_to_project(uuid)', 'public._convert_quote(uuid)']) f
     where has_function_privilege('anon', f, 'EXECUTE')) x;
  if v_txt is null then v_out := v_out || 'PASS 14k  ';
  else v_fail := v_fail + 1; v_out := v_out || E'FAIL 14k function privileges: ' || v_txt || E'\n'; end if;


  -- ---------- 15. projects (Day 6) ------------------------------------
  -- 15a. owner creates a manual project: new client, two events, money in project_private
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', v_owner, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin
    v_p3 := public.create_project(v_studio,
      '{"name":"Manual Wedding","type":"wedding","total_amount":150000}',
      '{"name":"Riya","partner_name":"Kabir","phone":"+919811122233","email":"Riya@Example.com","city":"Pune"}',
      '[{"name":"Haldi","date":"2027-01-10","start_time":"10:00","venue":"Home"},{"name":"Wedding","date":"2027-01-11"}]');
    select format('%s|%s|%s|%s|%s',
      (select total_amount from public.project_private where project_id = v_p3),
      (select string_agg(name || '@' || sort_order, ',' order by sort_order) from public.events where project_id = v_p3),
      (select c.email || '/' || c.phone from public.clients c join public.projects p on p.client_id = c.id where p.id = v_p3),
      (select portal_token ~ '^[0-9a-f]{32}$' from public.project_private where project_id = v_p3),
      (select quote_id is null and lead_id is null and status = 'active' from public.projects where id = v_p3))
    into v_txt;
    if v_txt = '150000.00|Haldi@0,Wedding@1|riya@example.com/+919811122233|t|t' then v_out := v_out || 'PASS 15a  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 15a create_project: ' || v_txt || E'\n'; end if;
  exception when others then v_fail := v_fail + 1; v_out := v_out || E'FAIL 15a create_project: ' || sqlerrm || E'\n';
  end;

  -- 15b. bad input is refused and leaves nothing behind
  begin
    v_txt := '';
    select count(*) into v_n from public.projects;
    begin perform public.create_project(v_studio, '{"name":" "}', '{"name":"A"}'); v_txt := v_txt || 'empty-name ';
    exception when others then null; end;
    begin perform public.create_project(v_studio, '{"name":"X","total_amount":-1}', '{"name":"A"}'); v_txt := v_txt || 'negative ';
    exception when others then null; end;
    begin perform public.create_project(v_studio, '{"name":"X","total_amount":10.5}', '{"name":"A"}'); v_txt := v_txt || 'paise ';
    exception when others then null; end;
    begin perform public.create_project(v_studio, '{"name":"X"}', '{"name":"A","phone":"9820012345"}'); v_txt := v_txt || 'phone ';
    exception when others then null; end;
    begin perform public.create_project(v_studio, '{"name":"X"}', '{"name":"A"}', '[{"name":"E","date":"2027-13-40"}]'); v_txt := v_txt || 'bad-date ';
    exception when others then null; end;
    begin perform public.create_project(v_studio, '{"name":"X"}', '{"name":"A"}', '[{"name":""}]'); v_txt := v_txt || 'event-no-name ';
    exception when others then null; end;
    begin perform public.create_project(v_studio, '{"name":"X"}', '{"name":"A"}',
            (select jsonb_agg(jsonb_build_object('name', 'E' || g)) from generate_series(1, 31) g)); v_txt := v_txt || '31-events ';
    exception when others then null; end;
    begin  -- another studio's client
      perform public.create_project(v_studio, '{"name":"X"}',
        jsonb_build_object('id', (select id from public.clients where studio_id <> v_studio limit 1)));
      if exists (select 1 from public.clients where studio_id <> v_studio) then v_txt := v_txt || 'other-client '; end if;
    exception when others then null; end;
    begin  -- another studio entirely
      perform public.create_project((select id from public.studios where id <> v_studio and not public.has_studio_role(id, array['owner','manager']::public.member_role[]) limit 1),
        '{"name":"X"}', '{"name":"A"}');
      if exists (select 1 from public.studios where id <> v_studio and not public.has_studio_role(id, array['owner','manager']::public.member_role[])) then v_txt := v_txt || 'other-studio '; end if;
    exception when insufficient_privilege then null; end;
    if (select count(*) from public.projects) <> v_n then v_txt := v_txt || 'left-rows '; end if;
    if v_txt = '' then v_out := v_out || 'PASS 15b  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 15b create_project accepted: ' || v_txt || E'\n'; end if;
  exception when others then v_fail := v_fail + 1; v_out := v_out || E'FAIL 15b: ' || sqlerrm || E'\n';
  end;

  -- 15c. owner's direct writes: only the allowed columns; no cross-studio links
  begin
    v_txt := '';
    begin insert into public.projects (studio_id, name) values (v_studio, 'Direct'); v_txt := v_txt || 'insert ';
    exception when insufficient_privilege then null; end;
    begin update public.projects set quote_id = null where id = v_p3; v_txt := v_txt || 'quote_id ';
    exception when insufficient_privilege then null; end;
    begin delete from public.projects where id = v_p3; v_txt := v_txt || 'delete ';
    exception when insufficient_privilege then null; end;
    begin update public.events set project_id = v_project where project_id = v_p3; v_txt := v_txt || 'move-event ';
    exception when insufficient_privilege then null; end;
    begin insert into public.project_private (project_id, studio_id) values (v_project, v_studio); v_txt := v_txt || 'private-insert ';
    exception when insufficient_privilege then null; end;
    begin update public.project_private set portal_token = 'x' where project_id = v_p3; v_txt := v_txt || 'token ';
    exception when insufficient_privilege then null; end;
    begin  -- event pointing at a project in another studio (the owner's real studio)
      insert into public.events (studio_id, project_id, name)
        select v_studio, id, 'Sneaky' from public.projects where studio_id <> v_studio limit 1;
      if found then v_txt := v_txt || 'cross-studio-event '; end if;
    exception when foreign_key_violation then null; end;
    update public.projects set name = 'Manual Wedding (renamed)', status = 'completed' where id = v_p3;
    update public.project_private set total_amount = 160000, notes = 'Owner note' where project_id = v_p3;
    update public.events set name = 'Mehendi', venue = 'Lawn' where project_id = v_p3 and sort_order = 0;
    insert into public.events (studio_id, project_id, name, sort_order) values (v_studio, v_p3, 'Reception', 2);
    delete from public.events where project_id = v_p3 and name = 'Reception';
    select v_txt || format('%s|%s|%s|%s', (select name || ':' || status from public.projects where id = v_p3),
      (select total_amount || ':' || notes from public.project_private where project_id = v_p3),
      (select string_agg(name, ',' order by sort_order) from public.events where project_id = v_p3),
      (select count(*) from public.events where project_id = v_p3))
    into v_txt;
    if v_txt = 'Manual Wedding (renamed):completed|160000.00:Owner note|Mehendi,Wedding|2' then v_out := v_out || 'PASS 15c  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 15c owner writes: ' || v_txt || E'\n'; end if;
  exception when others then v_fail := v_fail + 1; v_out := v_out || E'FAIL 15c owner writes: ' || sqlerrm || E'\n';
  end;

  -- 15d. crew: read projects and events, no money, no writes
  reset role;
  select string_agg(portal_token, ',') into v_other from public.project_private;  -- every real token, for 15e
  perform set_config('request.jwt.claims', json_build_object('sub', v_crew, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin
    select format('projects=%s events=%s private=%s finance=%s',
      (select count(*) from public.projects where id = v_p3), (select count(*) from public.events where project_id = v_p3),
      (select count(*) from public.project_private), (select count(*) from public.v_project_finance))
    into v_txt;
    begin insert into public.events (studio_id, project_id, name) values (v_studio, v_p3, 'Crew event'); v_txt := v_txt || ' ins-event';
    exception when insufficient_privilege then null; end;
    update public.events set name = 'Crew edit' where project_id = v_p3;
    get diagnostics v_n = row_count; if v_n > 0 then v_txt := v_txt || ' upd-event'; end if;
    delete from public.events where project_id = v_p3;
    get diagnostics v_n = row_count; if v_n > 0 then v_txt := v_txt || ' del-event'; end if;
    update public.projects set status = 'archived' where id = v_p3;
    get diagnostics v_n = row_count; if v_n > 0 then v_txt := v_txt || ' upd-project'; end if;
    begin insert into public.event_crew (studio_id, event_id, slot_label)
            select v_studio, id, 'Crew slot' from public.events where project_id = v_p3 limit 1; v_txt := v_txt || ' ins-slot';
    exception when insufficient_privilege then null; end;
    begin perform public.create_project(v_studio, '{"name":"Crew"}', '{"name":"A"}'); v_txt := v_txt || ' create';
    exception when insufficient_privilege then null; end;
    begin perform public.delete_project(v_p3, 'Manual Wedding (renamed)'); v_txt := v_txt || ' delete';
    exception when others then null; end;
    begin perform public.convert_quote_to_project(v_quote); v_txt := v_txt || ' convert';
    exception when insufficient_privilege then null; end;
    if v_txt = 'projects=0 events=0 private=0 finance=0' then v_out := v_out || 'PASS 15d  ';  -- unassigned crew read no project or event (Day 14 step 4)
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 15d crew projects: ' || v_txt || E'\n'; end if;
  exception when others then v_fail := v_fail + 1; v_out := v_out || E'FAIL 15d crew projects: ' || sqlerrm || E'\n';
  end;

  -- 15e. crew can't reach any portal_token: no readable column holds one, no view row
  -- contains one, and every RPC that returns one needs a token crew can't read.
  begin
    select string_agg(table_name || '.' || column_name, ',' order by table_name, column_name) into v_txt
      from information_schema.columns
     where table_schema = 'public' and column_name ilike '%portal%'
       and has_column_privilege('authenticated', format('public.%I', table_name), column_name, 'SELECT');
    v_txt := coalesce(v_txt, '-');  -- expected: project_private.portal_token only (RLS: 0 rows for crew)
    declare v record; v_rows text; begin
      for v in select table_name from information_schema.views where table_schema = 'public' loop
        execute format('select string_agg(to_jsonb(x)::text, '''') from public.%I x', v.table_name) into v_rows;
        if v_rows is not null and exists (select 1 from unnest(string_to_array(v_other, ',')) t where position(t in v_rows) > 0) then
          v_txt := v_txt || ' view:' || v.table_name;
        end if;
      end loop;
    end;
    v_txt := v_txt || ' | rpcs=' || (select string_agg(p.proname, ',' order by p.proname) from pg_proc p
       where p.pronamespace = 'public'::regnamespace and p.prosrc ilike '%portal_token%'
         and has_function_privilege('authenticated', p.oid, 'EXECUTE'));
    v_txt := v_txt || format(' | quotes=%s private=%s', (select count(*) from public.quotes), (select count(*) from public.project_private));
    if v_txt = 'project_private.portal_enabled,project_private.portal_token,project_private.portal_token_rotated_at | rpcs=rotate_portal_token | quotes=0 private=0' then
      v_out := v_out || 'PASS 15e  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 15e crew portal_token: ' || v_txt || E'\n'; end if;
  exception when others then v_fail := v_fail + 1; v_out := v_out || E'FAIL 15e crew portal_token: ' || sqlerrm || E'\n';
  end;

  -- 15f. the moved functions still work (anon with the couple's tokens; the accepted 14 quote is titled RPC Wedding)
  reset role;
  select id into v_p4 from public.projects where quote_id = v_quote;
  select portal_token into v_tok2 from public.project_private where project_id = v_p4;
  perform set_config('request.jwt.claims', json_build_object('role', 'service_role')::text, true);
  set local role service_role;
  begin
    v_js := public.get_public_quote(v_tok);
    v_txt := format('quote_token_ok=%s', (v_js ->> 'portal_token') = v_tok2);
    reset role;
    set local role service_role;  -- the portal RPCs are server-only since Day 11
    v_js := public.get_portal(v_tok2, 'k15f');
    v_txt := v_txt || format(' portal_total=%s portal_name=%s', v_js #>> '{project,total_amount}', v_js #>> '{project,name}');
    v_txt := v_txt || ' request=' || public.submit_portal_request(v_tok2, 'photos', 'Please share the album', 'k15f');
    v_txt := v_txt || ' bad=' || coalesce(public.get_portal(repeat('0', 32), 'k15f')::text, 'null');
    reset role;
    v_txt := v_txt || format(' total=%s', (select total_amount from public.project_private where project_id = v_p4));
    if v_txt = format('quote_token_ok=t portal_total=%1$s portal_name=RPC Wedding request=sent bad=null total=%1$s',
                      (select total_amount from public.project_private where project_id = v_p4)) then
      v_out := v_out || 'PASS 15f  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 15f moved functions: ' || v_txt || E'\n'; end if;
  exception when others then v_fail := v_fail + 1; v_out := v_out || E'FAIL 15f moved functions: ' || sqlerrm || E'\n';
  end;
  reset role;

  -- 15f2. the quote page hands out the portal link only while the portal is on
  v_txt := '';
  if v_p4 is not null and exists (select 1 from public.project_private where project_id = v_p4) then
    select portal_token into v_tok3 from public.project_private where project_id = v_p4;
    perform set_config('request.jwt.claims', json_build_object('role', 'service_role')::text, true);
    set local role service_role;
    if (public.get_public_quote(v_tok) ->> 'portal_token') is distinct from v_tok3 then v_txt := v_txt || 'link-missing '; end if;
    reset role;
    update public.project_private set portal_enabled = false where project_id = v_p4;
    set local role service_role;
    if (public.get_public_quote(v_tok) ->> 'portal_token') is not null then v_txt := v_txt || 'link-shown-when-disabled '; end if;
    reset role;
    update public.project_private set portal_enabled = true where project_id = v_p4;
  else
    v_txt := v_txt || 'fixture-missing ';
  end if;
  if v_txt = '' then v_out := v_out || 'PASS 15f2  ';
  else v_fail := v_fail + 1; v_out := v_out || E'FAIL 15f2 quote link: ' || v_txt || E'\n'; end if;
  reset role;

  -- 15g. delete_project: typed name, money block, quote-made booking undone
  perform set_config('request.jwt.claims', json_build_object('sub', v_owner, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin
    v_txt := '';
    begin perform public.delete_project(v_p4, 'rpc wedding'); v_txt := v_txt || 'wrong-name ';
    exception when others then null; end;
    perform public.record_receipt((select id from public.payments where project_id = v_p4 order by sort_order limit 1),
                                  1, public.today_ist(), 'cash', null, 'rpc-test-delete-1');
    begin perform public.delete_project(v_p4, 'RPC Wedding'); v_txt := v_txt || 'money ';
    exception when others then if sqlerrm !~ 'archive it instead' then v_txt := v_txt || 'msg:' || sqlerrm || ' '; end if; end;
    -- a voided receipt no longer blocks the delete (and goes away with the project)
    perform public.void_receipt((select r.id from public.payment_receipts r join public.payments p on p.id = r.payment_id
                                  where p.project_id = v_p4 and r.voided_at is null limit 1), 'rpc test');
    perform public.delete_project(v_p4, '  RPC Wedding ');  -- surrounding spaces are fine
    select v_txt || format('%s|%s|%s|%s|%s',
      (select count(*) from public.projects where id = v_p4) + (select count(*) from public.project_private where project_id = v_p4)
        + (select count(*) from public.events where project_id = v_p4) + (select count(*) from public.payments where project_id = v_p4),
      (select status || ':' || coalesce(accepted_via, '-') || ':' || coalesce(accepted_name, '-') || ':' || (viewed_at is null)::text
         from public.quotes where id = v_quote),
      (select status from public.leads where id = v_asha),
      (select string_agg(from_status || '>' || to_status || ':' || note, ';') from public.lead_events
        where lead_id = v_asha and note like 'Project deleted%'),
      (select count(*) from public.clients where id = (select client_id from public.quotes where id = v_quote)))
    into v_txt;
    if v_txt = '0|draft:-:-:true|quoted|won>quoted:Project deleted: booking undone|1' then v_out := v_out || 'PASS 15g  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 15g delete_project: ' || v_txt || E'\n'; end if;
  exception when others then v_fail := v_fail + 1; v_out := v_out || E'FAIL 15g delete_project: ' || sqlerrm || E'\n';
  end;
  reset role;

  -- 15h. privileges: project_private and projects writes only as designed; anon nothing
  select string_agg(x, ', ') into v_txt from (
    select 'auth ' || p || ' project_private' x from unnest(array['INSERT','DELETE','TRUNCATE']) p
     where has_table_privilege('authenticated', 'public.project_private', p)
    union all select 'anon ' || p || ' project_private' from unnest(array['SELECT','INSERT','UPDATE','DELETE']) p
     where has_table_privilege('anon', 'public.project_private', p)
    union all select 'auth update project_private.' || c from unnest(array['project_id','studio_id','portal_token']) c
     where has_column_privilege('authenticated', 'public.project_private', c, 'UPDATE')
    union all select 'auth ' || p || ' projects' from unnest(array['INSERT','DELETE']) p
     where has_table_privilege('authenticated', 'public.projects', p)
    union all select 'auth update projects.' || c from unnest(array['studio_id','client_id','quote_id','lead_id','created_at']) c
     where has_column_privilege('authenticated', 'public.projects', c, 'UPDATE')
    union all select 'auth update events.' || c from unnest(array['studio_id','project_id']) c
     where has_column_privilege('authenticated', 'public.events', c, 'UPDATE')
    union all select 'anon exec ' || f from unnest(array['public.create_project(uuid,jsonb,jsonb,jsonb)','public.delete_project(uuid,text)']) f
     where has_function_privilege('anon', f, 'EXECUTE')
    union all select 'no rls ' || relname from pg_class where oid = 'public.project_private'::regclass and not relrowsecurity
  ) y;
  if v_txt is null then v_out := v_out || 'PASS 15h  ';
  else v_fail := v_fail + 1; v_out := v_out || E'FAIL 15h privileges: ' || v_txt || E'\n'; end if;

  -- ---------- 16. day 7: team roster + crew assignment + clash rule -------
  declare
    t_role uuid; t_role_x uuid; t_studio_x uuid; t_foreign uuid;
    t_p1 uuid; t_p2 uuid; t_p3 uuid; t_d date := date '2027-03-01';
    e1 uuid; e2 uuid; e3 uuid; e4 uuid; e5 uuid; e6 uuid; e7 uuid; e9 uuid; e11 uuid; e12 uuid; e13 uuid;
    mz uuid; ma uuid; mb uuid; mc uuid; md uuid; me uuid; mf uuid; mg uuid; mh uuid; mi uuid; mj uuid;
    r1 uuid; r2 uuid; r3 uuid;
    s uuid; s2 uuid; t_txt text; t_n int; t_ev uuid;
  begin
    reset role;
    perform set_config('request.jwt.claims', json_build_object('sub', v_owner, 'role', 'authenticated')::text, true);
    set local role authenticated;
    select id into t_role from public.crew_roles where studio_id = v_studio order by sort_order limit 1;
    update public.crew_role_rates set full_day_rate = 3000, half_day_rate = 1500 where crew_role_id = t_role;

    -- members (owner writes directly)
    insert into public.team_members (studio_id, name, phone, member_type, day_rate)
      values (v_studio, 'T Zed', '+919820000099', 'in_house', 4000) returning id into mz;
    insert into public.team_members (studio_id, name, phone, member_type, default_crew_role_id, day_rate, priority)
      select v_studio, 'T ' || n, '+9198200000' || lpad(i::text, 2, '0'), 'in_house', t_role, 5000 + i, 0
      from (values ('A',1),('B',2),('C',3),('D',4),('E',5),('F',6),('G',7),('H',8),('I',9),('J',10)) v(n, i);
    select id into ma from public.team_members where studio_id = v_studio and name = 'T A';
    select id into mb from public.team_members where studio_id = v_studio and name = 'T B';
    select id into mc from public.team_members where studio_id = v_studio and name = 'T C';
    select id into md from public.team_members where studio_id = v_studio and name = 'T D';
    select id into me from public.team_members where studio_id = v_studio and name = 'T E';
    select id into mf from public.team_members where studio_id = v_studio and name = 'T F';
    select id into mg from public.team_members where studio_id = v_studio and name = 'T G';
    select id into mh from public.team_members where studio_id = v_studio and name = 'T H';
    select id into mi from public.team_members where studio_id = v_studio and name = 'T I';
    select id into mj from public.team_members where studio_id = v_studio and name = 'T J';
    insert into public.team_members (studio_id, name, member_type, default_crew_role_id, priority)
      values (v_studio, 'T R1', 'freelancer', t_role, 5) returning id into r1;
    insert into public.team_members (studio_id, name, member_type, default_crew_role_id, priority)
      values (v_studio, 'T R2', 'freelancer', t_role, 6) returning id into r2;
    insert into public.team_members (studio_id, name, member_type, default_crew_role_id, priority)
      values (v_studio, 'T R3', 'freelancer', t_role, 7) returning id into r3;

    -- projects and events
    t_p1 := public.create_project(v_studio, '{"name":"T Clash P1"}', '{"name":"T Client"}', jsonb_build_array(
      jsonb_build_object('name','E1','date',t_d,'start_time','10:00','end_time','14:00'),
      jsonb_build_object('name','E2','date',t_d,'start_time','13:00','end_time','18:00'),
      jsonb_build_object('name','E3','date',t_d,'start_time','14:00','end_time','18:00'),
      jsonb_build_object('name','E4','date',t_d + 1,'start_time','10:00','end_time','14:00'),
      jsonb_build_object('name','E6','date',t_d),
      jsonb_build_object('name','E7','date',t_d),
      jsonb_build_object('name','E9','date',t_d,'start_time','22:00','end_time','02:00'),
      jsonb_build_object('name','E11','date',t_d,'start_time','23:00','end_time','23:30'),
      jsonb_build_object('name','E13','date',t_d + 5)));
    t_p2 := public.create_project(v_studio, '{"name":"T Clash P2"}', '{"name":"T Client"}',
      jsonb_build_array(jsonb_build_object('name','E5','date',t_d)));
    t_p3 := public.create_project(v_studio, '{"name":"T Clash P3"}', '{"name":"T Client"}',
      jsonb_build_array(jsonb_build_object('name','E12','date',t_d,'start_time','10:00','end_time','14:00')));
    select id into e1  from public.events where project_id = t_p1 and name = 'E1';
    select id into e2  from public.events where project_id = t_p1 and name = 'E2';
    select id into e3  from public.events where project_id = t_p1 and name = 'E3';
    select id into e4  from public.events where project_id = t_p1 and name = 'E4';
    select id into e6  from public.events where project_id = t_p1 and name = 'E6';
    select id into e7  from public.events where project_id = t_p1 and name = 'E7';
    select id into e9  from public.events where project_id = t_p1 and name = 'E9';
    select id into e11 from public.events where project_id = t_p1 and name = 'E11';
    select id into e13 from public.events where project_id = t_p1 and name = 'E13';
    select id into e5  from public.events where project_id = t_p2 and name = 'E5';
    select id into e12 from public.events where project_id = t_p3 and name = 'E12';

    -- slots + assignments: (member, event) pairs; two slots at E1 for E
    declare pair record;
    begin
      for pair in
        select * from (values (ma,e1),(ma,e2),(mb,e1),(mb,e3),(mc,e1),(mc,e5),(md,e1),(md,e4),
                              (me,e1),(me,e1),(mf,e6),(mf,e7),(mg,e1),(mg,e12),(mh,e1),
                              (mi,e9),(mi,e11),(mj,e4)) v(m, e)
      loop
        s := public.add_crew_slot(pair.e, t_role, 'full');
        update public.event_crew set team_member_id = pair.m where id = s;
      end loop;
    end;
    update public.projects set status = 'cancelled' where id = t_p3;

    -- 16a. owner: roster read in full, slot rates readable
    begin
      select format('%s/%s/%s/%s', count(*), count(phone), count(day_rate),
                    (select count(*) from public.event_crew_private p where p.studio_id = v_studio))
        into t_txt from public.list_roster() where studio_id = v_studio;
      if t_txt = '14/11/11/18' then  -- 14 members; phone + rate on the 11 in-house ones v_out := v_out || 'PASS 16a  ';
      else v_fail := v_fail + 1; v_out := v_out || E'FAIL 16a owner roster: ' || t_txt || E'\n'; end if;
    exception when others then v_fail := v_fail + 1; v_out := v_out || E'FAIL 16a owner roster: ' || sqlerrm || E'\n';
    end;

    -- 16b. clash rule on the data: per person, rows in v_crew_clashes (same project needs overlapping times)
    begin
      select string_agg(n || c, ',' order by n) into t_txt from (
        select tm.name as n, (select count(*) from public.v_crew_clashes v where v.team_member_id = tm.id) as c
        from public.team_members tm where tm.studio_id = v_studio and tm.name ~ '^T [A-J]$') x;
      -- A overlap same project =2, C other project =2, I overnight overlap =2; B touching, D other date,
      -- E two slots same event, F same project no times, G cancelled project, H alone, J alone = 0
      if t_txt = 'T A2,T B0,T C2,T D0,T E0,T F0,T G0,T H0,T I2,T J0' then v_out := v_out || 'PASS 16b  ';
      else v_fail := v_fail + 1; v_out := v_out || E'FAIL 16b clash rule: ' || t_txt || E'\n'; end if;
    exception when others then v_fail := v_fail + 1; v_out := v_out || E'FAIL 16b clash rule: ' || sqlerrm || E'\n';
    end;

    -- 16c. crew_conflicts (pre-assign check) agrees with v_crew_clashes on every event
    begin
      t_txt := '';
      for t_ev in select id from public.events where studio_id = v_studio and project_id in (t_p1, t_p2, t_p3) loop
        select count(*) into t_n from (
          (select team_member_id from public.v_crew_clashes where event_id = t_ev
           except select member_id from public.crew_conflicts(t_ev)
                  where member_id in (select team_member_id from public.event_crew where event_id = t_ev))
          union all
          (select member_id from public.crew_conflicts(t_ev)
                  where member_id in (select team_member_id from public.event_crew where event_id = t_ev)
           except select team_member_id from public.v_crew_clashes where event_id = t_ev)) d;
        if t_n > 0 then t_txt := t_txt || t_ev || ' '; end if;
      end loop;
      if t_txt = '' then v_out := v_out || 'PASS 16c  ';
      else v_fail := v_fail + 1; v_out := v_out || E'FAIL 16c view vs rpc differ on events: ' || t_txt || E'\n'; end if;
    exception when others then v_fail := v_fail + 1; v_out := v_out || E'FAIL 16c view vs rpc: ' || sqlerrm || E'\n';
    end;

    -- 16d. pre-assign: busy people show up for an event they are not assigned to yet
    begin
      select format('%s/%s/%s/%s/%s/%s',
        exists (select 1 from public.crew_conflicts(e5) where member_id = mh),   -- H at E1 (other project), E5 no times
        exists (select 1 from public.crew_conflicts(e3) where member_id = mh),   -- H E1 10-14 vs E3 14-18: touch only
        exists (select 1 from public.crew_conflicts(e3) where member_id = ma),   -- A E2 13-18 overlaps E3
        exists (select 1 from public.crew_conflicts(e5) where member_id = mj),   -- J only on another date
        exists (select 1 from public.crew_conflicts(e1) where member_id = mg),   -- G's other event is cancelled
        (select count(*) from public.crew_conflicts(e12)))                       -- own project cancelled
      into t_txt;
      if t_txt = 't/f/t/f/f/0' then v_out := v_out || 'PASS 16d  ';
      else v_fail := v_fail + 1; v_out := v_out || E'FAIL 16d pre-assign: ' || t_txt || E'\n'; end if;
    exception when others then v_fail := v_fail + 1; v_out := v_out || E'FAIL 16d pre-assign: ' || sqlerrm || E'\n';
    end;

    -- 16e. assignment guards: other studio's member and inactive member are refused; deactivating keeps slots
    reset role;
    select id into t_studio_x from public.studios where id <> v_studio limit 1;
    if t_studio_x is not null then
      insert into public.team_members (studio_id, name) values (t_studio_x, 'T Foreign') returning id into t_foreign;
    end if;
    perform set_config('request.jwt.claims', json_build_object('sub', v_owner, 'role', 'authenticated')::text, true);
    set local role authenticated;
    select id into s from public.event_crew where event_id = e13 limit 1;
    s := public.add_crew_slot(e13, t_role, 'full');
    begin
      if t_foreign is null then v_out := v_out || 'PASS 16e1(skipped, one studio)  ';
      else
        begin update public.event_crew set team_member_id = t_foreign where id = s;
          v_fail := v_fail + 1; v_out := v_out || E'FAIL 16e1 assigned another studio''s member\n';
        exception when others then v_out := v_out || 'PASS 16e1  ';  -- trigger or composite FK, either refuses
        end;
      end if;
    end;
    begin
      update public.team_members set active = false where id = mj;
      begin update public.event_crew set team_member_id = mj where id = s;
        v_fail := v_fail + 1; v_out := v_out || E'FAIL 16e2 assigned an inactive member\n';
      exception when others then
        if sqlerrm = 'this team member is inactive' then v_out := v_out || 'PASS 16e2  ';
        else v_fail := v_fail + 1; v_out := v_out || E'FAIL 16e2 wrong error: ' || sqlerrm || E'\n'; end if;
      end;
      update public.team_members set active = false where id = ma;   -- A has slots
      select count(*) into t_n from public.event_crew where team_member_id = ma;
      if t_n = 2 then v_out := v_out || 'PASS 16e3  ';
      else v_fail := v_fail + 1; v_out := v_out || E'FAIL 16e3 deactivating changed assignments: ' || t_n || E'\n'; end if;
      update public.team_members set active = true where id in (ma, mj);
    exception when others then v_fail := v_fail + 1; v_out := v_out || E'FAIL 16e deactivate: ' || sqlerrm || E'\n';
    end;

    -- 16f. add_crew_slot: labels, role-rate default, half day, validation, private rate, cascade
    begin
      s2 := public.add_crew_slot(e13, t_role, 'half');
      t_ev := public.add_crew_slot(e13, t_role, 'full', 2500, null);
      select format('%s|%s|%s|%s|%s',
        (select slot_label from public.event_crew where id = s),
        (select rate from public.event_crew_private where event_crew_id = s),
        (select rate from public.event_crew_private where event_crew_id = s2),
        (select slot_label from public.event_crew where id = t_ev),
        (select rate from public.event_crew_private where event_crew_id = t_ev))
      into t_txt;
      if t_txt ~ '^.+\|3000\.00\|1500\.00\|.+ #3\|2500\.00$' then v_out := v_out || 'PASS 16f1  ';
      else v_fail := v_fail + 1; v_out := v_out || E'FAIL 16f1 add_crew_slot: ' || t_txt || E'\n'; end if;
    exception when others then v_fail := v_fail + 1; v_out := v_out || E'FAIL 16f1 add_crew_slot: ' || sqlerrm || E'\n';
    end;
    t_txt := '';
    begin perform public.add_crew_slot(e13, t_role, 'quarter'); t_txt := t_txt || ' daytype';
    exception when others then null; end;
    begin perform public.add_crew_slot(e13, t_role, 'full', 99.5); t_txt := t_txt || ' fraction';
    exception when others then null; end;
    begin perform public.add_crew_slot(e13, t_role, 'full', -1); t_txt := t_txt || ' negative';
    exception when others then null; end;
    begin perform public.add_crew_slot(e13, gen_random_uuid(), 'full'); t_txt := t_txt || ' badrole';
    exception when others then null; end;
    begin insert into public.team_members (studio_id, name, day_rate) values (v_studio, 'T Frac', 1500.50); t_txt := t_txt || ' fracrate';
    exception when check_violation then null; end;
    if t_txt = '' then v_out := v_out || 'PASS 16f2  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 16f2 accepted invalid input:' || t_txt || E'\n'; end if;
    begin
      delete from public.event_crew where id = s;
      select count(*) into t_n from public.event_crew_private where event_crew_id = s;
      if t_n = 0 then v_out := v_out || 'PASS 16f3  ';
      else v_fail := v_fail + 1; v_out := v_out || E'FAIL 16f3 rate row survived slot delete\n'; end if;
    end;

    -- 16g. reorder_freelancers
    begin
      perform public.reorder_freelancers(t_role, array[r3, r1, r2]);
      select string_agg(name || priority, ',' order by priority) into t_txt
        from public.list_roster() where id in (r1, r2, r3);
      if t_txt = 'T R30,T R11,T R22' then v_out := v_out || 'PASS 16g1  ';
      else v_fail := v_fail + 1; v_out := v_out || E'FAIL 16g1 reorder: ' || t_txt || E'\n'; end if;
    exception when others then v_fail := v_fail + 1; v_out := v_out || E'FAIL 16g1 reorder: ' || sqlerrm || E'\n';
    end;
    t_txt := '';
    begin perform public.reorder_freelancers(t_role, array[r1, mz]); t_txt := t_txt || ' inhouse';
    exception when others then null; end;
    begin perform public.reorder_freelancers(t_role, array[r1, r1]); t_txt := t_txt || ' dup';
    exception when others then null; end;
    begin perform public.reorder_freelancers(t_role, array[]::uuid[]); t_txt := t_txt || ' empty';
    exception when others then null; end;
    begin perform public.reorder_freelancers(gen_random_uuid(), array[r1]); t_txt := t_txt || ' badrole';
    exception when others then null; end;
    if t_txt = '' then v_out := v_out || 'PASS 16g2  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 16g2 reorder accepted:' || t_txt || E'\n'; end if;

    -- 16h. crew: no roster rows when unassigned (teammates only on own events, see 27c), no phone, no day rate, no slot rate; cannot write or call RPCs
    reset role;
    perform set_config('rpc.ec16', (select id::text from public.event_crew where event_id = e1 limit 1), true);  -- a real slot id this crew login can no longer read
    perform set_config('request.jwt.claims', json_build_object('sub', v_crew, 'role', 'authenticated')::text, true);
    set local role authenticated;
    t_txt := '';
    begin
      select count(*) into t_n from public.team_members where studio_id = v_studio;
      if t_n <> 0 then t_txt := t_txt || ' reads-roster:' || t_n; end if;  -- Day 14 step 4: an unassigned crew login reads no team member rows (27c covers assigned crew)
    exception when others then t_txt := t_txt || ' names:' || sqlerrm; end;
    begin perform phone from public.team_members limit 1; t_txt := t_txt || ' phone';
    exception when insufficient_privilege then null; end;
    begin perform day_rate from public.team_members limit 1; t_txt := t_txt || ' day_rate';
    exception when insufficient_privilege then null; end;
    begin perform count(*) from public.team_members where phone is not null; t_txt := t_txt || ' phone-filter';
    exception when insufficient_privilege then null; end;
    begin perform * from public.team_members limit 1; t_txt := t_txt || ' select-star';
    exception when insufficient_privilege then null; end;
    begin perform row_to_json(t) from public.team_members t limit 1; t_txt := t_txt || ' row-json';
    exception when insufficient_privilege then null; end;
    select count(*) into t_n from public.list_roster();
    if t_n > 0 then t_txt := t_txt || ' list_roster:' || t_n; end if;
    select count(*) into t_n from public.event_crew_private;
    if t_n > 0 then t_txt := t_txt || ' slot-rates:' || t_n; end if;
    begin insert into public.event_crew_private (event_crew_id, studio_id, rate)
            values (current_setting('rpc.ec16')::uuid, v_studio, 1); t_txt := t_txt || ' ins-rate';
    exception when others then null; end;
    begin perform public.add_crew_slot(e1, t_role, 'full'); t_txt := t_txt || ' add-slot';
    exception when others then null; end;
    begin perform * from public.crew_conflicts(e1); t_txt := t_txt || ' conflicts';
    exception when others then null; end;
    begin perform public.reorder_freelancers(t_role, array[r1]); t_txt := t_txt || ' reorder';
    exception when others then null; end;
    begin insert into public.team_members (studio_id, name) values (v_studio, 'Crew made'); t_txt := t_txt || ' ins-member';
    exception when insufficient_privilege then null; end;
    update public.team_members set name = 'Crew edit' where id = mb;
    get diagnostics t_n = row_count; if t_n > 0 then t_txt := t_txt || ' upd-member'; end if;
    begin delete from public.team_members where id = mb; t_txt := t_txt || ' del-member';
    exception when insufficient_privilege then null; end;
    update public.event_crew set team_member_id = mb where event_id = e1;
    get diagnostics t_n = row_count; if t_n > 0 then t_txt := t_txt || ' assign'; end if;
    update public.event_crew set call_time = '09:00' where event_id = e1;
    get diagnostics t_n = row_count; if t_n > 0 then t_txt := t_txt || ' call-time'; end if;
    delete from public.event_crew where event_id = e1;
    get diagnostics t_n = row_count; if t_n > 0 then t_txt := t_txt || ' del-slot'; end if;
    if t_txt = '' then v_out := v_out || 'PASS 16h  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 16h crew access:' || t_txt || E'\n'; end if;

    -- 16i. privileges: column grants, no anon, RLS on the new table
    reset role;
    select string_agg(x, ', ') into t_txt from (
      select 'auth select team_members.' || c x from unnest(array['phone','day_rate']) c
       where has_column_privilege('authenticated', 'public.team_members', c, 'SELECT')
      union all select 'auth update team_members.' || c from unnest(array['id','studio_id','user_id','created_at']) c
       where has_column_privilege('authenticated', 'public.team_members', c, 'UPDATE')
      union all select 'auth ' || p || ' team_members' from unnest(array['DELETE','TRUNCATE']) p
       where has_table_privilege('authenticated', 'public.team_members', p)
      union all select 'auth insert team_members.' || c from unnest(array['id','user_id','created_at']) c
       where has_column_privilege('authenticated', 'public.team_members', c, 'INSERT')
      union all select 'auth insert event_crew' where has_table_privilege('authenticated', 'public.event_crew', 'INSERT')
      union all select 'auth update event_crew.' || c from unnest(array['id','studio_id','event_id','created_at']) c
       where has_column_privilege('authenticated', 'public.event_crew', c, 'UPDATE')
      union all select 'auth update event_crew_private.' || c from unnest(array['event_crew_id','studio_id']) c
       where has_column_privilege('authenticated', 'public.event_crew_private', c, 'UPDATE')
      union all select 'anon ' || p || ' event_crew_private' from unnest(array['SELECT','INSERT','UPDATE','DELETE']) p
       where has_table_privilege('anon', 'public.event_crew_private', p)
      union all select 'anon select team_members' where has_any_column_privilege('anon', 'public.team_members', 'SELECT')
      union all select 'anon exec ' || f from unnest(array['public.list_roster()','public.crew_conflicts(uuid)',
        'public.reorder_freelancers(uuid,uuid[])','public.add_crew_slot(uuid,uuid,text,numeric,text)',
        'public.events_conflict(uuid,time,time,uuid,time,time)']) f
       where has_function_privilege('anon', f, 'EXECUTE')
      union all select 'no rls event_crew_private'
       where not (select relrowsecurity from pg_class where oid = 'public.event_crew_private'::regclass)
      union all select 'service_role lacks event_crew_private'
       where not has_table_privilege('service_role', 'public.event_crew_private', 'SELECT')
    ) y;
    if t_txt is null then v_out := v_out || 'PASS 16i  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 16i privileges: ' || t_txt || E'\n'; end if;
  end;

  -- ---------- 17. day 8: receipts ledger, schedule, expenses, payouts ------
  declare
    l_p uuid; l_p2 uuid; l_adv uuid; l_bal uuid; l_ev uuid; l_role uuid; l_slot uuid; l_m1 uuid; l_m2 uuid;
    l_j jsonb; l_j2 jsonb; l_id1 uuid; l_id2 uuid; l_txt text; l_n int; l_today date := public.today_ist();
  begin
    reset role;
    perform set_config('request.jwt.claims', json_build_object('sub', v_owner, 'role', 'authenticated')::text, true);
    set local role authenticated;

    l_p := public.create_project(v_studio, '{"name":"Ledger Wedding","total_amount":100000}', '{"name":"Ledger Client"}',
      jsonb_build_array(jsonb_build_object('name', 'Ledger Event', 'date', date '2027-04-01')));

    -- 17a. schedule must total the project amount, whole rupees only
    l_txt := '';
    begin perform public.save_payment_schedule(l_p, '[{"name":"A","amount":40000},{"name":"B","amount":50000}]'::jsonb);
      l_txt := l_txt || 'short-accepted ';
    exception when others then if sqlerrm !~ 'schedule total mismatch: expected 100000 got 90000' then l_txt := l_txt || 'msg1:' || sqlerrm || ' '; end if; end;
    begin perform public.save_payment_schedule(l_p, '[{"name":"A","amount":40000},{"name":"B","amount":60000},{"name":"C","amount":5}]'::jsonb);
      l_txt := l_txt || 'over-accepted ';
    exception when others then if sqlerrm !~ 'got 100005' then l_txt := l_txt || 'msg2:' || sqlerrm || ' '; end if; end;
    begin perform public.save_payment_schedule(l_p, '[{"name":"A","amount":40000.5},{"name":"B","amount":59999.5}]'::jsonb);
      l_txt := l_txt || 'fraction-accepted ';
    exception when others then if sqlerrm !~ 'whole rupees' then l_txt := l_txt || 'msg3:' || sqlerrm || ' '; end if; end;
    perform public.save_payment_schedule(l_p, jsonb_build_array(
      jsonb_build_object('name', 'Advance', 'amount', 40000, 'due_date', l_today - 5),
      jsonb_build_object('name', 'Balance', 'amount', 60000, 'due_date', l_today - 1)));
    select id into l_adv from public.payments where project_id = l_p and name = 'Advance';
    select id into l_bal from public.payments where project_id = l_p and name = 'Balance';
    if (select count(*) from public.payments where project_id = l_p) <> 2 or l_adv is null or l_bal is null then l_txt := l_txt || 'rows '; end if;
    if l_txt = '' then v_out := v_out || 'PASS 17a  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 17a schedule: ' || l_txt || E'\n'; end if;

    -- 17b. a partial receipt moves paid_amount, status and the finance view
    l_j := public.record_receipt(l_adv, 25000, l_today, 'upi', ' UTR123 ', 'rpc-test-ledger-1');
    select format('%s|%s|%s|%s|%s', p.paid_amount::bigint, p.status, p.method, p.reference,
                  (select f.received::bigint from public.v_project_finance f where f.project_id = l_p))
      into l_txt from public.payments p where p.id = l_adv;
    if l_txt = '25000|partially_paid|upi|UTR123|25000' and (l_j ->> 'replayed') = 'false' then v_out := v_out || 'PASS 17b  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 17b partial receipt: ' || l_txt || ' ' || l_j::text || E'\n'; end if;

    -- 17c. same idempotency key twice = one receipt; same key with other details is refused
    l_txt := '';
    l_j2 := public.record_receipt(l_adv, 25000, l_today, 'upi', 'UTR123', 'rpc-test-ledger-1');
    if (l_j2 ->> 'replayed') <> 'true' or (l_j2 ->> 'receipt_id') <> (l_j ->> 'receipt_id') then l_txt := l_txt || 'not-replayed '; end if;
    select count(*) into l_n from public.payment_receipts where payment_id = l_adv;
    if l_n <> 1 or (select paid_amount from public.payments where id = l_adv) <> 25000 then l_txt := l_txt || 'duplicate-row(' || l_n || ') '; end if;
    begin perform public.record_receipt(l_adv, 20000, l_today, 'upi', null, 'rpc-test-ledger-1');
      l_txt := l_txt || 'key-reuse-accepted ';
    exception when others then if sqlerrm !~ 'different receipt' then l_txt := l_txt || 'msg:' || sqlerrm || ' '; end if; end;
    if l_txt = '' then v_out := v_out || 'PASS 17c  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 17c idempotency: ' || l_txt || E'\n'; end if;

    -- 17d. overpay refused. Balance is 15000. Two 10000 receipts in a row: the second sees the first.
    -- (One rolled-back block can't open parallel sessions, so the lock itself is checked by
    -- confirming both RPCs lock the payment row with FOR UPDATE.)
    l_txt := '';
    begin perform public.record_receipt(l_adv, 15001, l_today, 'cash', null, 'rpc-test-ledger-2');
      l_txt := l_txt || 'overpay-accepted ';
    exception when others then if sqlerrm !~ 'over balance: 15000' then l_txt := l_txt || 'msg1:' || sqlerrm || ' '; end if; end;
    l_j := public.record_receipt(l_adv, 10000, l_today, 'cash', null, 'rpc-test-ledger-3');
    l_id1 := (l_j ->> 'receipt_id')::uuid;
    begin perform public.record_receipt(l_adv, 10000, l_today, 'cash', null, 'rpc-test-ledger-4');
      l_txt := l_txt || 'second-overpay-accepted ';
    exception when others then if sqlerrm !~ 'over balance: 5000' then l_txt := l_txt || 'msg2:' || sqlerrm || ' '; end if; end;
    begin perform public.record_receipt(l_adv, 1, l_today + 1, 'cash', null, 'rpc-test-ledger-5');
      l_txt := l_txt || 'future-date-accepted ';
    exception when others then if sqlerrm !~ 'future' then l_txt := l_txt || 'msg3:' || sqlerrm || ' '; end if; end;
    begin perform public.record_receipt(l_adv, 0, l_today, 'cash', null, 'rpc-test-ledger-6');
      l_txt := l_txt || 'zero-accepted ';
    exception when others then null; end;
    if (select paid_amount from public.payments where id = l_adv) <> 35000 then l_txt := l_txt || 'paid<>35000 '; end if;
    if (select count(*) from pg_proc
         where oid in ('public.record_receipt(uuid,numeric,date,text,text,text)'::regprocedure, 'public.void_receipt(uuid,text)'::regprocedure)
           and prosrc ~* 'for update') <> 2 then l_txt := l_txt || 'no-row-lock '; end if;
    if l_txt = '' then v_out := v_out || 'PASS 17d  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 17d overpay: ' || l_txt || E'\n'; end if;

    -- 17e. a void restores the balance and keeps the row; the freed balance can be received again
    l_txt := '';
    begin perform public.void_receipt(l_id1, ' ');
      l_txt := l_txt || 'void-without-reason ';
    exception when others then if sqlerrm !~ 'give a reason' then l_txt := l_txt || 'msg1:' || sqlerrm || ' '; end if; end;
    perform public.void_receipt(l_id1, 'entered twice by mistake');
    perform public.void_receipt(l_id1, 'again');   -- second void is a no-op
    if (select paid_amount::bigint || '|' || status from public.payments where id = l_adv) <> '25000|partially_paid' then l_txt := l_txt || 'not-restored '; end if;
    if (select amount - paid_amount from public.payments where id = l_adv) <> 15000 then l_txt := l_txt || 'balance<>15000 '; end if;
    if (select void_reason from public.payment_receipts where id = l_id1) <> 'entered twice by mistake' then l_txt := l_txt || 'reason-overwritten '; end if;
    perform public.record_receipt(l_adv, 15000, l_today, 'bank', null, 'rpc-test-ledger-7');
    if (select paid_amount::bigint || '|' || status || '|' || (paid_at is not null)::text from public.payments where id = l_adv) <> '40000|paid|true' then l_txt := l_txt || 'not-paid '; end if;
    select count(*) into l_n from public.payment_receipts where payment_id = l_adv;
    if l_n <> 3 then l_txt := l_txt || 'rows=' || l_n || ' '; end if;
    begin perform public.record_receipt(l_adv, 1, l_today, 'cash', null, 'rpc-test-ledger-8');
      l_txt := l_txt || 'paid-instalment-accepted ';
    exception when others then if sqlerrm !~ 'over balance: 0' then l_txt := l_txt || 'msg2:' || sqlerrm || ' '; end if; end;
    if l_txt = '' then v_out := v_out || 'PASS 17e  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 17e void: ' || l_txt || E'\n'; end if;

    -- 17f. receipts are append-only; paid_amount can't be written; the schedule protects received money
    l_txt := '';
    begin update public.payment_receipts set amount = 1 where id = l_id1; l_txt := l_txt || 'owner-update-receipt ';
    exception when insufficient_privilege then null; end;
    begin delete from public.payment_receipts where id = l_id1; l_txt := l_txt || 'owner-delete-receipt ';
    exception when insufficient_privilege then null; end;
    begin update public.payments set paid_amount = 1 where id = l_bal; l_txt := l_txt || 'owner-set-paid_amount ';
    exception when insufficient_privilege then null; end;
    begin update public.payments set status = 'paid' where id = l_bal; l_txt := l_txt || 'owner-set-status ';
    exception when insufficient_privilege then null; end;
    begin insert into public.payments (studio_id, project_id, name, amount) values (v_studio, l_p, 'Direct', 1);
      l_txt := l_txt || 'owner-insert-payment ';
    exception when insufficient_privilege then null; end;
    begin delete from public.payments where id = l_adv; l_txt := l_txt || 'owner-delete-payment ';
    exception when insufficient_privilege then null; end;
    begin perform public.save_payment_schedule(l_p, jsonb_build_array(jsonb_build_object('name', 'Only', 'amount', 100000)));
      l_txt := l_txt || 'dropped-paid-instalment ';
    exception when others then if sqlerrm !~ 'instalment has receipts' then l_txt := l_txt || 'msg1:' || sqlerrm || ' '; end if; end;
    begin perform public.save_payment_schedule(l_p, jsonb_build_array(
        jsonb_build_object('id', l_adv, 'name', 'Advance', 'amount', 30000), jsonb_build_object('id', l_bal, 'name', 'Balance', 'amount', 70000)));
      l_txt := l_txt || 'cut-below-received ';
    exception when others then if sqlerrm !~ 'below received' then l_txt := l_txt || 'msg2:' || sqlerrm || ' '; end if; end;
    -- as the database owner (service role / console): the triggers still hold
    reset role;
    begin update public.payment_receipts set amount = 1 where id = l_id1; l_txt := l_txt || 'su-update-receipt ';
    exception when others then if sqlerrm !~ 'only be voided' then l_txt := l_txt || 'msg3:' || sqlerrm || ' '; end if; end;
    begin delete from public.payment_receipts where id = l_id1; l_txt := l_txt || 'su-delete-receipt ';
    exception when others then if sqlerrm !~ 'void them instead' then l_txt := l_txt || 'msg4:' || sqlerrm || ' '; end if; end;
    begin update public.payments set paid_amount = 1 where id = l_bal; l_txt := l_txt || 'su-set-paid_amount ';
    exception when others then if sqlerrm !~ 'comes from receipts' then l_txt := l_txt || 'msg5:' || sqlerrm || ' '; end if; end;
    begin update public.payments set amount = 39999 where id = l_adv; l_txt := l_txt || 'su-amount-below-paid ';
    exception when check_violation then null; end;
    begin delete from public.payments where id = l_adv; l_txt := l_txt || 'su-delete-payment ';
    exception when others then if sqlerrm !~ 'instalment has receipts' then l_txt := l_txt || 'msg6:' || sqlerrm || ' '; end if; end;
    perform set_config('request.jwt.claims', json_build_object('sub', v_owner, 'role', 'authenticated')::text, true);
    set local role authenticated;
    if l_txt = '' then v_out := v_out || 'PASS 17f  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 17f append-only: ' || l_txt || E'\n'; end if;

    -- 17g. overdue is judged in IST: unpaid and due before today. Due today is not overdue.
    l_txt := '';
    select overdue::bigint::text into l_txt from public.v_project_finance where project_id = l_p;   -- Balance due yesterday
    if l_txt <> '60000' then l_txt := 'yesterday=' || l_txt || ' '; else l_txt := ''; end if;
    perform public.save_payment_schedule(l_p, jsonb_build_array(
      jsonb_build_object('id', l_adv, 'name', 'Advance', 'amount', 40000, 'due_date', l_today - 5),
      jsonb_build_object('id', l_bal, 'name', 'Balance', 'amount', 60000, 'due_date', l_today)));
    if (select overdue from public.v_project_finance where project_id = l_p) <> 0 then l_txt := l_txt || 'due-today-is-overdue '; end if;
    perform public.save_payment_schedule(l_p, jsonb_build_array(
      jsonb_build_object('id', l_adv, 'name', 'Advance', 'amount', 40000, 'due_date', l_today - 5),
      jsonb_build_object('id', l_bal, 'name', 'Balance', 'amount', 60000, 'due_date', l_today - 1)));
    if (select overdue from public.v_project_finance where project_id = l_p) <> 60000 then l_txt := l_txt || 'yesterday-not-overdue '; end if;
    if l_txt = '' then v_out := v_out || 'PASS 17g  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 17g overdue: ' || l_txt || E'\n'; end if;

    -- 17h. crew can't read or write any of it
    reset role;
    perform set_config('request.jwt.claims', json_build_object('sub', v_crew, 'role', 'authenticated')::text, true);
    set local role authenticated;
    l_txt := '';
    if (select count(*) from public.payment_receipts) <> 0 then l_txt := l_txt || 'sees-receipts '; end if;
    begin perform public.record_receipt(l_bal, 1, l_today, 'cash', null, 'rpc-test-crew-1'); l_txt := l_txt || 'crew-recorded '; exception when others then
      if sqlerrm !~ 'payment not found' then l_txt := l_txt || 'msg1:' || sqlerrm || ' '; end if; end;
    begin perform public.void_receipt(l_id1, 'crew void'); l_txt := l_txt || 'crew-voided '; exception when others then
      if sqlerrm !~ 'receipt not found' then l_txt := l_txt || 'msg2:' || sqlerrm || ' '; end if; end;
    begin perform public.save_payment_schedule(l_p, '[{"name":"X","amount":100000}]'::jsonb); l_txt := l_txt || 'crew-saved-schedule '; exception when others then
      if sqlerrm !~ 'project not found' then l_txt := l_txt || 'msg3:' || sqlerrm || ' '; end if; end;
    begin perform public.create_suggested_payouts(l_p); l_txt := l_txt || 'crew-suggested '; exception when others then
      if sqlerrm !~ 'project not found' then l_txt := l_txt || 'msg4:' || sqlerrm || ' '; end if; end;
    begin insert into public.payment_receipts (studio_id, payment_id, amount, received_on, method, idempotency_key)
      values (v_studio, l_bal, 1, l_today, 'cash', 'rpc-test-crew-2'); l_txt := l_txt || 'crew-inserted-receipt ';
    exception when insufficient_privilege then null; end;
    begin insert into public.expenses (studio_id, project_id, amount) values (v_studio, l_p, 1); l_txt := l_txt || 'crew-inserted-expense ';
    exception when insufficient_privilege then null; end;
    begin insert into public.crew_payouts (studio_id, project_id, amount) values (v_studio, l_p, 1); l_txt := l_txt || 'crew-inserted-payout ';
    exception when insufficient_privilege then null; end;
    reset role;
    perform set_config('request.jwt.claims', json_build_object('sub', v_owner, 'role', 'authenticated')::text, true);
    set local role authenticated;
    if l_txt = '' then v_out := v_out || 'PASS 17h  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 17h crew: ' || l_txt || E'\n'; end if;

    -- 17i. expenses: whole rupees, known categories, project can't be moved
    l_txt := '';
    insert into public.expenses (studio_id, project_id, category, description, amount) values (v_studio, l_p, 'travel', 'Cab', 3000);
    begin insert into public.expenses (studio_id, project_id, amount) values (v_studio, l_p, 10.5); l_txt := l_txt || 'fraction-accepted ';
    exception when check_violation then null; end;
    begin insert into public.expenses (studio_id, project_id, category, amount) values (v_studio, l_p, 'yacht', 10); l_txt := l_txt || 'bad-category ';
    exception when check_violation then null; end;
    begin update public.expenses set project_id = null where project_id = l_p; l_txt := l_txt || 'moved-project ';
    exception when insufficient_privilege then null; end;
    update public.expenses set amount = 3500 where project_id = l_p and description = 'Cab';
    if l_txt = '' then v_out := v_out || 'PASS 17i  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 17i expenses: ' || l_txt || E'\n'; end if;

    -- 17j. payouts: suggested from slot x rate, snapshotted, idempotent, survive reassign / slot delete
    l_txt := '';
    select id into l_role from public.crew_roles where studio_id = v_studio order by sort_order limit 1;
    insert into public.team_members (studio_id, name, member_type) values (v_studio, 'L Mem1', 'in_house') returning id into l_m1;
    insert into public.team_members (studio_id, name, member_type) values (v_studio, 'L Mem2', 'in_house') returning id into l_m2;
    select id into l_ev from public.events where project_id = l_p;
    l_slot := public.add_crew_slot(l_ev, l_role, 'full', 7000);
    if public.create_suggested_payouts(l_p) <> 0 then l_txt := l_txt || 'unassigned-suggested '; end if;
    update public.event_crew set team_member_id = l_m1 where id = l_slot;
    if public.create_suggested_payouts(l_p) <> 1 then l_txt := l_txt || 'not-created '; end if;
    if public.create_suggested_payouts(l_p) <> 0 then l_txt := l_txt || 'duplicated '; end if;
    update public.event_crew_private set rate = 9000 where event_crew_id = l_slot;      -- rate change after the fact
    if (select amount from public.crew_payouts where event_crew_id = l_slot and team_member_id = l_m1) <> 7000 then l_txt := l_txt || 'rate-change-altered-payout '; end if;
    update public.event_crew set team_member_id = l_m2 where id = l_slot;               -- reassigned
    if public.create_suggested_payouts(l_p) <> 1 then l_txt := l_txt || 'new-member-not-suggested '; end if;
    if (select count(*) from public.crew_payouts where project_id = l_p and status = 'pending') <> 2
       or (select amount from public.crew_payouts where team_member_id = l_m1 and project_id = l_p) <> 7000
       or (select amount from public.crew_payouts where team_member_id = l_m2 and project_id = l_p) <> 9000 then
      l_txt := l_txt || 'reassign-state '; end if;
    delete from public.event_crew where id = l_slot;                                    -- slot deleted
    if (select count(*) from public.crew_payouts where project_id = l_p and event_crew_id is null and amount in (7000, 9000)) <> 2
       or (select description from public.crew_payouts where team_member_id = l_m1 and project_id = l_p) is null then
      l_txt := l_txt || 'slot-delete-lost-payout '; end if;
    update public.crew_payouts set status = 'paid' where team_member_id = l_m1 and project_id = l_p;
    if (select paid_at is null from public.crew_payouts where team_member_id = l_m1 and project_id = l_p) then l_txt := l_txt || 'no-paid_at '; end if;
    begin update public.crew_payouts set amount = 1 where team_member_id = l_m1 and project_id = l_p; l_txt := l_txt || 'paid-payout-edited ';
    exception when others then if sqlerrm !~ 'mark it unpaid first' then l_txt := l_txt || 'msg1:' || sqlerrm || ' '; end if; end;
    begin delete from public.crew_payouts where team_member_id = l_m1 and project_id = l_p; l_txt := l_txt || 'paid-payout-deleted ';
    exception when others then if sqlerrm !~ 'mark it unpaid first' then l_txt := l_txt || 'msg2:' || sqlerrm || ' '; end if; end;
    begin update public.crew_payouts set paid_at = now() where team_member_id = l_m2 and project_id = l_p; l_txt := l_txt || 'paid_at-writable ';
    exception when insufficient_privilege then null; end;
    begin insert into public.crew_payouts (studio_id, project_id, amount, team_member_id) values (v_studio, l_p, 1.5, l_m2);
      l_txt := l_txt || 'fraction-payout ';
    exception when check_violation then null; end;
    if l_txt = '' then v_out := v_out || 'PASS 17j  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 17j payouts: ' || l_txt || E'\n'; end if;

    -- 17k. v_project_finance: received 40000, expenses 3500, payouts 7000 + 9000 (7000 paid out)
    -- profit = received - expenses - ALL payouts = 40000 - 3500 - 16000 = 20500
    select format('%s|%s|%s|%s|%s|%s|%s', received::bigint, expenses::bigint, crew_payouts::bigint, paid_out::bigint,
                  profit::bigint, balance_due::bigint, overdue::bigint)
      into l_txt from public.v_project_finance where project_id = l_p;
    if l_txt = '40000|3500|16000|7000|20500|60000|60000' then v_out := v_out || 'PASS 17k  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 17k finance view: ' || l_txt || E'\n'; end if;

    -- 17l. project delete: blocked only while non-voided receipts exist (no expenses/payouts here)
    l_txt := '';
    l_p2 := public.create_project(v_studio, '{"name":"Ledger Two","total_amount":10000}', '{"name":"Ledger Client"}');
    perform public.save_payment_schedule(l_p2, '[{"name":"All","amount":10000}]'::jsonb);
    l_j := public.record_receipt((select id from public.payments where project_id = l_p2), 500, l_today, 'cash', null, 'rpc-test-ledger-9');
    begin perform public.delete_project(l_p2, 'Ledger Two'); l_txt := l_txt || 'deleted-with-receipt ';
    exception when others then if sqlerrm !~ 'archive it instead' then l_txt := l_txt || 'msg1:' || sqlerrm || ' '; end if; end;
    perform public.void_receipt((l_j ->> 'receipt_id')::uuid, 'wrong project');
    perform public.delete_project(l_p2, 'Ledger Two');
    reset role;
    select count(*) into l_n from public.payments where project_id = l_p2;
    if l_n <> 0 or exists (select 1 from public.payment_receipts where idempotency_key = 'rpc-test-ledger-9') then l_txt := l_txt || 'leftovers '; end if;
    perform set_config('request.jwt.claims', json_build_object('sub', v_owner, 'role', 'authenticated')::text, true);
    set local role authenticated;
    -- the first project still has expenses and payouts, so it stays protected
    begin perform public.delete_project(l_p, 'Ledger Wedding'); l_txt := l_txt || 'deleted-with-money ';
    exception when others then if sqlerrm !~ 'archive it instead' then l_txt := l_txt || 'msg2:' || sqlerrm || ' '; end if; end;
    if l_txt = '' then v_out := v_out || 'PASS 17l  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 17l delete_project: ' || l_txt || E'\n'; end if;

    -- 17m. privileges and structure
    reset role;
    select string_agg(x, ', ') into l_txt from (
      select 'auth ' || p || ' payment_receipts' x from unnest(array['INSERT','UPDATE','DELETE','TRUNCATE']) p
       where has_table_privilege('authenticated', 'public.payment_receipts', p)
      union all select 'anon ' || p || ' payment_receipts' from unnest(array['SELECT','INSERT','UPDATE','DELETE']) p
       where has_table_privilege('anon', 'public.payment_receipts', p)
      union all select 'auth ' || p || ' payments' from unnest(array['INSERT','UPDATE','DELETE','TRUNCATE']) p
       where has_table_privilege('authenticated', 'public.payments', p)
      union all select 'auth update payments.' || c from unnest(array['paid_amount','status','paid_at','method','reference','amount']) c
       where has_column_privilege('authenticated', 'public.payments', c, 'UPDATE')
      union all select 'auth update crew_payouts.' || c from unnest(array['paid_at','project_id','event_crew_id','studio_id']) c
       where has_column_privilege('authenticated', 'public.crew_payouts', c, 'UPDATE')
      union all select 'auth update expenses.' || c from unnest(array['project_id','studio_id']) c
       where has_column_privilege('authenticated', 'public.expenses', c, 'UPDATE')
      union all select 'anon exec ' || f from unnest(array['public.record_receipt(uuid,numeric,date,text,text,text)',
        'public.void_receipt(uuid,text)', 'public.save_payment_schedule(uuid,jsonb)', 'public.create_suggested_payouts(uuid)']) f
       where has_function_privilege('anon', f, 'EXECUTE')
      union all select 'auth exec ' || f from unnest(array['public.payment_receipts_guard()', 'public.payment_receipts_sync()',
        'public.payments_derive()', 'public.payments_guard_delete()', 'public.crew_payouts_guard()']) f
       where has_function_privilege('authenticated', f, 'EXECUTE')
      union all select 'no rls payment_receipts'
       where not (select relrowsecurity from pg_class where oid = 'public.payment_receipts'::regclass)
      union all select 'service_role lacks payment_receipts'
       where not has_table_privilege('service_role', 'public.payment_receipts', 'INSERT')
    ) y;
    if l_txt is null then v_out := v_out || 'PASS 17m  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 17m privileges: ' || l_txt || E'\n'; end if;
  end;

  -- ---------- 18. slot rate edits (regression: the app's upsert was denied since day 7) ----
  declare
    s_p uuid; s_ev uuid; s_role uuid; s_a uuid; s_b uuid; s_txt text; s_n int;
  begin
    reset role;
    perform set_config('request.jwt.claims', json_build_object('sub', v_owner, 'role', 'authenticated')::text, true);
    set local role authenticated;
    s_p := public.create_project(v_studio, '{"name":"Rate Edit Wedding"}', '{"name":"Rate Client"}',
      jsonb_build_array(jsonb_build_object('name', 'Rate Event', 'date', date '2027-05-01')));
    select id into s_ev from public.events where project_id = s_p;
    select id into s_role from public.crew_roles where studio_id = v_studio order by sort_order limit 1;
    s_a := public.add_crew_slot(s_ev, s_role, 'full', 500);
    s_b := public.add_crew_slot(s_ev, s_role, 'full', 500);

    -- 18a. a manager changes an existing slot's rate (UPDATE .. returning the row), and sets one that had none (INSERT)
    s_txt := '';
    update public.event_crew_private set rate = 600 where event_crew_id = s_a and studio_id = v_studio;
    get diagnostics s_n = row_count;
    if s_n <> 1 or (select rate from public.event_crew_private where event_crew_id = s_a) <> 600 then s_txt := s_txt || 'update-failed '; end if;
    delete from public.event_crew_private where event_crew_id = s_b;                    -- "clear the rate"
    update public.event_crew_private set rate = 700 where event_crew_id = s_b and studio_id = v_studio;
    get diagnostics s_n = row_count;
    if s_n <> 0 then s_txt := s_txt || 'update-hit-missing-row '; end if;
    insert into public.event_crew_private (event_crew_id, studio_id, rate) values (s_b, v_studio, 700);
    if (select rate from public.event_crew_private where event_crew_id = s_b) <> 700 then s_txt := s_txt || 'insert-failed '; end if;
    begin update public.event_crew_private set rate = 1.5 where event_crew_id = s_a; s_txt := s_txt || 'fraction-accepted ';
    exception when check_violation then null; end;
    begin update public.event_crew_private set studio_id = studio_id where event_crew_id = s_a; s_txt := s_txt || 'studio_id-updatable ';
    exception when insufficient_privilege then null; end;
    if s_txt = '' then v_out := v_out || 'PASS 18a  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 18a manager rate edit: ' || s_txt || E'\n'; end if;

    -- 18b. crew can't read or change a slot's rate (and the rate is unchanged afterwards)
    reset role;
    perform set_config('request.jwt.claims', json_build_object('sub', v_crew, 'role', 'authenticated')::text, true);
    set local role authenticated;
    s_txt := '';
    if (select count(*) from public.event_crew_private) <> 0 then s_txt := s_txt || 'crew-reads-rates '; end if;
    update public.event_crew_private set rate = 1 where event_crew_id = s_a;
    get diagnostics s_n = row_count;
    if s_n <> 0 then s_txt := s_txt || 'crew-updated '; end if;
    begin insert into public.event_crew_private (event_crew_id, studio_id, rate) values (s_a, v_studio, 1); s_txt := s_txt || 'crew-inserted ';
    exception when others then null; end;
    delete from public.event_crew_private where event_crew_id = s_a;
    get diagnostics s_n = row_count;
    if s_n <> 0 then s_txt := s_txt || 'crew-deleted '; end if;
    reset role;
    if (select rate from public.event_crew_private where event_crew_id = s_a) <> 600 then s_txt := s_txt || 'rate-changed '; end if;
    if s_txt = '' then v_out := v_out || 'PASS 18b  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 18b crew rate access: ' || s_txt || E'\n'; end if;

    -- 18c. tables the app UPSERTS (settings lists) must keep full UPDATE: ON CONFLICT DO UPDATE sets every
    -- column, so a column-level grant would break the save the way it broke event_crew_private
    select string_agg(t, ', ') into s_txt from unnest(array['crew_roles', 'services', 'deliverable_types']) t
     where not has_table_privilege('authenticated', ('public.' || t)::regclass, 'UPDATE');
    if s_txt is null then v_out := v_out || 'PASS 18c  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 18c upserted tables lost table-level UPDATE: ' || s_txt || E'\n'; end if;
  end;

  -- ---------- 19. day 9: calendar (crew list scope, money hidden, cancelled/archived, clash rule) ----
  declare
    c_pa uuid; c_pb uuid; c_pc uuid; c_ea uuid; c_eb uuid; c_ec uuid; c_role uuid; c_sa uuid; c_sb uuid;
    c_me uuid; c_other uuid; c_txt text; c_n_txt text; c_n int; c_d date := date '2027-06-10';
  begin
    reset role;
    perform set_config('request.jwt.claims', json_build_object('sub', v_owner, 'role', 'authenticated')::text, true);
    set local role authenticated;
    select id into c_role from public.crew_roles where studio_id = v_studio order by sort_order limit 1;
    insert into public.team_members (studio_id, name, member_type) values (v_studio, 'Cal Me', 'in_house') returning id into c_me;
    insert into public.team_members (studio_id, name, member_type) values (v_studio, 'Cal Other', 'in_house') returning id into c_other;
    c_pa := public.create_project(v_studio, '{"name":"Cal A"}', '{"name":"Cal Client"}', jsonb_build_array(jsonb_build_object('name','A Event','date',c_d,'start_time','10:00','end_time','14:00')));
    c_pb := public.create_project(v_studio, '{"name":"Cal B"}', '{"name":"Cal Client"}', jsonb_build_array(jsonb_build_object('name','B Event','date',c_d,'start_time','11:00','end_time','15:00')));
    c_pc := public.create_project(v_studio, '{"name":"Cal C"}', '{"name":"Cal Client"}', jsonb_build_array(jsonb_build_object('name','C Event','date',c_d)));
    select id into c_ea from public.events where project_id = c_pa;
    select id into c_eb from public.events where project_id = c_pb;
    select id into c_ec from public.events where project_id = c_pc;
    c_sa := public.add_crew_slot(c_ea, c_role, 'full', 4321);
    c_sb := public.add_crew_slot(c_eb, c_role, 'full', 4321);
    update public.event_crew set team_member_id = c_me where id = c_sa;
    update public.event_crew set team_member_id = c_other where id = c_sb;

    -- 19a. the clash rule behind the chips: same person, same day, two projects -> both events flagged;
    -- cancelling one project removes the clash (the calendar's red chip uses this view)
    c_txt := '';
    update public.event_crew set team_member_id = c_me where id = c_sb;
    select count(*) into c_n from public.v_crew_clashes where event_id in (c_ea, c_eb);
    if c_n <> 2 then c_txt := c_txt || 'no-clash(' || c_n || ') '; end if;
    update public.projects set status = 'cancelled' where id = c_pb;
    select count(*) into c_n from public.v_crew_clashes where event_id in (c_ea, c_eb);
    if c_n <> 0 then c_txt := c_txt || 'cancelled-still-clashes(' || c_n || ') '; end if;
    update public.projects set status = 'active' where id = c_pb;
    update public.event_crew set team_member_id = c_other where id = c_sb;
    select count(*) into c_n from public.v_crew_clashes where event_id in (c_ea, c_eb);
    if c_n <> 0 then c_txt := c_txt || 'cleared-still-clashes(' || c_n || ') '; end if;
    if c_txt = '' then v_out := v_out || 'PASS 19a  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 19a clash rule: ' || c_txt || E'\n'; end if;

    -- 19b. the calendar's project filter: cancelled never, archived only when asked
    c_txt := '';
    update public.projects set status = 'archived' where id = c_pc;
    update public.projects set status = 'cancelled' where id = c_pb;
    select count(*) into c_n from public.events e join public.projects p on p.id = e.project_id
     where e.studio_id = v_studio and e.date = c_d and p.status in ('active', 'completed');
    if c_n <> 1 then c_txt := c_txt || 'default(' || c_n || ') '; end if;
    select count(*) into c_n from public.events e join public.projects p on p.id = e.project_id
     where e.studio_id = v_studio and e.date = c_d and p.status in ('active', 'completed', 'archived');
    if c_n <> 2 then c_txt := c_txt || 'with-archived(' || c_n || ') '; end if;
    update public.projects set status = 'active' where id = c_pb;
    if c_txt = '' then v_out := v_out || 'PASS 19b  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 19b status filter: ' || c_txt || E'\n'; end if;

    -- 19c. crew list: an unlinked login gets nothing; a linked one gets only its own slot, found by
    -- team_members.user_id (the exact filter the app's query uses); no money is readable
    reset role;
    perform set_config('request.jwt.claims', json_build_object('sub', v_crew, 'role', 'authenticated')::text, true);
    set local role authenticated;
    c_txt := '';
    if exists (select 1 from public.team_members where studio_id = v_studio and user_id = v_crew) then c_txt := c_txt || 'unlinked-found-member '; end if;
    reset role;
    update public.team_members set user_id = v_crew where id = c_me;   -- linking is not a client action (user_id isn't grantable)
    perform set_config('request.jwt.claims', json_build_object('sub', v_crew, 'role', 'authenticated')::text, true);
    set local role authenticated;
    select count(*) into c_n
      from public.event_crew ec
      join public.events e on e.id = ec.event_id
      join public.projects p on p.id = e.project_id
     where ec.studio_id = v_studio
       and ec.team_member_id = (select id from public.team_members where studio_id = v_studio and user_id = v_crew)
       and e.date >= c_d and p.status in ('active', 'completed');
    if c_n <> 1 then c_txt := c_txt || 'own-slots(' || c_n || ') '; end if;
    if (select count(*) from public.team_members where studio_id = v_studio and user_id = v_crew) <> 1 then c_txt := c_txt || 'link-count '; end if;
    select format('%s/%s/%s/%s/%s/%s/%s',
      (select count(*) from public.event_crew_private), (select count(*) from public.payments),
      (select count(*) from public.payment_receipts), (select count(*) from public.expenses),
      (select count(*) from public.crew_payouts), (select count(*) from public.project_private),
      (select count(*) from public.v_project_finance)) into c_n_txt;
    if c_n_txt <> '0/0/0/0/0/0/0' then c_txt := c_txt || 'money-visible(' || c_n_txt || ') '; end if;
    if c_txt = '' then v_out := v_out || 'PASS 19c  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 19c crew list scope: ' || c_txt || E'\n'; end if;
    reset role;
  end;

  -- ---------- 20. day 10: post-production, footage, client requests ----
  declare
    d_pa uuid; d_ev uuid; d_role uuid; d_me uuid; d_other uuid; d_gone uuid; d_foreign uuid; d_fstudio uuid;
    d_s1 uuid; d_s2 uuid; d_s3 uuid;
    d_del1 uuid; d_del2 uuid; d_del3 uuid; d_r1 uuid; d_r2 uuid; d_r3 uuid; d_f1 uuid; d_f2 uuid;
    d_txt text; d_txt_fn text; d_n int; d_n2 int; d_o0 int; d_tok text; d_js jsonb; d_ts timestamptz;
    d_today date := public.today_ist();
  begin
    reset role;
    perform set_config('request.jwt.claims', json_build_object('sub', v_owner, 'role', 'authenticated')::text, true);
    set local role authenticated;
    select id into d_role from public.crew_roles where studio_id = v_studio order by sort_order limit 1;
    insert into public.team_members (studio_id, name, member_type) values (v_studio, 'Post Me', 'in_house') returning id into d_me;
    insert into public.team_members (studio_id, name, member_type) values (v_studio, 'Post Other', 'in_house') returning id into d_other;
    insert into public.team_members (studio_id, name, member_type, active) values (v_studio, 'Post Gone', 'in_house', false) returning id into d_gone;
    d_pa := public.create_project(v_studio, '{"name":"Post A"}', '{"name":"Post Client"}',
              jsonb_build_array(jsonb_build_object('name','P Event','date',date '2027-07-01')));
    select id into d_ev from public.events where project_id = d_pa;
    d_s1 := public.add_crew_slot(d_ev, d_role, 'full', 1000);
    d_s2 := public.add_crew_slot(d_ev, d_role, 'full', 1000);
    update public.event_crew set team_member_id = d_me where id = d_s1;
    update public.event_crew set team_member_id = d_other where id = d_s2;
    insert into public.deliverables (studio_id, project_id, name, assigned_to, due_date) values (v_studio, d_pa, 'D one', d_me, d_today) returning id into d_del1;
    insert into public.deliverables (studio_id, project_id, name, assigned_to, due_date) values (v_studio, d_pa, 'D two', d_other, d_today) returning id into d_del2;
    insert into public.deliverables (studio_id, project_id, name, due_date) values (v_studio, d_pa, 'D three', d_today) returning id into d_del3;
    insert into public.client_requests (studio_id, project_id, category, description, assigned_to) values (v_studio, d_pa, 'photos', 'R one', d_me) returning id into d_r1;
    insert into public.client_requests (studio_id, project_id, category, description, assigned_to) values (v_studio, d_pa, 'video', 'R two', d_other) returning id into d_r2;
    insert into public.client_requests (studio_id, project_id, category, description) values (v_studio, d_pa, 'album', 'R three') returning id into d_r3;

    -- 20a. footage rows follow slots: created with the slot, relabelled with it, gone with it; backfill is idempotent
    d_txt := '';
    select id into d_f1 from public.footage_logs where event_crew_id = d_s1;
    select id into d_f2 from public.footage_logs where event_crew_id = d_s2;
    if d_f1 is null or d_f2 is null then d_txt := d_txt || 'no-row-for-slot '; end if;
    update public.event_crew set slot_label = 'Renamed slot' where id = d_s1;
    if (select label from public.footage_logs where id = d_f1) <> 'Renamed slot' then d_txt := d_txt || 'label-not-synced '; end if;
    reset role;
    select count(*) into d_n from public.footage_logs;
    insert into public.footage_logs (studio_id, event_id, event_crew_id, label)
      select ec.studio_id, ec.event_id, ec.id, ec.slot_label from public.event_crew ec on conflict (event_crew_id) do nothing;
    select count(*) into d_n2 from public.footage_logs;
    if d_n <> d_n2 then d_txt := d_txt || 'backfill-not-idempotent(' || d_n || '/' || d_n2 || ') '; end if;
    if (select count(*) from public.event_crew) <> d_n2 then d_txt := d_txt || 'slot-vs-row-count '; end if;
    perform set_config('request.jwt.claims', json_build_object('sub', v_owner, 'role', 'authenticated')::text, true);
    set local role authenticated;
    d_s3 := public.add_crew_slot(d_ev, d_role, 'half', 500);
    if not exists (select 1 from public.footage_logs where event_crew_id = d_s3) then d_txt := d_txt || 'new-slot-no-row '; end if;
    delete from public.event_crew where id = d_s3;
    if exists (select 1 from public.footage_logs where event_crew_id = d_s3) then d_txt := d_txt || 'row-survived-slot '; end if;
    if d_txt = '' then v_out := v_out || 'PASS 20a  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 20a footage follows slots: ' || d_txt || E'\n'; end if;

    -- 20b. owner/manager writes: completed_at stamps and clears; protected columns, bad links, bad assignees
    d_txt := '';
    update public.deliverables set status = 'done' where id = d_del3;
    select completed_at into d_ts from public.deliverables where id = d_del3;
    if d_ts is null then d_txt := d_txt || 'not-stamped '; end if;
    update public.deliverables set status = 'review' where id = d_del3;
    if (select completed_at from public.deliverables where id = d_del3) is not null then d_txt := d_txt || 'not-cleared '; end if;
    begin update public.deliverables set completed_at = now() where id = d_del3; d_txt := d_txt || 'completed_at-writable ';
    exception when insufficient_privilege then null; end;
    begin update public.deliverables set gallery_url = 'javascript:alert(1)' where id = d_del3; d_txt := d_txt || 'js-url-accepted ';
    exception when check_violation then null; end;
    begin update public.deliverables set gallery_url = 'ftp://example.com/x' where id = d_del3; d_txt := d_txt || 'ftp-url-accepted ';
    exception when check_violation then null; end;
    update public.deliverables set gallery_url = 'https://example.com/g/1', visible_to_client = false where id = d_del3;
    if (select gallery_url from public.deliverables where id = d_del3) is distinct from 'https://example.com/g/1' then d_txt := d_txt || 'https-url-rejected '; end if;
    begin update public.deliverables set assigned_to = d_gone where id = d_del3; d_txt := d_txt || 'inactive-assignee ';
    exception when others then if sqlerrm <> 'assignee not found' then d_txt := d_txt || 'inactive(' || sqlerrm || ') '; end if; end;
    begin update public.deliverables set assigned_to = gen_random_uuid() where id = d_del3; d_txt := d_txt || 'unknown-assignee ';
    exception when others then if sqlerrm <> 'assignee not found' then d_txt := d_txt || 'unknown(' || sqlerrm || ') '; end if; end;
    reset role;
    insert into public.studios (name, slug, whatsapp) values ('Foreign Post', 'foreign-post-zz', '+919800000000') returning id into d_fstudio;
    insert into public.team_members (studio_id, name, member_type) values (d_fstudio, 'Foreign Person', 'in_house') returning id into d_foreign;
    perform set_config('request.jwt.claims', json_build_object('sub', v_owner, 'role', 'authenticated')::text, true);
    set local role authenticated;
    begin update public.deliverables set assigned_to = d_foreign where id = d_del3; d_txt := d_txt || 'foreign-assignee ';
    exception when others then if sqlerrm <> 'assignee not found' then d_txt := d_txt || 'foreign(' || sqlerrm || ') '; end if; end;
    begin insert into public.client_requests (studio_id, project_id, category, description, source) values (v_studio, d_pa, 'other', 'x', 'portal');
      d_txt := d_txt || 'source-writable ';
    exception when insufficient_privilege then null; end;
    begin insert into public.client_requests (studio_id, project_id, category, description) values (v_studio, d_pa, 'weird', 'x');
      d_txt := d_txt || 'weird-category ';
    exception when check_violation then null; end;
    begin insert into public.footage_logs (studio_id, event_id, label) values (v_studio, d_ev, 'x'); d_txt := d_txt || 'footage-insert ';
    exception when insufficient_privilege then null; end;
    begin delete from public.footage_logs where id = d_f1; d_txt := d_txt || 'footage-delete ';
    exception when insufficient_privilege then null; end;
    if d_txt = '' then v_out := v_out || 'PASS 20b  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 20b owner/manager rules: ' || d_txt || E'\n'; end if;

    -- 20c. an unlinked crew login sees none of it
    reset role;
    update public.team_members set user_id = null where user_id = v_crew;   -- earlier sections linked a roster row; linking is not a client action
    perform set_config('request.jwt.claims', json_build_object('sub', v_crew, 'role', 'authenticated')::text, true);
    set local role authenticated;
    select format('%s/%s/%s', (select count(*) from public.deliverables), (select count(*) from public.client_requests), (select count(*) from public.footage_logs)) into d_txt;
    if d_txt <> '0/0/0' then d_txt := 'unlinked-sees(' || d_txt || ')'; else d_txt := ''; end if;
    if d_txt = '' then v_out := v_out || 'PASS 20c  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 20c unlinked crew: ' || d_txt || E'\n'; end if;

    -- 20d. a linked crew login sees only its own rows and cannot write directly
    reset role;
    update public.team_members set user_id = v_crew where id = d_me;
    perform set_config('request.jwt.claims', json_build_object('sub', v_crew, 'role', 'authenticated')::text, true);
    set local role authenticated;
    d_txt := '';
    if (select count(*) from public.deliverables) <> 1 or not exists (select 1 from public.deliverables where id = d_del1) then d_txt := d_txt || 'deliverables '; end if;
    if (select count(*) from public.client_requests) <> 1 or not exists (select 1 from public.client_requests where id = d_r1) then d_txt := d_txt || 'requests '; end if;
    if (select count(*) from public.footage_logs) <> 1 or not exists (select 1 from public.footage_logs where id = d_f1) then d_txt := d_txt || 'footage '; end if;
    update public.deliverables set name = 'hacked' where id = d_del1;  get diagnostics d_n = row_count;
    if d_n <> 0 then d_txt := d_txt || 'direct-update-deliverable '; end if;
    delete from public.deliverables where id = d_del1;  get diagnostics d_n = row_count;
    if d_n <> 0 then d_txt := d_txt || 'direct-delete-deliverable '; end if;
    begin insert into public.deliverables (studio_id, project_id, name) values (v_studio, d_pa, 'crew made'); d_txt := d_txt || 'direct-insert-deliverable ';
    exception when insufficient_privilege then null; end;
    update public.client_requests set description = 'hacked' where id = d_r1;  get diagnostics d_n = row_count;
    if d_n <> 0 then d_txt := d_txt || 'direct-update-request '; end if;
    begin insert into public.client_requests (studio_id, project_id, category, description) values (v_studio, d_pa, 'other', 'crew made'); d_txt := d_txt || 'direct-insert-request ';
    exception when insufficient_privilege then null; end;
    update public.footage_logs set remark = 'hacked' where id = d_f1;  get diagnostics d_n = row_count;
    if d_n <> 0 then d_txt := d_txt || 'direct-update-footage '; end if;
    begin update public.deliverables set completed_at = now() where id = d_del1; d_txt := d_txt || 'completed_at-grant ';
    exception when insufficient_privilege then null; end;
    -- no money, no other studio data on these paths
    if (select count(*) from public.payments) + (select count(*) from public.expenses) + (select count(*) from public.event_crew_private) <> 0 then d_txt := d_txt || 'money-visible '; end if;
    if d_txt = '' then v_out := v_out || 'PASS 20d  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 20d linked crew scope: ' || d_txt || E'\n'; end if;

    -- 20e. crew's narrow RPCs: own rows only
    d_txt := '';
    perform public.set_my_deliverable_status(d_del1, 'in_progress');
    if (select status from public.deliverables where id = d_del1) <> 'in_progress' then d_txt := d_txt || 'own-status-not-set '; end if;
    begin perform public.set_my_deliverable_status(d_del2, 'done'); d_txt := d_txt || 'other-status-set ';
    exception when others then if sqlerrm <> 'deliverable not found' then d_txt := d_txt || 'other(' || sqlerrm || ') '; end if; end;
    begin perform public.set_my_deliverable_status(d_del3, 'done'); d_txt := d_txt || 'unassigned-status-set ';
    exception when others then if sqlerrm <> 'deliverable not found' then d_txt := d_txt || 'unassigned(' || sqlerrm || ') '; end if; end;
    perform public.record_footage(d_f1, '  SSD 1 ', ' 2 cards ', true);
    if (select format('%s|%s|%s', storage_location, remark, recorded) from public.footage_logs where id = d_f1) <> 'SSD 1|2 cards|t' then d_txt := d_txt || 'own-footage '; end if;
    begin perform public.record_footage(d_f2, 'SSD 9', null, true); d_txt := d_txt || 'other-footage-set ';
    exception when others then if sqlerrm <> 'footage slot not found' then d_txt := d_txt || 'otherf(' || sqlerrm || ') '; end if; end;
    begin perform public.record_footage(d_f1, repeat('x', 121), null, true); d_txt := d_txt || 'long-location ';
    exception when others then if sqlerrm <> 'storage location is too long' then d_txt := d_txt || 'long(' || sqlerrm || ') '; end if; end;
    perform public.resolve_client_request(d_r1, true);
    if (select status from public.client_requests where id = d_r1) <> 'done' or (select completed_at from public.client_requests where id = d_r1) is null then d_txt := d_txt || 'own-resolve '; end if;
    begin perform public.resolve_client_request(d_r1, false); d_txt := d_txt || 'crew-reopen ';
    exception when others then if sqlerrm <> 'only the studio can reopen a request' then d_txt := d_txt || 'reopen(' || sqlerrm || ') '; end if; end;
    begin perform public.resolve_client_request(d_r2, true); d_txt := d_txt || 'other-resolve ';
    exception when others then if sqlerrm <> 'request not found' then d_txt := d_txt || 'otherr(' || sqlerrm || ') '; end if; end;
    begin perform public.resolve_client_request(d_r3, true); d_txt := d_txt || 'unassigned-resolve ';
    exception when others then if sqlerrm <> 'request not found' then d_txt := d_txt || 'unass(' || sqlerrm || ') '; end if; end;
    -- crew stats are RLS-scoped: only the one deliverable of theirs
    select total into d_n from public.deliverable_stats('active');
    if d_n <> 1 then d_txt := d_txt || 'crew-stats(' || d_n || ') '; end if;
    if d_txt = '' then v_out := v_out || 'PASS 20e  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 20e crew RPCs: ' || d_txt || E'\n'; end if;

    -- 20f. owner can reopen; overdue rule in the stats (due today is not overdue, done never is)
    reset role;
    perform set_config('request.jwt.claims', json_build_object('sub', v_owner, 'role', 'authenticated')::text, true);
    set local role authenticated;
    d_txt := '';
    perform public.resolve_client_request(d_r1, false);
    if (select status from public.client_requests where id = d_r1) <> 'pending' or (select completed_at from public.client_requests where id = d_r1) is not null then d_txt := d_txt || 'owner-reopen '; end if;
    update public.deliverables set status = 'not_started', due_date = d_today where id = d_del3;
    select overdue into d_o0 from public.deliverable_stats('active');
    update public.deliverables set due_date = d_today - 1 where id = d_del3;
    select overdue into d_n from public.deliverable_stats('active');
    if d_n <> d_o0 + 1 then d_txt := d_txt || 'yesterday-not-overdue(' || d_o0 || '->' || d_n || ') '; end if;
    update public.deliverables set due_date = d_today + 1 where id = d_del3;
    select overdue into d_n from public.deliverable_stats('active');
    if d_n <> d_o0 then d_txt := d_txt || 'tomorrow-overdue '; end if;
    update public.deliverables set due_date = d_today - 1, status = 'done' where id = d_del3;
    select overdue into d_n from public.deliverable_stats('active');
    if d_n <> d_o0 then d_txt := d_txt || 'done-overdue '; end if;
    update public.deliverables set due_date = null, status = 'not_started' where id = d_del3;
    select overdue into d_n from public.deliverable_stats('active');
    if d_n <> d_o0 then d_txt := d_txt || 'no-date-overdue '; end if;
    select total - (not_started + in_progress + review + done) into d_n from public.deliverable_stats('active');
    if d_n <> 0 then d_txt := d_txt || 'tiles-dont-add-up '; end if;
    select total into d_n2 from public.deliverable_stats('active');
    select total into d_n from public.deliverable_stats('completed');
    update public.projects set status = 'completed' where id = d_pa;
    if (select total from public.deliverable_stats('active')) <> d_n2 - 3 then d_txt := d_txt || 'completed-still-counted '; end if;
    if (select total from public.deliverable_stats('completed')) <> d_n then d_txt := d_txt || 'include-completed '; end if;
    update public.projects set status = 'archived' where id = d_pa;
    if (select total from public.deliverable_stats('completed')) <> d_n - 3 then d_txt := d_txt || 'archived-in-completed '; end if;
    if (select total from public.deliverable_stats('all')) < d_n then d_txt := d_txt || 'all-misses-archived '; end if;
    select total into d_n2 from public.deliverable_stats('all');
    update public.projects set status = 'cancelled' where id = d_pa;
    if (select total from public.deliverable_stats('all')) <> d_n2 then d_txt := d_txt || 'all-misses-cancelled '; end if;
    update public.projects set status = 'active' where id = d_pa;
    if d_txt = '' then v_out := v_out || 'PASS 20f  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 20f reopen and overdue stats: ' || d_txt || E'\n'; end if;

    -- 20g. the portal (server-only since Day 11): submit_portal_request outcomes and the hidden-deliverable rule in get_portal
    d_txt := '';
    select portal_token into d_tok from public.project_private where project_id = d_pa;
    select count(*) into d_n from public.client_requests where project_id = d_pa;
    reset role;
    set local role service_role;
    perform set_config('request.jwt.claims', '', true);
    if public.submit_portal_request(d_tok, 'photos', 'Please add the haldi photos', 'k20g') <> 'sent' then d_txt := d_txt || 'valid-token '; end if;
    perform public.submit_portal_request(d_tok, 'banana', 'Unknown category', 'k20g');
    if public.submit_portal_request(repeat('0', 32), 'photos', 'x', 'k20g') <> 'not_found' then d_txt := d_txt || 'bad-token-accepted '; end if;
    if public.submit_portal_request(d_tok, 'photos', '   ', 'k20g') <> 'invalid' then d_txt := d_txt || 'blank-accepted '; end if;
    d_js := public.get_portal(d_tok, 'k20g');
    if d_js is null then d_txt := d_txt || 'portal-null '; end if;
    if not exists (select 1 from jsonb_array_elements(d_js -> 'deliverables') x where x ->> 'name' = 'D one') then d_txt := d_txt || 'visible-missing '; end if;
    reset role;
    update public.deliverables set visible_to_client = false where id = d_del1;
    set local role service_role;
    d_js := public.get_portal(d_tok, 'k20g');
    if exists (select 1 from jsonb_array_elements(d_js -> 'deliverables') x where x ->> 'name' = 'D one') then d_txt := d_txt || 'hidden-shown '; end if;
    if exists (select 1 from jsonb_array_elements(d_js -> 'deliverables') x where x ->> 'name' = 'D three') then d_txt := d_txt || 'hidden-three-shown '; end if;  -- D three was hidden in 20b
    reset role;
    select count(*) into d_n2 from public.client_requests where project_id = d_pa;
    if d_n2 <> d_n + 2 then d_txt := d_txt || 'rows(' || d_n || '->' || d_n2 || ') '; end if;
    if (select count(*) from public.client_requests where project_id = d_pa and source = 'portal' and category = 'photos' and description = 'Please add the haldi photos') <> 1 then d_txt := d_txt || 'photos-row '; end if;
    if (select count(*) from public.client_requests where project_id = d_pa and source = 'portal' and category = 'other' and description = 'Unknown category') <> 1 then d_txt := d_txt || 'unknown-not-other '; end if;
    if d_txt = '' then v_out := v_out || 'PASS 20g  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 20g portal: ' || d_txt || E'\n'; end if;

    -- 20h. function hygiene: no anon/public execute, search_path pinned
    d_txt := '';
    select string_agg(p.proname, ', ') into d_txt
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public'
       and p.proname = any (array['current_team_member_id', 'set_my_deliverable_status', 'record_footage', 'resolve_client_request',
                                  'deliverable_stats', 'deliverables_guard', 'client_requests_guard', 'footage_logs_touch', 'event_crew_footage_sync'])
       and (has_function_privilege('anon', p.oid, 'execute')
            or exists (select 1 from aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a where a.grantee = 0));
    if d_txt is not null then d_txt := 'anon/public can execute: ' || d_txt || ' '; else d_txt := ''; end if;
    select string_agg(p.proname, ', ') into d_txt_fn
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public'
       and p.proname = any (array['current_team_member_id', 'set_my_deliverable_status', 'record_footage', 'resolve_client_request',
                                  'deliverable_stats', 'deliverables_guard', 'client_requests_guard', 'footage_logs_touch', 'event_crew_footage_sync'])
       and not exists (select 1 from unnest(coalesce(p.proconfig, '{}'::text[])) c where c like 'search_path=%');
    if d_txt_fn is not null then d_txt := d_txt || 'search_path not set: ' || d_txt_fn; end if;
    if d_txt = '' then v_out := v_out || 'PASS 20h  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 20h function hygiene: ' || d_txt || E'\n'; end if;

    -- 20i. owner/manager keep full access; policies replaced (no members_all left on the three tables)
    d_txt := '';
    select string_agg(tablename, ', ') into d_txt_fn from pg_policies
     where schemaname = 'public' and tablename in ('deliverables', 'footage_logs', 'client_requests') and policyname = 'members_all';
    if d_txt_fn is not null then d_txt := d_txt || 'members_all-left-on: ' || d_txt_fn; end if;
    if d_txt = '' then v_out := v_out || 'PASS 20i  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 20i policies: ' || d_txt || E'\n'; end if;
    reset role;
  end;

  -- ---------- 21. day 11: client portal (server-only RPCs) -------------
  declare
    p_a uuid; p_b uuid; p_c uuid; p_ev uuid; p_tok text; p_tokb text; p_tokc text; p_new text;
    p_pay1 uuid; p_pay2 uuid; p_pay3 uuid; p_rc uuid;
    p_txt text; p_js jsonb; p_s text; p_i int; p_n int; p_cnt int;
  begin
    reset role;
    perform set_config('request.jwt.claims', json_build_object('sub', v_owner, 'role', 'authenticated')::text, true);
    set local role authenticated;
    p_a := public.create_project(v_studio, '{"name":"Portal A"}', '{"name":"Portal Client"}',
             jsonb_build_array(jsonb_build_object('name','Portal Event','date',date '2027-08-01','venue','Hall 1')));
    p_b := public.create_project(v_studio, '{"name":"Portal B"}', '{"name":"Portal Client B"}', '[]'::jsonb);
    p_c := public.create_project(v_studio, '{"name":"Portal C"}', '{"name":"Portal Client C"}', '[]'::jsonb);
    update public.project_private set total_amount = 100000 where project_id = p_a;
    insert into public.deliverables (studio_id, project_id, name, gallery_url, visible_to_client) values (v_studio, p_a, 'Vis album', 'https://example.com/g', true);
    insert into public.deliverables (studio_id, project_id, name, visible_to_client) values (v_studio, p_a, 'Hidden cut', false);
    insert into public.client_requests (studio_id, project_id, category, description) values (v_studio, p_a, 'other', 'studio-only note');
    reset role;
    insert into public.payments (studio_id, project_id, name, amount, due_date, sort_order) values (v_studio, p_a, 'Advance', 50000, date '2027-01-01', 1) returning id into p_pay1;
    insert into public.payments (studio_id, project_id, name, amount, due_date, sort_order) values (v_studio, p_a, 'Middle', 30000, date '2027-06-01', 2) returning id into p_pay2;
    insert into public.payments (studio_id, project_id, name, amount, due_date, sort_order, status) values (v_studio, p_a, 'Waived one', 9999, date '2027-06-02', 3, 'waived') returning id into p_pay3;
    select portal_token into p_tok from public.project_private where project_id = p_a;
    select portal_token into p_tokb from public.project_private where project_id = p_b;
    select portal_token into p_tokc from public.project_private where project_id = p_c;
    perform set_config('request.jwt.claims', json_build_object('sub', v_owner, 'role', 'authenticated')::text, true);
    set local role authenticated;
    perform public.record_receipt(p_pay1, 20000, public.today_ist(), 'upi', 'r1', 'rpc-test-portal-1');
    perform public.record_receipt(p_pay2, 10000, public.today_ist(), 'cash', null, 'rpc-test-portal-2');
    select id into p_rc from public.payment_receipts where payment_id = p_pay2 and voided_at is null;
    perform public.void_receipt(p_rc, 'wrong entry');
    reset role;
    set local role service_role;

    -- 21a. exact shape: no crew, no project status, no studio ids; payments ignore voided and waived
    p_txt := '';
    p_js := public.get_portal(p_tok, 'k21a');
    if (select string_agg(k, ',' order by k) from jsonb_object_keys(p_js) k) <> 'client_name,deliverables,events,payments,project,requests,studio,today' then p_txt := p_txt || 'top-keys:' || (select string_agg(k, ',' order by k) from jsonb_object_keys(p_js) k) || ' '; end if;
    if (select string_agg(k, ',' order by k) from jsonb_object_keys(p_js -> 'project') k) <> 'balance,name,total_amount' then p_txt := p_txt || 'project-keys '; end if;
    if (select string_agg(k, ',' order by k) from jsonb_object_keys(p_js -> 'studio') k) <> 'email,logo_url,name,upi_id,upi_payee_name,whatsapp' then p_txt := p_txt || 'studio-keys '; end if;
    if (select string_agg(k, ',' order by k) from jsonb_object_keys(p_js -> 'events' -> 0) k) <> 'city,date,end_time,name,start_time,venue' then p_txt := p_txt || 'event-keys '; end if;
    if p_js::text ~* '"crew"|"phone"|"rate"|team_member|studio_id|project_id|"notes"|expense|payout|profit|void|reference|"method"' then p_txt := p_txt || 'leak:' || substr(p_js::text, 1, 80) || ' '; end if;
    if (p_js #>> '{project,balance}')::numeric <> 60000 then p_txt := p_txt || 'balance=' || (p_js #>> '{project,balance}') || ' '; end if;
    if jsonb_array_length(p_js -> 'payments') <> 2 then p_txt := p_txt || 'payments-count '; end if;
    if (p_js #>> '{payments,0,paid_amount}')::numeric <> 20000 or (p_js #>> '{payments,1,paid_amount}')::numeric <> 0 then p_txt := p_txt || 'paid-amounts '; end if;
    if p_js ->> 'today' <> public.today_ist()::text then p_txt := p_txt || 'today '; end if;
    if p_txt = '' then v_out := v_out || 'PASS 21a  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 21a portal shape: ' || p_txt || E'\n'; end if;

    -- 21b. deliverables: hidden never shown, gallery link kept (http only)
    p_txt := '';
    if jsonb_array_length(p_js -> 'deliverables') <> 1 or p_js #>> '{deliverables,0,name}' <> 'Vis album' then p_txt := p_txt || 'deliverables '; end if;
    if p_js #>> '{deliverables,0,gallery_url}' <> 'https://example.com/g' then p_txt := p_txt || 'gallery '; end if;
    if p_js::text like '%Hidden cut%' then p_txt := p_txt || 'hidden-leak '; end if;
    if p_txt = '' then v_out := v_out || 'PASS 21b  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 21b deliverables: ' || p_txt || E'\n'; end if;

    -- 21c. requests: only portal-sourced rows (studio-logged notes stay private)
    p_txt := '';
    if jsonb_array_length(p_js -> 'requests') <> 0 or p_js::text like '%studio-only note%' then p_txt := p_txt || 'studio-request-shown '; end if;
    if public.submit_portal_request(p_tok, 'photos', 'More haldi please', 'k21c') <> 'sent' then p_txt := p_txt || 'not-sent '; end if;
    if jsonb_array_length(public.get_portal(p_tok, 'k21c') -> 'requests') <> 1 then p_txt := p_txt || 'request-missing '; end if;
    if p_txt = '' then v_out := v_out || 'PASS 21c  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 21c requests: ' || p_txt || E'\n'; end if;

    -- 21d. unknown, malformed, empty, null, disabled, rotated and cancelled tokens are all the same null
    p_txt := '';
    if public.get_portal(repeat('0', 32), 'k21d') is not null then p_txt := p_txt || 'unknown '; end if;
    if public.get_portal('nope', 'k21d') is not null then p_txt := p_txt || 'malformed '; end if;
    if public.get_portal('', 'k21d') is not null then p_txt := p_txt || 'empty '; end if;
    if public.get_portal(null, 'k21d') is not null then p_txt := p_txt || 'null '; end if;
    reset role;
    perform set_config('request.jwt.claims', json_build_object('sub', v_owner, 'role', 'authenticated')::text, true);
    set local role authenticated;
    update public.project_private set portal_enabled = false where project_id = p_a;
    reset role; set local role service_role;
    if public.get_portal(p_tok, 'k21d') is not null then p_txt := p_txt || 'disabled-open '; end if;
    if public.submit_portal_request(p_tok, 'photos', 'x', 'k21d') <> 'not_found' then p_txt := p_txt || 'disabled-submit '; end if;
    reset role;
    perform set_config('request.jwt.claims', json_build_object('sub', v_owner, 'role', 'authenticated')::text, true);
    set local role authenticated;
    update public.project_private set portal_enabled = true where project_id = p_a;
    p_new := public.rotate_portal_token(p_a);
    reset role; set local role service_role;
    if p_new !~ '^[0-9a-f]{32}$' or p_new = p_tok then p_txt := p_txt || 'new-token-shape '; end if;
    if public.get_portal(p_tok, 'k21d') is not null then p_txt := p_txt || 'old-token-works '; end if;
    if public.get_portal(p_new, 'k21d') is null then p_txt := p_txt || 'new-token-dead '; end if;
    reset role;
    update public.projects set status = 'cancelled' where id = p_a;
    set local role service_role;
    if public.get_portal(p_new, 'k21d') is not null then p_txt := p_txt || 'cancelled-open '; end if;
    reset role;
    update public.projects set status = 'active' where id = p_a;
    p_tok := p_new;
    if p_txt = '' then v_out := v_out || 'PASS 21d  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 21d bad tokens: ' || p_txt || E'\n'; end if;

    -- 21e. rotate and the enabled switch: owner/manager only
    p_txt := '';
    perform set_config('request.jwt.claims', json_build_object('sub', v_crew, 'role', 'authenticated')::text, true);
    set local role authenticated;
    begin perform public.rotate_portal_token(p_a); p_txt := p_txt || 'crew-rotated ';
    exception when others then if sqlerrm <> 'project not found' then p_txt := p_txt || 'crew(' || sqlerrm || ') '; end if; end;
    update public.project_private set portal_enabled = false where project_id = p_a;
    reset role;
    if not (select portal_enabled from public.project_private where project_id = p_a) then p_txt := p_txt || 'crew-disabled '; end if;
    set local role anon;
    perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
    begin perform public.rotate_portal_token(p_a); p_txt := p_txt || 'anon-rotated ';
    exception when insufficient_privilege then null; when others then p_txt := p_txt || 'anon(' || sqlerrm || ') '; end;
    reset role;
    if p_txt = '' then v_out := v_out || 'PASS 21e  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 21e rotate/enable access: ' || p_txt || E'\n'; end if;

    -- 21f. server-only: anon and authenticated cannot run either function; anon reads no table directly
    p_txt := '';
    foreach p_s in array array['public.get_portal(text,text)', 'public.submit_portal_request(text,text,text,text)', 'public._portal_allow(text,text,text)'] loop
      if has_function_privilege('anon', p_s, 'execute') then p_txt := p_txt || 'anon-exec:' || p_s || ' '; end if;
      if has_function_privilege('authenticated', p_s, 'execute') then p_txt := p_txt || 'auth-exec:' || p_s || ' '; end if;
      if not has_function_privilege('service_role', p_s, 'execute') then p_txt := p_txt || 'service-lost:' || p_s || ' '; end if;
      if exists (select 1 from pg_proc p, aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
                  where p.oid = p_s::regprocedure and a.grantee = 0) then p_txt := p_txt || 'public-exec:' || p_s || ' '; end if;
    end loop;
    foreach p_s in array array['public.project_private', 'public.projects', 'public.payments', 'public.payment_receipts', 'public.deliverables', 'public.client_requests', 'public.portal_rate_limits', 'public.studios', 'public.events'] loop
      if has_table_privilege('anon', p_s, 'select') then p_txt := p_txt || 'anon-select:' || p_s || ' '; end if;
    end loop;
    if has_table_privilege('authenticated', 'public.portal_rate_limits', 'select') or has_table_privilege('authenticated', 'public.portal_rate_limits', 'insert') then p_txt := p_txt || 'auth-limits-table '; end if;
    set local role anon;
    begin perform public.get_portal(p_tok, 'x'); p_txt := p_txt || 'anon-called '; exception when insufficient_privilege then null; when others then p_txt := p_txt || 'anon-err(' || sqlerrm || ') '; end;
    begin perform public.submit_portal_request(p_tok, 'photos', 'x', 'x'); p_txt := p_txt || 'anon-submitted '; exception when insufficient_privilege then null; when others then p_txt := p_txt || 'anon-err2(' || sqlerrm || ') '; end;
    reset role;
    if p_txt = '' then v_out := v_out || 'PASS 21f  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 21f server-only: ' || p_txt || E'\n'; end if;

    -- 21g. submit outcomes
    p_txt := '';
    set local role service_role;
    if public.submit_portal_request(p_tokb, 'banana', 'Unknown category', 'k21g') <> 'sent' then p_txt := p_txt || 'sent '; end if;
    if public.submit_portal_request(repeat('0', 32), 'photos', 'x', 'k21g') <> 'not_found' then p_txt := p_txt || 'bad-token '; end if;
    if public.submit_portal_request(p_tokb, 'photos', '   ', 'k21g') <> 'invalid' then p_txt := p_txt || 'blank '; end if;
    if public.submit_portal_request(p_tokb, 'photos', repeat('a', 1001), 'k21g') <> 'invalid' then p_txt := p_txt || 'too-long '; end if;
    if public.submit_portal_request(p_tokb, 'photos', repeat('a', 1000), 'k21g') <> 'sent' then p_txt := p_txt || 'exactly-1000 '; end if;
    reset role;
    if (select count(*) from public.client_requests where project_id = p_b and source = 'portal' and category = 'other' and description = 'Unknown category') <> 1 then p_txt := p_txt || 'not-other '; end if;
    insert into public.client_requests (studio_id, project_id, category, description, source)
      select v_studio, p_c, 'other', 'open ' || g, 'portal' from generate_series(1, 20) g;
    set local role service_role;
    if public.submit_portal_request(p_tokc, 'other', 'one too many', 'k21g') <> 'too_many_open' then p_txt := p_txt || 'open-cap '; end if;
    reset role;
    if p_txt = '' then v_out := v_out || 'PASS 21g  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 21g submit outcomes: ' || p_txt || E'\n'; end if;

    -- 21h. rate limits: per key (read 120, submit 10) and per token (submit 10 a day); raw tokens never stored
    p_txt := '';
    set local role service_role;
    for p_i in 1..120 loop perform public.get_portal(repeat('1', 32), 'k21h'); end loop;
    if public.get_portal(repeat('1', 32), 'k21h') ->> 'rate_limited' is distinct from 'true' then p_txt := p_txt || 'read-121st '; end if;
    if public.get_portal(repeat('1', 32), 'k21h-other') is not null then p_txt := p_txt || 'other-key-blocked '; end if;
    for p_i in 1..10 loop
      if public.submit_portal_request(repeat('2', 32), 'photos', 'x', 'k21s') <> 'not_found' then p_txt := p_txt || 'submit-early(' || p_i || ') '; exit; end if;
    end loop;
    if public.submit_portal_request(repeat('2', 32), 'photos', 'x', 'k21s') <> 'rate_limited' then p_txt := p_txt || 'submit-11th '; end if;
    p_n := 0;
    for p_i in 1..12 loop
      if public.submit_portal_request(p_tokb, 'other', 'token limit ' || p_i, null) = 'rate_limited' then p_n := p_n + 1; end if;
    end loop;
    if p_n < 1 then p_txt := p_txt || 'token-limit-off '; end if;
    reset role;
    if exists (select 1 from public.portal_rate_limits where token_hash = p_tok or token_hash = p_tokb or key_hash like '%.%.%') then p_txt := p_txt || 'raw-token-stored '; end if;
    if p_txt = '' then v_out := v_out || 'PASS 21h  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 21h rate limits: ' || p_txt || E'\n'; end if;

    -- 21i. old log rows are purged on about 1% of calls (not every call)
    p_txt := '';
    insert into public.portal_rate_limits (kind, key_hash, token_hash, created_at) values ('read', 'old-key', 'old-hash', now() - interval '3 days');
    set local role service_role;
    perform public.get_portal(repeat('3', 32), 'k21i');
    reset role;
    if not exists (select 1 from public.portal_rate_limits where token_hash = 'old-hash') and random() < 0.5 then null; end if;
    set local role service_role;
    for p_i in 1..1200 loop perform public.get_portal(repeat('1', 32), 'k21h'); end loop;   -- key is over its limit: no rows added
    reset role;
    if exists (select 1 from public.portal_rate_limits where token_hash = 'old-hash') then p_txt := p_txt || 'old-row-kept-after-1200-calls '; end if;
    if p_txt = '' then v_out := v_out || 'PASS 21i  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 21i purge: ' || p_txt || E'\n'; end if;

    reset role;
  end;

  -- ---------- 22. Day 12: demo wedding ---------------------------------------------------------
  declare
    d_own uuid := gen_random_uuid(); d_crew uuid := gen_random_uuid(); d_oth uuid := gen_random_uuid();
    d_s2 uuid; d_s3 uuid; d_s4 uuid;
    d_proj uuid; d_proj_again uuid; d_real uuid; d_quote uuid; d_tok text; d_ptok text;
    d_lead uuid; d_q3 uuid; d_ev uuid; d_slot uuid; d_member uuid;
    d_sig_demo text; d_sig_real text;
    d_txt text; d_js jsonb; d_n int; d_n2 int; d_t text;
    d_sig constant text := $sig$
      select concat_ws('|', q.status, q.accepted_via, q.accepted_name is not null, q.accepted_at is not null, q.accepted_by is null,
        l.status, l.client_id is not null, pr.status, pr.type, pr.client_id = q.client_id,
        (select sum(amount) = q.total from public.payments where project_id = pr.id),
        (select count(*) from public.payments where project_id = pr.id) = (select count(*) from public.payment_split_items where studio_id = q.studio_id),
        (select count(*) from public.events where project_id = pr.id) = (select count(*) from public.quote_events where quote_id = q.id),
        (select count(*) from public.event_crew ec join public.events e on e.id = ec.event_id where e.project_id = pr.id)
          = (select coalesce(sum(qty), 0) from public.quote_lines where quote_id = q.id and kind = 'crew'),
        (select count(*) from public.deliverables where project_id = pr.id) = (select count(*) from public.quote_lines where quote_id = q.id and kind = 'deliverable'))
      from public.quotes q join public.leads l on l.id = q.lead_id join public.projects pr on pr.quote_id = q.id where q.id = $1 $sig$;
  begin
    reset role;
    insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at) values
      (d_own,  '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'rpc-demo-own@example.invalid',  '{"full_name":"Demo Owner"}', now(), now()),
      (d_crew, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'rpc-demo-crew@example.invalid', '{"full_name":"Demo Crew"}',  now(), now()),
      (d_oth,  '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'rpc-demo-oth@example.invalid',  '{"full_name":"Demo Other"}', now(), now());
    perform set_config('request.jwt.claims', json_build_object('sub', d_own, 'role', 'authenticated')::text, true);
    set local role authenticated;
    d_s2 := public.create_studio('Demo Test A', 'rpc-demo-zz-a', '+919820012345', 'Jaipur');
    d_s3 := public.create_studio('Demo Test B', 'rpc-demo-zz-b', '+919820012345', 'Jaipur');
    reset role;
    insert into public.studio_members (studio_id, user_id, role) values (d_s2, d_crew, 'crew');
    perform set_config('request.jwt.claims', json_build_object('sub', d_oth, 'role', 'authenticated')::text, true);
    set local role authenticated;
    d_s4 := public.create_studio('Demo Test C', 'rpc-demo-zz-c', '+919820012345', 'Pune');
    reset role;

    -- 22a. crew and anon can't use the demo functions; demo_state of an empty studio
    d_txt := '';
    perform set_config('request.jwt.claims', json_build_object('sub', d_crew, 'role', 'authenticated')::text, true);
    set local role authenticated;
    begin perform public.load_demo_wedding(d_s2); d_txt := d_txt || 'crew-load '; exception when others then null; end;
    begin perform public.remove_demo_wedding(d_s2); d_txt := d_txt || 'crew-remove '; exception when others then null; end;
    begin perform public.demo_state(d_s2); d_txt := d_txt || 'crew-state '; exception when others then null; end;
    reset role;
    perform set_config('request.jwt.claims', json_build_object('sub', d_oth, 'role', 'authenticated')::text, true);
    set local role authenticated;
    begin perform public.load_demo_wedding(d_s2); d_txt := d_txt || 'other-studio-load '; exception when others then null; end;
    reset role;
    if has_function_privilege('anon', 'public.load_demo_wedding(uuid)', 'EXECUTE') or has_function_privilege('anon', 'public.remove_demo_wedding(uuid)', 'EXECUTE')
       or has_function_privilege('anon', 'public.demo_state(uuid)', 'EXECUTE') then d_txt := d_txt || 'anon-exec '; end if;
    if not (select prosecdef and proconfig @> array['search_path=""'] from pg_proc where oid = 'public.load_demo_wedding(uuid)'::regprocedure) then d_txt := d_txt || 'not-definer-fixed-path '; end if;
    perform set_config('request.jwt.claims', json_build_object('sub', d_own, 'role', 'authenticated')::text, true);
    set local role authenticated;
    if public.demo_state(d_s2) is distinct from '{"demo_project_id": null, "has_real_data": false}'::jsonb then d_txt := d_txt || 'state-empty:' || public.demo_state(d_s2)::text || ' '; end if;
    reset role;
    if d_txt = '' then v_out := v_out || 'PASS 22a  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 22a access: ' || d_txt || E'\n'; end if;

    -- 22b. load builds the whole sample, every row marked demo
    perform set_config('request.jwt.claims', json_build_object('sub', d_own, 'role', 'authenticated')::text, true);
    set local role authenticated;
    d_proj := public.load_demo_wedding(d_s2);
    reset role;
    d_txt := '';
    select count(*) into d_n from public.projects where studio_id = d_s2;
    if d_n <> 1 or not (select is_demo and name like '%(Demo)' from public.projects where id = d_proj) then d_txt := d_txt || 'project '; end if;
    if (select count(*) from public.leads where studio_id = d_s2 and is_demo) <> 2 or exists (select 1 from public.leads where studio_id = d_s2 and not is_demo) then d_txt := d_txt || 'leads '; end if;
    if (select count(*) from public.quotes where studio_id = d_s2 and is_demo) <> 1 or exists (select 1 from public.quotes where studio_id = d_s2 and not is_demo) then d_txt := d_txt || 'quote '; end if;
    if (select count(*) from public.clients where studio_id = d_s2 and is_demo) <> 1 or exists (select 1 from public.clients where studio_id = d_s2 and not is_demo) then d_txt := d_txt || 'client '; end if;
    if (select count(*) from public.team_members where studio_id = d_s2 and is_demo) <> 3 or exists (select 1 from public.team_members where studio_id = d_s2 and not is_demo) then d_txt := d_txt || 'crew '; end if;
    if (select count(*) from public.events where project_id = d_proj) <> 3 then d_txt := d_txt || 'events '; end if;
    if (select count(*) from public.event_crew ec join public.events e on e.id = ec.event_id where e.project_id = d_proj) <> 9
       or (select count(*) from public.event_crew ec join public.events e on e.id = ec.event_id where e.project_id = d_proj and ec.team_member_id is null) <> 4 then d_txt := d_txt || 'slots '; end if;
    if (select count(*) from public.deliverables where project_id = d_proj) <> 4 then d_txt := d_txt || 'deliverables '; end if;
    if (select count(*) from public.payments where project_id = d_proj) <> 3 or (select sum(amount) from public.payments where project_id = d_proj) <> 226000 then d_txt := d_txt || 'payments '; end if;
    if (select count(*) from public.payment_receipts where payment_id in (select id from public.payments where project_id = d_proj)) <> 1 then d_txt := d_txt || 'receipt '; end if;
    if (select count(*) from public.client_requests where project_id = d_proj and status = 'pending') <> 1 then d_txt := d_txt || 'request '; end if;
    if exists (select 1 from public.team_members where studio_id = d_s2 and phone is distinct from '+910000000000') or exists (select 1 from public.leads where studio_id = d_s2 and phone is distinct from '+910000000000') then d_txt := d_txt || 'real-phone '; end if;
    if d_txt = '' then v_out := v_out || 'PASS 22b  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 22b load: ' || d_txt || E'\n'; end if;

    -- 22c. the demo quote is left exactly as a real client accept leaves one
    perform set_config('request.jwt.claims', json_build_object('sub', d_own, 'role', 'authenticated')::text, true);
    set local role authenticated;
    insert into public.leads (studio_id, name, phone) values (d_s3, 'Parity Lead', '+919820012345') returning id into d_lead;
    insert into public.quotes (studio_id, lead_id, title) values (d_s3, d_lead, 'Parity wedding') returning id into d_q3;
    perform public.save_quote(d_q3,
      '{"title":"Parity wedding","valid_until":null,"notes":null,"terms":null,"subtotal":50000,"discount":0,"tax_percent":0,"tax_amount":0,"total":50000,"total_override":null}'::jsonb,
      jsonb_build_array(jsonb_build_object('key','e1','name','Wedding','date',public.today_ist() + 10,'start_time','09:00','end_time','15:00','venue',null,'city',null)),
      jsonb_build_array(
        jsonb_build_object('event_key','e1','kind','crew','ref_id',null,'description','Candid Photographer (full day)','qty',2,'day','full','unit_price',15000,'amount',30000),
        jsonb_build_object('kind','deliverable','ref_id',null,'description','Edited Photos','spec','500 photos','qty',1,'unit_price',20000,'amount',20000)));
    d_tok := public.send_quote(d_q3);
    reset role;
    perform public.accept_quote(d_tok, 'Parity Client', 50000);
    execute d_sig into d_sig_real using d_q3;
    execute d_sig into d_sig_demo using (select id from public.quotes where studio_id = d_s2);
    if d_sig_demo is not null and d_sig_demo = d_sig_real and d_sig_demo !~ '(^|[|])f([|]|$)' and d_sig_demo like 'accepted|client|t|t|t|won|t|active|wedding|%' then v_out := v_out || 'PASS 22c  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 22c accept parity: demo=' || coalesce(d_sig_demo, 'null') || ' real=' || coalesce(d_sig_real, 'null') || E'\n'; end if;

    -- 22d. the gate: a studio with a real lead or project refuses
    perform set_config('request.jwt.claims', json_build_object('sub', d_own, 'role', 'authenticated')::text, true);
    set local role authenticated;
    d_txt := '';
    begin perform public.load_demo_wedding(d_s3); d_txt := d_txt || 'loaded-over-real-data '; exception when others then if sqlstate <> '22023' then d_txt := d_txt || 'wrong-code:' || sqlstate || ' '; end if; end;
    reset role;
    if exists (select 1 from public.projects where studio_id = d_s3 and is_demo) or exists (select 1 from public.team_members where studio_id = d_s3) then d_txt := d_txt || 'rows-written '; end if;
    if d_txt = '' then v_out := v_out || 'PASS 22d  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 22d gate: ' || d_txt || E'\n'; end if;

    -- 22e. a second load changes nothing and returns the same project; one demo project per studio
    perform set_config('request.jwt.claims', json_build_object('sub', d_own, 'role', 'authenticated')::text, true);
    set local role authenticated;
    d_proj_again := public.load_demo_wedding(d_s2);
    reset role;
    d_txt := '';
    if d_proj_again is distinct from d_proj then d_txt := d_txt || 'new-id '; end if;
    if (select count(*) from public.team_members where studio_id = d_s2) <> 3 or (select count(*) from public.leads where studio_id = d_s2) <> 2 then d_txt := d_txt || 'duplicated '; end if;
    begin
      insert into public.projects (studio_id, client_id, name, is_demo) values (d_s2, (select id from public.clients where studio_id = d_s2 limit 1), 'second demo', true);
      d_txt := d_txt || 'second-demo-allowed ';
    exception when unique_violation then null; end;
    if d_txt = '' then v_out := v_out || 'PASS 22e  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 22e idempotent: ' || d_txt || E'\n'; end if;

    -- 22f. nobody can set or change the demo marker from the app
    d_txt := '';
    perform set_config('request.jwt.claims', json_build_object('sub', d_own, 'role', 'authenticated')::text, true);
    set local role authenticated;
    begin insert into public.leads (studio_id, name, is_demo) values (d_s3, 'sneaky', true); d_txt := d_txt || 'insert-lead '; exception when others then if sqlstate <> '42501' then d_txt := d_txt || 'lead-code:' || sqlstate || ' '; end if; end;
    begin insert into public.clients (studio_id, name, is_demo) values (d_s3, 'sneaky', true); d_txt := d_txt || 'insert-client '; exception when others then if sqlstate <> '42501' then d_txt := d_txt || 'client-code:' || sqlstate || ' '; end if; end;
    begin update public.leads set is_demo = true where id = d_lead; if found then d_txt := d_txt || 'mark-real-lead '; end if; exception when others then null; end;
    begin update public.leads set is_demo = false where studio_id = d_s2 and is_demo; if found then d_txt := d_txt || 'unmark-demo-lead '; end if; exception when others then null; end;
    begin update public.clients set is_demo = false where studio_id = d_s2; if found then d_txt := d_txt || 'unmark-client '; end if; exception when others then null; end;
    begin update public.quotes set is_demo = false where studio_id = d_s2; if found then d_txt := d_txt || 'unmark-quote '; end if; exception when others then null; end;
    begin update public.projects set is_demo = false where studio_id = d_s2; if found then d_txt := d_txt || 'unmark-project '; end if; exception when others then null; end;
    begin update public.team_members set is_demo = false where studio_id = d_s2; if found then d_txt := d_txt || 'unmark-crew '; end if; exception when others then null; end;
    begin insert into public.team_members (studio_id, name, is_demo) values (d_s3, 'sneaky', true); d_txt := d_txt || 'insert-crew '; exception when others then null; end;
    reset role;
    if (select count(*) from public.leads where studio_id = d_s2 and is_demo) <> 2 or (select is_demo from public.leads where id = d_lead) then d_txt := d_txt || 'state-changed '; end if;
    if d_txt = '' then v_out := v_out || 'PASS 22f  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 22f marker writable: ' || d_txt || E'\n'; end if;

    -- 22g. v_project_finance carries is_demo (regression: every other column unchanged for real projects)
    perform set_config('request.jwt.claims', json_build_object('sub', d_own, 'role', 'authenticated')::text, true);
    set local role authenticated;
    d_txt := '';
    if not exists (select 1 from public.v_project_finance where project_id = d_proj and is_demo and received = 113000 and balance_due = 113000 and overdue = 90400 and total_amount = 226000 and expenses = 0 and profit = 113000) then
      d_txt := d_txt || 'demo-row:' || coalesce((select format('%s/%s/%s/%s', is_demo, received, balance_due, overdue) from public.v_project_finance where project_id = d_proj), 'none') || ' ';
    end if;
    if exists (select 1 from public.v_project_finance where studio_id = d_s3 and is_demo) then d_txt := d_txt || 'real-marked-demo '; end if;
    select count(*) into d_n from public.v_project_finance where studio_id = d_s3 and not is_demo;
    if d_n <> 1 then d_txt := d_txt || 'real-row-missing '; end if;
    if (select string_agg(column_name, ',' order by ordinal_position) from information_schema.columns
         where table_schema = 'public' and table_name = 'v_project_finance') <>
       'project_id,studio_id,name,status,total_amount,received,balance_due,overdue,next_due_date,crew_payouts,expenses,profit,paid_out,is_demo' then d_txt := d_txt || 'columns '; end if;
    reset role;
    if d_txt = '' then v_out := v_out || 'PASS 22g  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 22g finance view: ' || d_txt || E'\n'; end if;

    -- 22h. demo links are off: the quote link and the portal; a real quote link still works
    d_txt := '';
    select public_token into d_tok from public.quotes where studio_id = d_s2;
    select public_token into d_t from public.quotes where id = d_q3;
    select portal_token into d_ptok from public.project_private where project_id = d_proj;
    set local role service_role;
    if public.get_public_quote(d_tok) is not null then d_txt := d_txt || 'demo-quote-link '; end if;
    if public.get_public_quote(d_t) is null then d_txt := d_txt || 'real-quote-link-broken '; end if;
    reset role;
    if (select portal_enabled from public.project_private where project_id = d_proj) then d_txt := d_txt || 'portal-on '; end if;
    set local role service_role;
    if public.get_portal(d_ptok, 'k22h') is not null then d_txt := d_txt || 'demo-portal-open '; end if;
    reset role;
    if d_txt = '' then v_out := v_out || 'PASS 22h  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 22h links: ' || d_txt || E'\n'; end if;

    -- 22i. crew see no demo money: payments, receipts, finance view, project_private, rates
    perform set_config('request.jwt.claims', json_build_object('sub', d_crew, 'role', 'authenticated')::text, true);
    set local role authenticated;
    d_txt := '';
    select count(*) into d_n from public.payments where studio_id = d_s2;                    if d_n <> 0 then d_txt := d_txt || 'payments:' || d_n || ' '; end if;
    select count(*) into d_n from public.payment_receipts where studio_id = d_s2;            if d_n <> 0 then d_txt := d_txt || 'receipts:' || d_n || ' '; end if;
    select count(*) into d_n from public.v_project_finance where studio_id = d_s2;           if d_n <> 0 then d_txt := d_txt || 'finance:' || d_n || ' '; end if;
    select count(*) into d_n from public.project_private where studio_id = d_s2;             if d_n <> 0 then d_txt := d_txt || 'private:' || d_n || ' '; end if;
    select count(*) into d_n from public.event_crew_private where studio_id = d_s2;          if d_n <> 0 then d_txt := d_txt || 'rates:' || d_n || ' '; end if;
    select count(*) into d_n from public.leads where studio_id = d_s2;                       if d_n <> 0 then d_txt := d_txt || 'leads:' || d_n || ' '; end if;
    select count(*) into d_n from public.quotes where studio_id = d_s2;                      if d_n <> 0 then d_txt := d_txt || 'quotes:' || d_n || ' '; end if;
    begin perform day_rate from public.team_members where studio_id = d_s2 limit 1; d_txt := d_txt || 'day_rate-readable '; exception when insufficient_privilege then null; end;
    begin perform phone from public.team_members where studio_id = d_s2 limit 1; d_txt := d_txt || 'phone-readable '; exception when insufficient_privilege then null; end;
    reset role;
    if d_txt = '' then v_out := v_out || 'PASS 22i  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 22i crew sees demo money: ' || d_txt || E'\n'; end if;

    -- 22j. another studio's owner can't remove this demo, and removing in their own studio touches nothing here
    d_txt := '';
    perform set_config('request.jwt.claims', json_build_object('sub', d_oth, 'role', 'authenticated')::text, true);
    set local role authenticated;
    begin perform public.remove_demo_wedding(d_s2); d_txt := d_txt || 'removed-other-studio '; exception when others then null; end;
    if (public.remove_demo_wedding(d_s4) ->> 'removed') <> 'false' then d_txt := d_txt || 'removed-flag '; end if;
    reset role;
    if not exists (select 1 from public.projects where id = d_proj) then d_txt := d_txt || 'demo-gone '; end if;
    if d_txt = '' then v_out := v_out || 'PASS 22j  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 22j cross-studio remove: ' || d_txt || E'\n'; end if;

    -- 22k. once a real project exists: load refuses, demo_state says so, and removal still works
    perform set_config('request.jwt.claims', json_build_object('sub', d_own, 'role', 'authenticated')::text, true);
    set local role authenticated;
    d_real := public.create_project(d_s2, '{"name":"Real Wedding","total_amount":100000}', '{"name":"Real Client"}');
    d_js := public.demo_state(d_s2);
    d_txt := '';
    if (d_js ->> 'has_real_data') <> 'true' or (d_js ->> 'demo_project_id')::uuid <> d_proj then d_txt := d_txt || 'state:' || d_js::text || ' '; end if;
    reset role;
    if d_txt = '' then v_out := v_out || 'PASS 22k  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 22k real project: ' || d_txt || E'\n'; end if;

    -- 22l. removal refuses while a demo crew member is assigned on a real project, then removes the demo cleanly
    d_txt := '';
    insert into public.events (studio_id, project_id, name, date) values (d_s2, d_real, 'Real Event', public.today_ist() + 30) returning id into d_ev;
    select id into d_member from public.team_members where studio_id = d_s2 and is_demo limit 1;
    insert into public.event_crew (studio_id, event_id, slot_label, team_member_id) values (d_s2, d_ev, 'Planted', d_member) returning id into d_slot;
    perform set_config('request.jwt.claims', json_build_object('sub', d_own, 'role', 'authenticated')::text, true);
    set local role authenticated;
    begin perform public.remove_demo_wedding(d_s2); d_txt := d_txt || 'removed-with-real-assignment '; exception when others then if sqlstate <> '22023' then d_txt := d_txt || 'code:' || sqlstate || ' '; end if; end;
    reset role;
    delete from public.event_crew where id = d_slot;
    select count(*) into d_n from public.payment_receipts where studio_id = d_s2;
    perform set_config('request.jwt.claims', json_build_object('sub', d_own, 'role', 'authenticated')::text, true);
    set local role authenticated;
    d_js := public.remove_demo_wedding(d_s2);
    reset role;
    if (d_js ->> 'removed') <> 'true' then d_txt := d_txt || 'flag '; end if;
    if exists (select 1 from public.projects where studio_id = d_s2 and is_demo) then d_txt := d_txt || 'project-left '; end if;
    if exists (select 1 from public.leads where studio_id = d_s2 and is_demo) or exists (select 1 from public.quotes where studio_id = d_s2 and is_demo)
       or exists (select 1 from public.clients where studio_id = d_s2 and is_demo) or exists (select 1 from public.team_members where studio_id = d_s2 and is_demo) then d_txt := d_txt || 'rows-left '; end if;
    select (select count(*) from public.payments where studio_id = d_s2) + (select count(*) from public.payment_receipts where studio_id = d_s2)
         + (select count(*) from public.deliverables where studio_id = d_s2) + (select count(*) from public.client_requests where studio_id = d_s2)
         + (select count(*) from public.quote_events where studio_id = d_s2) + (select count(*) from public.quote_lines where studio_id = d_s2)
         + (select count(*) from public.footage_logs where studio_id = d_s2) + (select count(*) from public.lead_events where studio_id = d_s2)
      into d_n2;
    if d_n2 <> 0 then d_txt := d_txt || 'children-left:' || d_n2 || ' '; end if;
    if (select count(*) from public.events where studio_id = d_s2) <> 1 or (select count(*) from public.projects where studio_id = d_s2 and not is_demo) <> 1 then d_txt := d_txt || 'real-touched '; end if;
    if not exists (select 1 from public.clients where studio_id = d_s2 and name = 'Real Client') then d_txt := d_txt || 'real-client-gone '; end if;
    if not exists (select 1 from public.projects where studio_id = d_s3 and not is_demo) or not exists (select 1 from public.leads where id = d_lead) then d_txt := d_txt || 'other-studio-touched '; end if;
    if d_txt = '' then v_out := v_out || 'PASS 22l  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 22l remove: ' || d_txt || E'\n'; end if;

    -- 22m. with real data in the studio, a fresh load is refused (the gate also holds after a removal)
    perform set_config('request.jwt.claims', json_build_object('sub', d_own, 'role', 'authenticated')::text, true);
    set local role authenticated;
    d_txt := '';
    begin perform public.load_demo_wedding(d_s2); d_txt := d_txt || 'loaded '; exception when others then null; end;
    reset role;
    if d_txt = '' then v_out := v_out || 'PASS 22m  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 22m gate after remove: ' || d_txt || E'\n'; end if;

    -- 22n. an empty studio can load, remove and load again (nothing is left behind to block it)
    perform set_config('request.jwt.claims', json_build_object('sub', d_oth, 'role', 'authenticated')::text, true);
    set local role authenticated;
    d_txt := '';
    perform public.load_demo_wedding(d_s4);
    perform public.remove_demo_wedding(d_s4);
    perform public.load_demo_wedding(d_s4);
    reset role;
    if (select count(*) from public.projects where studio_id = d_s4 and is_demo) <> 1 or (select count(*) from public.team_members where studio_id = d_s4) <> 3 then d_txt := d_txt || 'reload '; end if;
    if d_txt = '' then v_out := v_out || 'PASS 22n  ';
    else v_fail := v_fail + 1; v_out := v_out || E'FAIL 22n reload: ' || d_txt || E'\n'; end if;

    reset role;
  end;

  -- ---------- 23. Day 13: CSV import ---------------------------------------------------------
  declare
    i_own uuid := gen_random_uuid(); i_crew uuid := gen_random_uuid(); i_oth uuid := gen_random_uuid();
    i_s1 uuid; i_s2 uuid; i_js jsonb; i_b uuid; i_b2 uuid; i_b3 uuid; i_b4 uuid; i_txt text; i_n int; i_lead uuid; i_rows jsonb;
  begin
    reset role;
    insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at) values
      (i_own,  '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'rpc-imp-own@example.invalid',  '{"full_name":"Imp Owner"}', now(), now()),
      (i_crew, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'rpc-imp-crew@example.invalid', '{"full_name":"Imp Crew"}',  now(), now()),
      (i_oth,  '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'rpc-imp-oth@example.invalid',  '{"full_name":"Imp Other"}', now(), now());
    perform set_config('request.jwt.claims', json_build_object('sub', i_own, 'role', 'authenticated')::text, true);
    set local role authenticated;
    i_s1 := public.create_studio('Import Test A', 'rpc-imp-zz-a', '+919820012345', 'Jaipur');
    reset role;
    perform set_config('request.jwt.claims', json_build_object('sub', i_oth, 'role', 'authenticated')::text, true);
    set local role authenticated;
    i_s2 := public.create_studio('Import Test B', 'rpc-imp-zz-b', '+919820012345', 'Pune');
    reset role;
    insert into public.studio_members (studio_id, user_id, role) values (i_s1, i_crew, 'crew');

    -- 23a. access and grants
    i_txt := '';
    perform set_config('request.jwt.claims', json_build_object('sub', i_crew, 'role', 'authenticated')::text, true);
    set local role authenticated;
    begin perform public.import_leads(i_s1, 'x.csv', '[{"name":"Crew Try","phone":"+919820011111"}]'); i_txt := i_txt || 'crew-import '; exception when others then if sqlstate <> '42501' then i_txt := i_txt || 'crew-code:' || sqlstate || ' '; end if; end;
    if (select count(*) from public.import_batches) <> 0 or (select count(*) from public.import_batch_leads) <> 0 then i_txt := i_txt || 'crew-reads-tables '; end if;
    reset role;
    perform set_config('request.jwt.claims', json_build_object('sub', i_oth, 'role', 'authenticated')::text, true);
    set local role authenticated;
    begin perform public.import_leads(i_s1, 'x.csv', '[{"name":"Other Try","phone":"+919820011112"}]'); i_txt := i_txt || 'other-studio-import '; exception when others then null; end;
    reset role;
    if has_function_privilege('anon', 'public.import_leads(uuid,text,jsonb)', 'EXECUTE') or has_function_privilege('anon', 'public.undo_import(uuid)', 'EXECUTE') then i_txt := i_txt || 'anon-exec '; end if;
    if exists (select 1 from information_schema.role_table_grants where table_schema = 'public' and table_name in ('import_batches', 'import_batch_leads')
               and ((grantee = 'authenticated' and privilege_type <> 'SELECT') or grantee in ('anon', 'PUBLIC'))) then i_txt := i_txt || 'table-grants '; end if;
    if not (select bool_and(relrowsecurity) from pg_class where oid in ('public.import_batches'::regclass, 'public.import_batch_leads'::regclass)) then i_txt := i_txt || 'rls-off '; end if;
    if (select count(*) from pg_proc where oid in ('public.import_leads(uuid,text,jsonb)'::regprocedure, 'public.undo_import(uuid)'::regprocedure)
         and prosecdef and proconfig @> array['search_path=""']) <> 2 then i_txt := i_txt || 'definer-path '; end if;
    if (select count(*) from public.leads where studio_id = i_s1) <> 0 then i_txt := i_txt || 'rows-written '; end if;
    if i_txt = '' then v_out := v_out || 'PASS 23a  '; else v_fail := v_fail + 1; v_out := v_out || E'FAIL 23a access: ' || i_txt || E'\n'; end if;

    -- 23b. happy path: rows land as source csv / status new; formula text stays literal; client-sent source/status/is_demo are ignored
    perform set_config('request.jwt.claims', json_build_object('sub', i_own, 'role', 'authenticated')::text, true);
    set local role authenticated;
    i_js := public.import_leads(i_s1, 'enquiries.csv', jsonb_build_array(
      jsonb_build_object('name', 'Asha Verma', 'partner_name', 'Ravi', 'phone', '+919820000001', 'email', 'Asha@Example.com', 'city', 'Jaipur', 'wedding_date', '2027-02-14', 'budget', '250000.60', 'events_note', 'Haldi, Wedding', 'notes', '=1+1', 'follow_up_on', '2027-01-05', 'source', 'manual', 'status', 'won', 'is_demo', true),
      jsonb_build_object('name', 'Meera Rao', 'email', 'meera@example.com'),
      jsonb_build_object('name', 'Kabir Shah', 'phone', '+919820000003', 'notes', '@SUM(A1)')));
    reset role;
    i_b := (i_js ->> 'batch_id')::uuid;
    i_txt := '';
    if (i_js ->> 'imported')::int <> 3 or (i_js ->> 'skipped_duplicates')::int <> 0 then i_txt := i_txt || 'counts:' || i_js::text || ' '; end if;
    if (select count(*) from public.leads where studio_id = i_s1 and source = 'csv' and status = 'new' and not is_demo) <> 3 then i_txt := i_txt || 'source-status '; end if;
    if not exists (select 1 from public.leads where studio_id = i_s1 and name = 'Asha Verma' and phone = '+919820000001' and email = 'asha@example.com' and budget = 250001
                   and wedding_date = date '2027-02-14' and follow_up_on = date '2027-01-05' and notes = '=1+1') then i_txt := i_txt || 'fields '; end if;
    if not exists (select 1 from public.leads where studio_id = i_s1 and notes = '@SUM(A1)') then i_txt := i_txt || 'formula-changed '; end if;
    if (select row_count from public.import_batches where id = i_b) <> 3 or (select count(*) from public.import_batch_leads where batch_id = i_b) <> 3 then i_txt := i_txt || 'batch '; end if;
    if (select count(*) from public.lead_events e join public.leads l on l.id = e.lead_id where l.studio_id = i_s1 and e.kind = 'created') <> 3 then i_txt := i_txt || 'events '; end if;
    if (select created_by from public.import_batches where id = i_b) is distinct from i_own then i_txt := i_txt || 'created_by '; end if;
    if i_txt = '' then v_out := v_out || 'PASS 23b  '; else v_fail := v_fail + 1; v_out := v_out || E'FAIL 23b import: ' || i_txt || E'\n'; end if;

    -- 23c. duplicates: existing phone/email and earlier rows in the file are skipped; nothing duplicated
    perform set_config('request.jwt.claims', json_build_object('sub', i_own, 'role', 'authenticated')::text, true);
    set local role authenticated;
    i_js := public.import_leads(i_s1, 'again.csv', '[{"name":"Asha Again","phone":"+919820000001"},{"name":"M Again","email":"MEERA@example.com"}]');
    i_txt := '';
    if i_js <> '{"batch_id": null, "imported": 0, "skipped_duplicates": 2}'::jsonb then i_txt := i_txt || 'all-dup:' || i_js::text || ' '; end if;
    i_js := public.import_leads(i_s1, 'mixed.csv', '[{"name":"New One","phone":"+919820000010","email":"one@example.com"},{"name":"New One Again","phone":"+919820000010"},{"name":"Same Email","email":"one@example.com"},{"name":"Asha Dup","phone":"+919820000001"},{"name":"Fresh Two","phone":"+919820000011"}]');
    if (i_js ->> 'imported')::int <> 2 or (i_js ->> 'skipped_duplicates')::int <> 3 then i_txt := i_txt || 'mixed:' || i_js::text || ' '; end if;
    reset role;
    if (select count(*) from public.leads where studio_id = i_s1) <> 5 then i_txt := i_txt || 'lead-count:' || (select count(*) from public.leads where studio_id = i_s1) || ' '; end if;
    if (select count(*) from public.import_batches where studio_id = i_s1) <> 2 then i_txt := i_txt || 'batches '; end if;
    if i_txt = '' then v_out := v_out || 'PASS 23c  '; else v_fail := v_fail + 1; v_out := v_out || E'FAIL 23c duplicates: ' || i_txt || E'\n'; end if;

    -- 23d. one bad row refuses the whole import and writes nothing (every rule, plus the caps)
    i_txt := '';
    perform set_config('request.jwt.claims', json_build_object('sub', i_own, 'role', 'authenticated')::text, true);
    set local role authenticated;
    for i_n in 1..11 loop
      i_rows := jsonb_build_array(jsonb_build_object('name', 'Good Row ' || i_n, 'phone', '+9198200001' || lpad(i_n::text, 2, '0')),
        case i_n
          when 1  then jsonb_build_object('name', 'x', 'phone', '+919820000099')
          when 2  then jsonb_build_object('name', 'No Contact')
          when 3  then jsonb_build_object('name', 'Bad Phone', 'phone', '98200')
          when 4  then jsonb_build_object('name', 'Bad Email', 'email', 'not-an-email')
          when 5  then jsonb_build_object('name', 'Bad Date', 'phone', '+919820000098', 'wedding_date', '2027-02-30')
          when 6  then jsonb_build_object('name', 'Bad Follow', 'phone', '+919820000097', 'follow_up_on', '31/12/2027')
          when 7  then jsonb_build_object('name', 'Bad Budget', 'phone', '+919820000096', 'budget', '12abc')
          when 8  then jsonb_build_object('name', 'Long Notes', 'phone', '+919820000095', 'notes', repeat('n', 4001))
          when 9  then jsonb_build_object('name', 'Long City', 'phone', '+919820000094', 'city', repeat('c', 81))
          when 10 then to_jsonb('just a string'::text)
          else jsonb_build_object('name', 'Old Date', 'phone', '+919820000093', 'wedding_date', '1999-12-31') end);
      begin perform public.import_leads(i_s1, 'bad.csv', i_rows); i_txt := i_txt || 'accepted-bad-' || i_n || ' ';
      exception when others then if sqlstate <> '22023' or sqlerrm !~ '^row 2: ' then i_txt := i_txt || 'case-' || i_n || ':' || sqlstate || ':' || left(sqlerrm, 40) || ' '; end if; end;
    end loop;
    begin perform public.import_leads(i_s1, 'big.csv', (select jsonb_agg(jsonb_build_object('name', 'Row ' || g, 'phone', '+9199' || lpad(g::text, 8, '0'))) from generate_series(1, 1001) g)); i_txt := i_txt || 'over-1000 ';
    exception when others then if sqlstate <> '22023' then i_txt := i_txt || 'big-code:' || sqlstate || ' '; end if; end;
    begin perform public.import_leads(i_s1, 'e.csv', '[]'); i_txt := i_txt || 'empty '; exception when others then null; end;
    begin perform public.import_leads(i_s1, 'e.csv', '{"a":1}'); i_txt := i_txt || 'object '; exception when others then null; end;
    begin perform public.import_leads(i_s1, 'e.csv', null); i_txt := i_txt || 'null '; exception when others then null; end;
    i_js := public.import_leads(i_s1, repeat('f', 500), '[{"name":"Long File Name","phone":"+919820000200"}]');   -- filename is clipped, not rejected
    reset role;
    if (select count(*) from public.leads where studio_id = i_s1 and name like 'Good Row%') <> 0 then i_txt := i_txt || 'partial-write '; end if;
    if (select length(filename) from public.import_batches where id = (i_js ->> 'batch_id')::uuid) <> 200 then i_txt := i_txt || 'filename-clip '; end if;
    if i_txt = '' then v_out := v_out || 'PASS 23d  '; else v_fail := v_fail + 1; v_out := v_out || E'FAIL 23d bad rows: ' || i_txt || E'\n'; end if;

    -- 23e. studios are separate: the same phone imports fine into another studio; its batches aren't visible here
    perform set_config('request.jwt.claims', json_build_object('sub', i_oth, 'role', 'authenticated')::text, true);
    set local role authenticated;
    i_js := public.import_leads(i_s2, 'b.csv', '[{"name":"Asha Other Studio","phone":"+919820000001"}]');
    i_txt := '';
    if (i_js ->> 'imported')::int <> 1 then i_txt := i_txt || 'not-imported '; end if;
    if (select count(*) from public.import_batches) <> 1 then i_txt := i_txt || 'sees-other-batches:' || (select count(*) from public.import_batches) || ' '; end if;
    begin perform public.undo_import(i_b); i_txt := i_txt || 'undo-other-studio '; exception when others then if sqlstate <> '42501' then i_txt := i_txt || 'undo-code:' || sqlstate || ' '; end if; end;
    reset role;
    if i_txt = '' then v_out := v_out || 'PASS 23e  '; else v_fail := v_fail + 1; v_out := v_out || E'FAIL 23e studio scope: ' || i_txt || E'\n'; end if;

    -- 23f. undo: untouched import (CSV follow-up dates included) is removed; a second undo is refused; crew can't undo
    perform set_config('request.jwt.claims', json_build_object('sub', i_own, 'role', 'authenticated')::text, true);
    set local role authenticated;
    i_txt := '';
    i_js := public.import_leads(i_s1, 'undo.csv', '[{"name":"Undo One","phone":"+919820000301","follow_up_on":"2027-03-01","wedding_date":"2027-04-01"},{"name":"Undo Two","email":"undo2@example.com","budget":"100000"}]');
    i_b2 := (i_js ->> 'batch_id')::uuid;
    reset role;
    perform set_config('request.jwt.claims', json_build_object('sub', i_crew, 'role', 'authenticated')::text, true);
    set local role authenticated;
    begin perform public.undo_import(i_b2); i_txt := i_txt || 'crew-undo '; exception when others then if sqlstate <> '42501' then i_txt := i_txt || 'crew-code:' || sqlstate || ' '; end if; end;
    reset role;
    perform set_config('request.jwt.claims', json_build_object('sub', i_own, 'role', 'authenticated')::text, true);
    set local role authenticated;
    i_js := public.undo_import(i_b2);
    if (i_js ->> 'deleted')::int <> 2 then i_txt := i_txt || 'deleted:' || i_js::text || ' '; end if;
    begin perform public.undo_import(i_b2); i_txt := i_txt || 'second-undo '; exception when others then if sqlstate <> '22023' then i_txt := i_txt || 'second-code:' || sqlstate || ' '; end if; end;
    reset role;
    if exists (select 1 from public.leads where studio_id = i_s1 and name like 'Undo %') then i_txt := i_txt || 'leads-left '; end if;
    if (select undone_at from public.import_batches where id = i_b2) is null then i_txt := i_txt || 'not-marked '; end if;
    if (select count(*) from public.leads where studio_id = i_s1 and name in ('Asha Verma', 'Meera Rao', 'Kabir Shah')) <> 3 then i_txt := i_txt || 'other-imports-touched '; end if;
    if i_txt = '' then v_out := v_out || 'PASS 23f  '; else v_fail := v_fail + 1; v_out := v_out || E'FAIL 23f undo: ' || i_txt || E'\n'; end if;

    -- 23g. undo refused (and nothing deleted) when any imported enquiry was worked on: status, edit, quote, project
    i_txt := '';
    for i_n in 1..5 loop
      perform set_config('request.jwt.claims', json_build_object('sub', i_own, 'role', 'authenticated')::text, true);
      set local role authenticated;
      i_js := public.import_leads(i_s1, 'touch' || i_n || '.csv', jsonb_build_array(
        jsonb_build_object('name', 'Touch A ' || i_n, 'phone', '+9198200004' || lpad(i_n::text, 2, '0') || '1', 'follow_up_on', '2027-03-01'),
        jsonb_build_object('name', 'Touch B ' || i_n, 'phone', '+9198200004' || lpad(i_n::text, 2, '0') || '2')));
      i_b3 := (i_js ->> 'batch_id')::uuid;
      select id into i_lead from public.leads where studio_id = i_s1 and name = 'Touch A ' || i_n;
      if i_n = 1 then perform public.set_lead_status(i_lead, 'contacted');
      elsif i_n = 2 then update public.leads set notes = 'called them' where id = i_lead;
      elsif i_n = 3 then update public.leads set follow_up_on = date '2027-05-05' where id = i_lead;
      elsif i_n = 4 then insert into public.quotes (studio_id, lead_id, title) values (i_s1, i_lead, 'Touched quote');
      end if;
      reset role;
      if i_n = 5 then
        insert into public.clients (studio_id, name) values (i_s1, 'Touch Client') returning id into i_b4;
        insert into public.projects (studio_id, client_id, lead_id, name) values (i_s1, i_b4, i_lead, 'Touched project');
      end if;
      perform set_config('request.jwt.claims', json_build_object('sub', i_own, 'role', 'authenticated')::text, true);
      set local role authenticated;
      begin perform public.undo_import(i_b3); i_txt := i_txt || 'undone-touched-' || i_n || ' ';
      exception when others then if sqlstate <> '22023' or sqlerrm !~ 'changed or used' then i_txt := i_txt || 'case-' || i_n || ':' || sqlstate || ':' || left(sqlerrm, 50) || ' '; end if; end;
      reset role;
      if (select count(*) from public.leads where studio_id = i_s1 and name in ('Touch A ' || i_n, 'Touch B ' || i_n)) <> 2 then i_txt := i_txt || 'deleted-' || i_n || ' '; end if;
      if (select undone_at from public.import_batches where id = i_b3) is not null then i_txt := i_txt || 'marked-' || i_n || ' '; end if;
    end loop;
    if i_txt = '' then v_out := v_out || 'PASS 23g  '; else v_fail := v_fail + 1; v_out := v_out || E'FAIL 23g touched: ' || i_txt || E'\n'; end if;

    -- 23h. the 7-day window
    i_txt := '';
    perform set_config('request.jwt.claims', json_build_object('sub', i_own, 'role', 'authenticated')::text, true);
    set local role authenticated;
    i_js := public.import_leads(i_s1, 'old.csv', '[{"name":"Old Import","phone":"+919820000501"}]');
    i_b4 := (i_js ->> 'batch_id')::uuid;
    reset role;
    update public.import_batches set created_at = now() - interval '8 days' where id = i_b4;
    perform set_config('request.jwt.claims', json_build_object('sub', i_own, 'role', 'authenticated')::text, true);
    set local role authenticated;
    begin perform public.undo_import(i_b4); i_txt := i_txt || 'undone-old '; exception when others then if sqlstate <> '22023' then i_txt := i_txt || 'code:' || sqlstate || ' '; end if; end;
    begin perform public.undo_import(gen_random_uuid()); i_txt := i_txt || 'undone-unknown '; exception when others then if sqlstate <> '42501' then i_txt := i_txt || 'unknown-code:' || sqlstate || ' '; end if; end;
    reset role;
    update public.import_batches set created_at = now() - interval '6 days 23 hours' where id = i_b4;
    perform set_config('request.jwt.claims', json_build_object('sub', i_own, 'role', 'authenticated')::text, true);
    set local role authenticated;
    perform public.undo_import(i_b4);   -- inside the window: allowed
    reset role;
    if exists (select 1 from public.leads where name = 'Old Import') then i_txt := i_txt || 'not-removed '; end if;
    if i_txt = '' then v_out := v_out || 'PASS 23h  '; else v_fail := v_fail + 1; v_out := v_out || E'FAIL 23h window: ' || i_txt || E'\n'; end if;

    -- 23i. imported rows and their batches vanish with the studio (no orphans); the demo gate and is_demo are untouched
    i_txt := '';
    if exists (select 1 from public.leads where studio_id = i_s1 and is_demo) then i_txt := i_txt || 'demo-leaked '; end if;
    delete from public.studios where id = i_s2;
    if exists (select 1 from public.import_batches where studio_id = i_s2) or exists (select 1 from public.import_batch_leads where studio_id = i_s2) then i_txt := i_txt || 'orphans '; end if;
    if i_txt = '' then v_out := v_out || 'PASS 23i  '; else v_fail := v_fail + 1; v_out := v_out || E'FAIL 23i cleanup: ' || i_txt || E'\n'; end if;

    reset role;
  end;

  -- ---------- 24. Day 13: AI intake allowance (ai_usage, ai_intake_allow, ai_intake_finish) --------------
  declare
    a_own uuid := gen_random_uuid(); a_crew uuid := gen_random_uuid(); a_oth uuid := gen_random_uuid();
    a_s1 uuid; a_s2 uuid; a_js jsonb; a_txt text; a_i int; a_u uuid;
  begin
    reset role;
    insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at) values
      (a_own,  '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'rpc-ai-own@example.invalid',  '{"full_name":"AI Owner"}', now(), now()),
      (a_crew, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'rpc-ai-crew@example.invalid', '{"full_name":"AI Crew"}',  now(), now()),
      (a_oth,  '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'rpc-ai-oth@example.invalid',  '{"full_name":"AI Other"}', now(), now());
    perform set_config('request.jwt.claims', json_build_object('sub', a_own, 'role', 'authenticated')::text, true);
    set local role authenticated;
    a_s1 := public.create_studio('AI Test A', 'rpc-ai-zz-a', '+919820012345', 'Jaipur');
    reset role;
    perform set_config('request.jwt.claims', json_build_object('sub', a_oth, 'role', 'authenticated')::text, true);
    set local role authenticated;
    a_s2 := public.create_studio('AI Test B', 'rpc-ai-zz-b', '+919820012345', 'Pune');
    reset role;
    insert into public.studio_members (studio_id, user_id, role) values (a_s1, a_crew, 'crew');

    -- 24a. crew and anon refused; other studio's owner refused; grants, RLS, definer, no text stored
    a_txt := '';
    perform set_config('request.jwt.claims', json_build_object('sub', a_crew, 'role', 'authenticated')::text, true);
    set local role authenticated;
    begin perform public.ai_intake_allow(a_s1, 100); a_txt := a_txt || 'crew-allow '; exception when others then if sqlstate <> '42501' then a_txt := a_txt || 'crew-code '; end if; end;
    if (select count(*) from public.ai_usage) <> 0 then a_txt := a_txt || 'crew-reads '; end if;
    reset role;
    perform set_config('request.jwt.claims', json_build_object('sub', a_oth, 'role', 'authenticated')::text, true);
    set local role authenticated;
    begin perform public.ai_intake_allow(a_s1, 100); a_txt := a_txt || 'other-studio-allow '; exception when others then if sqlstate <> '42501' then a_txt := a_txt || 'other-code '; end if; end;
    reset role;
    perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
    set local role anon;
    begin perform public.ai_intake_allow(a_s1, 100); a_txt := a_txt || 'anon-allow '; exception when others then null; end;
    reset role;
    if has_function_privilege('anon', 'public.ai_intake_allow(uuid,int)', 'EXECUTE') or has_function_privilege('anon', 'public.ai_intake_finish(uuid,text)', 'EXECUTE') then a_txt := a_txt || 'anon-exec '; end if;
    if has_function_privilege('public', 'public.ai_intake_allow(uuid,int)', 'EXECUTE') then a_txt := a_txt || 'public-exec '; end if;
    if exists (select 1 from information_schema.role_table_grants where table_schema = 'public' and table_name = 'ai_usage'
               and ((grantee = 'authenticated' and privilege_type <> 'SELECT') or grantee in ('anon', 'PUBLIC'))) then a_txt := a_txt || 'table-grants '; end if;
    if not (select relrowsecurity from pg_class where oid = 'public.ai_usage'::regclass) then a_txt := a_txt || 'rls-off '; end if;
    if (select count(*) from pg_proc where oid in ('public.ai_intake_allow(uuid,int)'::regprocedure, 'public.ai_intake_finish(uuid,text)'::regprocedure)
         and prosecdef and proconfig @> array['search_path=""']) <> 2 then a_txt := a_txt || 'definer-path '; end if;
    if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'ai_usage'
               and column_name not in ('id', 'studio_id', 'user_id', 'kind', 'status', 'input_chars', 'created_at')) then a_txt := a_txt || 'extra-columns '; end if;
    if (select count(*) from public.ai_usage where studio_id in (a_s1, a_s2)) <> 0 then a_txt := a_txt || 'rows-written '; end if;
    if a_txt = '' then v_out := v_out || 'PASS 24a  '; else v_fail := v_fail + 1; v_out := v_out || E'FAIL 24a access: ' || a_txt || E'\n'; end if;

    -- 24b. hourly cap: 20 allowed, the 21st refused with reason 'hour' (and not recorded); counts recorded
    a_txt := '';
    perform set_config('request.jwt.claims', json_build_object('sub', a_own, 'role', 'authenticated')::text, true);
    set local role authenticated;
    for a_i in 1..20 loop
      a_js := public.ai_intake_allow(a_s1, 500);
      if not (a_js ->> 'allowed')::boolean then a_txt := a_txt || 'refused-early-' || a_i || ' '; end if;
      if a_i = 1 and (a_js ->> 'remaining_hour')::int <> 19 then a_txt := a_txt || 'remaining-hour-wrong '; end if;
      if a_i = 20 and (a_js ->> 'remaining_hour')::int <> 0 then a_txt := a_txt || 'remaining-last-wrong '; end if;
    end loop;
    a_js := public.ai_intake_allow(a_s1, 500);
    if (a_js ->> 'allowed')::boolean or a_js ->> 'reason' <> 'hour' or a_js ->> 'usage_id' is not null then a_txt := a_txt || '21st-allowed '; end if;
    if (select count(*) from public.ai_usage where studio_id = a_s1) <> 20 then a_txt := a_txt || 'count-wrong '; end if;
    begin perform public.ai_intake_allow(a_s1, 0); a_txt := a_txt || 'zero-chars '; exception when others then if sqlstate <> '22023' then a_txt := a_txt || 'zero-code '; end if; end;
    begin perform public.ai_intake_allow(a_s1, 8001); a_txt := a_txt || 'too-long '; exception when others then if sqlstate <> '22023' then a_txt := a_txt || 'long-code '; end if; end;
    begin perform public.ai_intake_allow(a_s1, null); a_txt := a_txt || 'null-chars '; exception when others then null; end;
    reset role;
    -- rows older than an hour free the hourly slot again
    update public.ai_usage set created_at = now() - interval '61 minutes' where studio_id = a_s1 and id in (select id from public.ai_usage where studio_id = a_s1 order by created_at limit 5);
    perform set_config('request.jwt.claims', json_build_object('sub', a_own, 'role', 'authenticated')::text, true);
    set local role authenticated;
    a_js := public.ai_intake_allow(a_s1, 500);
    if not (a_js ->> 'allowed')::boolean then a_txt := a_txt || 'slot-not-freed '; end if;
    reset role;
    if a_txt = '' then v_out := v_out || 'PASS 24b  '; else v_fail := v_fail + 1; v_out := v_out || E'FAIL 24b hour cap: ' || a_txt || E'\n'; end if;

    -- 24c. daily cap: 100 in 24 hours (spread over earlier hours), the 101st refused with reason 'day'; older than 24h ignored
    a_txt := '';
    insert into public.ai_usage (studio_id, user_id, input_chars, created_at)
      select a_s2, a_oth, 100, now() - interval '3 hours' - (g || ' minutes')::interval from generate_series(1, 99) g;
    insert into public.ai_usage (studio_id, user_id, input_chars, created_at)
      select a_s2, a_oth, 100, now() - interval '25 hours' - (g || ' minutes')::interval from generate_series(1, 30) g;
    perform set_config('request.jwt.claims', json_build_object('sub', a_oth, 'role', 'authenticated')::text, true);
    set local role authenticated;
    a_js := public.ai_intake_allow(a_s2, 100);
    if not (a_js ->> 'allowed')::boolean then a_txt := a_txt || '100th-refused '; end if;
    if (a_js ->> 'remaining_day')::int <> 0 then a_txt := a_txt || 'remaining-day-wrong '; end if;
    a_js := public.ai_intake_allow(a_s2, 100);
    if (a_js ->> 'allowed')::boolean or a_js ->> 'reason' <> 'day' then a_txt := a_txt || '101st-allowed '; end if;
    reset role;
    if (select count(*) from public.ai_usage where studio_id = a_s2 and created_at > now() - interval '24 hours') <> 100 then a_txt := a_txt || 'count-wrong '; end if;
    if a_txt = '' then v_out := v_out || 'PASS 24c  '; else v_fail := v_fail + 1; v_out := v_out || E'FAIL 24c day cap: ' || a_txt || E'\n'; end if;

    -- 24d. one studio cannot spend another's allowance, or be blocked by it
    a_txt := '';
    perform set_config('request.jwt.claims', json_build_object('sub', a_own, 'role', 'authenticated')::text, true);
    set local role authenticated;
    for a_i in 1..20 loop perform public.ai_intake_allow(a_s1, 10); end loop;
    a_js := public.ai_intake_allow(a_s1, 10);
    if (a_js ->> 'allowed')::boolean then a_txt := a_txt || 's1-not-exhausted '; end if;
    begin perform public.ai_intake_allow(a_s2, 10); a_txt := a_txt || 'spent-others '; exception when others then if sqlstate <> '42501' then a_txt := a_txt || 'code '; end if; end;
    if (select count(*) from public.ai_usage where studio_id = a_s2) <> 0 then a_txt := a_txt || 'sees-others-rows '; end if;
    reset role;
    delete from public.ai_usage where studio_id = a_s2 and created_at > now() - interval '24 hours';
    perform set_config('request.jwt.claims', json_build_object('sub', a_oth, 'role', 'authenticated')::text, true);
    set local role authenticated;
    a_js := public.ai_intake_allow(a_s2, 10);
    if not (a_js ->> 'allowed')::boolean then a_txt := a_txt || 's2-blocked-by-s1 '; end if;
    reset role;
    if a_txt = '' then v_out := v_out || 'PASS 24d  '; else v_fail := v_fail + 1; v_out := v_out || E'FAIL 24d isolation: ' || a_txt || E'\n'; end if;

    -- 24e. finish: ok/failed only, only by owner/manager of that studio, only once, never changes the count
    a_txt := '';
    perform set_config('request.jwt.claims', json_build_object('sub', a_oth, 'role', 'authenticated')::text, true);
    set local role authenticated;
    select id into a_u from public.ai_usage where studio_id = a_s2 order by created_at desc limit 1;
    perform public.ai_intake_finish(a_u, 'ok');
    perform public.ai_intake_finish(a_u, 'failed');
    begin perform public.ai_intake_finish(a_u, 'started'); a_txt := a_txt || 'bad-status '; exception when others then if sqlstate <> '22023' then a_txt := a_txt || 'bad-code '; end if; end;
    reset role;
    if (select status from public.ai_usage where id = a_u) <> 'ok' then a_txt := a_txt || 'status-changed-twice '; end if;
    select id into a_u from public.ai_usage where studio_id = a_s1 order by created_at desc limit 1;
    perform set_config('request.jwt.claims', json_build_object('sub', a_crew, 'role', 'authenticated')::text, true);
    set local role authenticated;
    begin perform public.ai_intake_finish(a_u, 'ok'); a_txt := a_txt || 'crew-finish '; exception when others then if sqlstate <> '42501' then a_txt := a_txt || 'crew-code '; end if; end;
    reset role;
    perform set_config('request.jwt.claims', json_build_object('sub', a_oth, 'role', 'authenticated')::text, true);
    set local role authenticated;
    begin perform public.ai_intake_finish(a_u, 'ok'); a_txt := a_txt || 'other-finish '; exception when others then if sqlstate <> '42501' then a_txt := a_txt || 'other-code '; end if; end;
    begin update public.ai_usage set status = 'ok' where id = a_u; a_txt := a_txt || 'direct-update '; exception when others then null; end;
    begin delete from public.ai_usage where id = a_u; a_txt := a_txt || 'direct-delete '; exception when others then null; end;
    reset role;
    if (select status from public.ai_usage where id = a_u) <> 'started' then a_txt := a_txt || 'foreign-finish-worked '; end if;
    if a_txt = '' then v_out := v_out || 'PASS 24e  '; else v_fail := v_fail + 1; v_out := v_out || E'FAIL 24e finish: ' || a_txt || E'\n'; end if;

    -- 24f. usage rows vanish with the studio
    a_txt := '';
    delete from public.studios where id = a_s2;
    if exists (select 1 from public.ai_usage where studio_id = a_s2) then a_txt := a_txt || 'orphans '; end if;
    if a_txt = '' then v_out := v_out || 'PASS 24f  '; else v_fail := v_fail + 1; v_out := v_out || E'FAIL 24f cleanup: ' || a_txt || E'\n'; end if;
    reset role;
  end;

  -- ---------- 25. Day 14: is_demo is not writable by authenticated (column-level grants) ---------------
  declare
    d_own uuid := gen_random_uuid(); d_crew uuid := gen_random_uuid();
    d_s uuid; d_txt text; d_t text; d_lead uuid; d_client uuid;
  begin
    reset role;
    insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at) values
      (d_own,  '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'rpc-dm-own@example.invalid',  '{"full_name":"Demo Grant Owner"}', now(), now()),
      (d_crew, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'rpc-dm-crew@example.invalid', '{"full_name":"Demo Grant Crew"}',  now(), now());
    perform set_config('request.jwt.claims', json_build_object('sub', d_own, 'role', 'authenticated')::text, true);
    set local role authenticated;
    d_s := public.create_studio('Demo Grant Test', 'rpc-dm-zz-a', '+919820012345', 'Jaipur');
    reset role;
    insert into public.studio_members (studio_id, user_id, role) values (d_s, d_crew, 'crew');

    -- 25a. no authenticated or anon write privilege on is_demo, on all five demo tables (privilege, not trigger)
    d_txt := '';
    foreach d_t in array array['leads', 'clients', 'quotes', 'projects', 'team_members'] loop
      if has_column_privilege('authenticated', ('public.' || d_t)::regclass, 'is_demo', 'INSERT') then d_txt := d_txt || d_t || '-insert '; end if;
      if has_column_privilege('authenticated', ('public.' || d_t)::regclass, 'is_demo', 'UPDATE') then d_txt := d_txt || d_t || '-update '; end if;
      if has_column_privilege('anon', ('public.' || d_t)::regclass, 'is_demo', 'INSERT') or has_column_privilege('anon', ('public.' || d_t)::regclass, 'is_demo', 'UPDATE')
         or has_column_privilege('anon', ('public.' || d_t)::regclass, 'is_demo', 'SELECT') then d_txt := d_txt || d_t || '-anon '; end if;
    end loop;
    if has_table_privilege('authenticated', 'public.leads', 'INSERT') or has_table_privilege('authenticated', 'public.leads', 'UPDATE')
       or has_table_privilege('authenticated', 'public.clients', 'INSERT') or has_table_privilege('authenticated', 'public.clients', 'UPDATE') then d_txt := d_txt || 'table-level-write-left '; end if;
    if d_txt = '' then v_out := v_out || 'PASS 25a  '; else v_fail := v_fail + 1; v_out := v_out || E'FAIL 25a is_demo privileges: ' || d_txt || E'\n'; end if;

    -- 25b. every other column the app writes is still writable (nothing else was lost), and nothing is writable that was not before
    d_txt := '';
    if exists (select 1 from unnest(array['name','partner_name','phone','email','city','wedding_date','budget','source','status','events_note','raw_message','notes','lost_reason','follow_up_on','client_id','studio_id'])
                 c where not has_column_privilege('authenticated', 'public.leads'::regclass, c, 'INSERT') or not has_column_privilege('authenticated', 'public.leads'::regclass, c, 'UPDATE')) then d_txt := d_txt || 'leads-column-lost '; end if;
    if exists (select 1 from unnest(array['name','partner_name','phone','email','city','notes','studio_id'])
                 c where not has_column_privilege('authenticated', 'public.clients'::regclass, c, 'INSERT') or not has_column_privilege('authenticated', 'public.clients'::regclass, c, 'UPDATE')) then d_txt := d_txt || 'clients-column-lost '; end if;
    if (select count(*) from information_schema.column_privileges where table_schema = 'public' and grantee = 'authenticated' and table_name = 'leads' and privilege_type = 'UPDATE') <> 18 then d_txt := d_txt || 'leads-update-count '; end if;
    if (select count(*) from information_schema.column_privileges where table_schema = 'public' and grantee = 'authenticated' and table_name = 'clients' and privilege_type = 'UPDATE') <> 9 then d_txt := d_txt || 'clients-update-count '; end if;
    if d_txt = '' then v_out := v_out || 'PASS 25b  '; else v_fail := v_fail + 1; v_out := v_out || E'FAIL 25b other columns: ' || d_txt || E'\n'; end if;

    -- 25c. behaviour as a real owner: normal writes work; setting is_demo is refused with a permission error
    d_txt := '';
    perform set_config('request.jwt.claims', json_build_object('sub', d_own, 'role', 'authenticated')::text, true);
    set local role authenticated;
    insert into public.clients (studio_id, name, phone) values (d_s, 'Grant Client', '+919820099001') returning id into d_client;
    insert into public.leads (studio_id, name, phone, source) values (d_s, 'Grant Lead', '+919820099002', 'manual') returning id into d_lead;
    update public.leads set status = 'contacted', notes = 'worked' where id = d_lead;
    update public.clients set city = 'Pune' where id = d_client;
    begin insert into public.leads (studio_id, name, phone, is_demo) values (d_s, 'Sneaky', '+919820099003', true); d_txt := d_txt || 'lead-insert-demo '; exception when insufficient_privilege then null; when others then d_txt := d_txt || 'lead-insert-code-' || sqlstate || ' '; end;
    begin insert into public.clients (studio_id, name, is_demo) values (d_s, 'Sneaky', true); d_txt := d_txt || 'client-insert-demo '; exception when insufficient_privilege then null; when others then d_txt := d_txt || 'client-insert-code-' || sqlstate || ' '; end;
    begin update public.leads set is_demo = true where id = d_lead; d_txt := d_txt || 'lead-update-demo '; exception when insufficient_privilege then null; when others then d_txt := d_txt || 'lead-update-code-' || sqlstate || ' '; end;
    begin update public.clients set is_demo = true where id = d_client; d_txt := d_txt || 'client-update-demo '; exception when insufficient_privilege then null; when others then d_txt := d_txt || 'client-update-code-' || sqlstate || ' '; end;
    begin update public.leads set is_demo = false where id = d_lead; d_txt := d_txt || 'lead-update-demo-false '; exception when insufficient_privilege then null; when others then null; end;
    reset role;
    if (select status::text from public.leads where id = d_lead) <> 'contacted' or (select city from public.clients where id = d_client) <> 'Pune' then d_txt := d_txt || 'normal-write-lost '; end if;
    if exists (select 1 from public.leads where studio_id = d_s and is_demo) or exists (select 1 from public.clients where studio_id = d_s and is_demo) then d_txt := d_txt || 'demo-flag-set '; end if;
    if d_txt = '' then v_out := v_out || 'PASS 25c  '; else v_fail := v_fail + 1; v_out := v_out || E'FAIL 25c behaviour: ' || d_txt || E'\n'; end if;

    -- 25d. the definer paths that legitimately set is_demo still work (demo load and remove), and the import and public form still insert
    d_txt := '';
    perform set_config('request.jwt.claims', json_build_object('sub', d_own, 'role', 'authenticated')::text, true);
    set local role authenticated;
    delete from public.leads where studio_id = d_s;       -- the demo can only load into a studio with no real lead
    delete from public.clients where studio_id = d_s;
    begin perform public.load_demo_wedding(d_s); exception when others then d_txt := d_txt || 'load-demo-' || sqlstate || ' '; end;
    if (select count(*) from public.leads where studio_id = d_s and is_demo) < 1 then d_txt := d_txt || 'demo-not-marked '; end if;
    begin perform public.remove_demo_wedding(d_s); exception when others then d_txt := d_txt || 'remove-demo-' || sqlstate || ' '; end;
    if exists (select 1 from public.leads where studio_id = d_s and is_demo) then d_txt := d_txt || 'demo-left '; end if;
    begin perform public.import_leads(d_s, 'g.csv', '[{"name":"Grant Import","phone":"+919820099004"}]'); exception when others then d_txt := d_txt || 'import-' || sqlstate || ' '; end;
    reset role;
    if d_txt = '' then v_out := v_out || 'PASS 25d  '; else v_fail := v_fail + 1; v_out := v_out || E'FAIL 25d definer paths: ' || d_txt || E'\n'; end if;

    -- 25e. crew can't write leads or clients at all (RLS), and still can't touch is_demo
    d_txt := '';
    perform set_config('request.jwt.claims', json_build_object('sub', d_crew, 'role', 'authenticated')::text, true);
    set local role authenticated;
    begin insert into public.leads (studio_id, name, phone) values (d_s, 'Crew Try', '+919820099005'); d_txt := d_txt || 'crew-insert '; exception when others then null; end;
    begin update public.leads set is_demo = true where studio_id = d_s; d_txt := d_txt || 'crew-update-demo '; exception when others then null; end;
    reset role;
    if d_txt = '' then v_out := v_out || 'PASS 25e  '; else v_fail := v_fail + 1; v_out := v_out || E'FAIL 25e crew: ' || d_txt || E'\n'; end if;

    delete from public.studios where id = d_s;
    reset role;
  end;

  -- ---------- 26. Day 14 step 3: the six public functions are server-only, behind _public_allow ----------
  declare
    g_own uuid := gen_random_uuid(); g_s uuid; g_txt text; g_i int; g_n int; g_ok boolean; g_k record; g_f text;
  begin
    reset role;
    insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at) values
      (g_own, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'rpc-pub-own@example.invalid', '{"full_name":"Public Gate Owner"}', now(), now());
    perform set_config('request.jwt.claims', json_build_object('sub', g_own, 'role', 'authenticated')::text, true);
    set local role authenticated;
    g_s := public.create_studio('Public Gate Test', 'rpc-pub-zz-a', '+919820012345', 'Jaipur');
    reset role;

    -- 26a. anon and authenticated cannot execute any of the six (privilege AND a real call), service_role can; the gate is service_role only
    g_txt := '';
    for g_k in select p.oid, p.oid::regprocedure::text sig from pg_proc p where p.pronamespace = 'public'::regnamespace
               and p.proname in ('get_public_studio','submit_enquiry','get_public_quote','mark_quote_viewed','accept_quote','request_quote_changes','_public_allow') loop
      if has_function_privilege('anon', g_k.oid, 'execute') or has_function_privilege('authenticated', g_k.oid, 'execute') then g_txt := g_txt || 'priv-' || g_k.sig || ' '; end if;
      if not has_function_privilege('service_role', g_k.oid, 'execute') then g_txt := g_txt || 'svc-lost-' || g_k.sig || ' '; end if;
    end loop;
    if (select count(*) from pg_proc p where p.pronamespace = 'public'::regnamespace
          and p.proname in ('get_public_studio','submit_enquiry','get_public_quote','mark_quote_viewed','accept_quote','request_quote_changes','_public_allow')) <> 7 then g_txt := g_txt || 'overload-count '; end if;
    foreach g_f in array array['anon', 'authenticated'] loop
      perform set_config('request.jwt.claims', json_build_object('sub', g_own, 'role', g_f)::text, true);
      execute 'set local role ' || g_f;
      begin perform public.get_public_studio('rpc-pub-zz-a'); g_txt := g_txt || g_f || '-studio '; exception when insufficient_privilege then null; when others then g_txt := g_txt || g_f || '-studio-code '; end;
      begin perform public.get_public_quote('x'); g_txt := g_txt || g_f || '-quote '; exception when insufficient_privilege then null; when others then g_txt := g_txt || g_f || '-quote-code '; end;
      begin perform public.mark_quote_viewed('x'); g_txt := g_txt || g_f || '-viewed '; exception when insufficient_privilege then null; when others then g_txt := g_txt || g_f || '-viewed-code '; end;
      begin perform public.accept_quote('x', 'y', 1); g_txt := g_txt || g_f || '-accept '; exception when insufficient_privilege then null; when others then g_txt := g_txt || g_f || '-accept-code '; end;
      begin perform public.request_quote_changes('x', 'y'); g_txt := g_txt || g_f || '-changes '; exception when insufficient_privilege then null; when others then g_txt := g_txt || g_f || '-changes-code '; end;
      begin perform public.submit_enquiry('rpc-pub-zz-a', 'A', '+919820011111', null, null, null, null, 'forged-key'); g_txt := g_txt || g_f || '-enquiry '; exception when insufficient_privilege then null; when others then g_txt := g_txt || g_f || '-enquiry-code '; end;
      begin perform public._public_allow('quote_read', 'x', 'y'); g_txt := g_txt || g_f || '-gate '; exception when insufficient_privilege then null; when others then g_txt := g_txt || g_f || '-gate-code '; end;
      reset role;
    end loop;
    if g_txt = '' then v_out := v_out || 'PASS 26a  '; else v_fail := v_fail + 1; v_out := v_out || E'FAIL 26a execute: ' || g_txt || E'\n'; end if;

    -- 26b. the table: RLS on, no policy, nothing for anon/authenticated, everything for service_role
    g_txt := '';
    if not (select relrowsecurity from pg_class where oid = 'public.public_rate_limits'::regclass) then g_txt := g_txt || 'rls-off '; end if;
    if exists (select 1 from pg_policy where polrelid = 'public.public_rate_limits'::regclass) then g_txt := g_txt || 'policy '; end if;
    if has_table_privilege('anon', 'public.public_rate_limits', 'SELECT,INSERT,UPDATE,DELETE') or has_table_privilege('authenticated', 'public.public_rate_limits', 'SELECT,INSERT,UPDATE,DELETE')
       or has_any_column_privilege('anon', 'public.public_rate_limits', 'SELECT,INSERT,UPDATE') or has_any_column_privilege('authenticated', 'public.public_rate_limits', 'SELECT,INSERT,UPDATE') then g_txt := g_txt || 'grant '; end if;
    if not has_table_privilege('service_role', 'public.public_rate_limits', 'SELECT,INSERT,UPDATE,DELETE') then g_txt := g_txt || 'svc '; end if;
    if g_txt = '' then v_out := v_out || 'PASS 26b  '; else v_fail := v_fail + 1; v_out := v_out || E'FAIL 26b table: ' || g_txt || E'\n'; end if;

    -- 26c. per-key limits trip exactly at the number (different subjects, one key); refused calls are not logged
    g_txt := '';
    set local role service_role;
    for g_k in select * from (values ('studio_read', 120), ('enquiry_submit', 10), ('quote_read', 300), ('quote_viewed', 60), ('quote_accept', 10), ('quote_changes', 5)) t(kind, n) loop
      g_n := 0;
      for g_i in 1 .. g_k.n + 3 loop
        if public._public_allow(g_k.kind, 'subj-' || g_k.kind || '-' || g_i, 'key-' || g_k.kind) then g_n := g_n + 1; end if;
      end loop;
      if g_n <> g_k.n then g_txt := g_txt || g_k.kind || '-key-allowed-' || g_n || '-of-' || g_k.n || ' '; end if;
      if public._public_allow(g_k.kind, 'subj-' || g_k.kind || '-other', 'other-key-' || g_k.kind) is not true then g_txt := g_txt || g_k.kind || '-other-key-blocked '; end if;
    end loop;
    reset role;
    if (select count(*) from public.public_rate_limits where key_hash = 'key-quote_accept') <> 10 then g_txt := g_txt || 'refused-were-logged '; end if;
    if g_txt = '' then v_out := v_out || 'PASS 26c  '; else v_fail := v_fail + 1; v_out := v_out || E'FAIL 26c per-key: ' || g_txt || E'\n'; end if;

    -- 26d. per-subject (token / slug) limits trip at the number across different keys: one bad actor can't hide behind many IPs
    g_txt := '';
    set local role service_role;
    for g_k in select * from (values ('studio_read', 1200), ('enquiry_submit', 60), ('quote_read', 600), ('quote_viewed', 120), ('quote_accept', 10), ('quote_changes', 10)) t(kind, n) loop
      g_n := 0;
      for g_i in 1 .. g_k.n + 3 loop
        if public._public_allow(g_k.kind, 'shared-token-' || g_k.kind, 'sk-' || g_k.kind || '-' || g_i) then g_n := g_n + 1; end if;
      end loop;
      if g_n <> g_k.n then g_txt := g_txt || g_k.kind || '-subject-allowed-' || g_n || '-of-' || g_k.n || ' '; end if;
      if public._public_allow(g_k.kind, 'another-token-' || g_k.kind, 'sk-fresh-' || g_k.kind) is not true then g_txt := g_txt || g_k.kind || '-other-subject-blocked '; end if;
    end loop;
    reset role;
    if g_txt = '' then v_out := v_out || 'PASS 26d  '; else v_fail := v_fail + 1; v_out := v_out || E'FAIL 26d per-subject: ' || g_txt || E'\n'; end if;

    -- 26e. no key (IP header or secret missing): shared "unknown" bucket at 4x the per-key number; per-subject limit still applies;
    --      a normal keyed visitor is not affected by the unknown bucket being full
    g_txt := '';
    set local role service_role;
    g_n := 0;
    for g_i in 1 .. 30 loop
      if public._public_allow('quote_changes', 'u-subj-' || g_i, null) then g_n := g_n + 1; end if;
    end loop;
    if g_n <> 20 then g_txt := g_txt || 'unknown-allowed-' || g_n || '-of-20 '; end if;
    if public._public_allow('quote_changes', 'u-subj-keyed', 'a-normal-visitor') is not true then g_txt := g_txt || 'keyed-blocked-by-unknown '; end if;
    g_n := 0;
    for g_i in 1 .. 15 loop
      if public._public_allow('quote_accept', 'u-same-token', '') then g_n := g_n + 1; end if;
    end loop;
    if g_n <> 10 then g_txt := g_txt || 'unknown-subject-limit-' || g_n || ' '; end if;
    begin perform public._public_allow('not_a_kind', 'x', 'y'); g_txt := g_txt || 'bad-kind-allowed '; exception when others then null; end;
    reset role;
    if g_txt = '' then v_out := v_out || 'PASS 26e  '; else v_fail := v_fail + 1; v_out := v_out || E'FAIL 26e unknown bucket: ' || g_txt || E'\n'; end if;

    -- 26f. raw tokens and slugs are never stored; only their sha256
    g_txt := '';
    if exists (select 1 from public.public_rate_limits where token_hash like 'shared-token-%' or token_hash like 'subj-%' or token_hash like 'u-subj-%') then g_txt := g_txt || 'raw-subject-stored '; end if;
    if not exists (select 1 from public.public_rate_limits where token_hash = encode(sha256(convert_to('shared-token-quote_accept', 'utf8')), 'hex')) then g_txt := g_txt || 'hash-missing '; end if;
    if g_txt = '' then v_out := v_out || 'PASS 26f  '; else v_fail := v_fail + 1; v_out := v_out || E'FAIL 26f hashes: ' || g_txt || E'\n'; end if;

    -- 26g. the functions themselves are unchanged for the server: service_role still gets the same answers
    g_txt := '';
    set local role service_role;
    if (public.get_public_studio('rpc-pub-zz-a') ->> 'name') is distinct from 'Public Gate Test' then g_txt := g_txt || 'studio-payload '; end if;
    if public.get_public_studio('rpc-pub-zz-nope') is not null then g_txt := g_txt || 'studio-missing-not-null '; end if;
    if public.get_public_quote('no-such-token-xxxxxxxxxxxxxxxxxxxx') is not null then g_txt := g_txt || 'quote-missing-not-null '; end if;
    begin perform public.accept_quote('no-such-token-xxxxxxxxxxxxxxxxxxxx', 'A B', 1); g_txt := g_txt || 'accept-unknown-ok '; exception when others then if sqlerrm <> 'quote is not open for acceptance' then g_txt := g_txt || 'accept-msg-' || sqlerrm || ' '; end if; end;
    if public.submit_enquiry('rpc-pub-zz-a', 'Gate Lead', '+919820011112', null, null, null, null, 'svc-key-1') <> 'ok' then g_txt := g_txt || 'enquiry-not-ok '; end if;
    reset role;
    if not exists (select 1 from public.leads where studio_id = g_s and name = 'Gate Lead') then g_txt := g_txt || 'lead-missing '; end if;
    if g_txt = '' then v_out := v_out || 'PASS 26g  '; else v_fail := v_fail + 1; v_out := v_out || E'FAIL 26g service_role behaviour: ' || g_txt || E'\n'; end if;

    delete from public.studios where id = g_s;
    reset role;
  end;

  -- ---------- 27. Day 14 step 4: crew read access is limited by RLS (own rows only), storage writes are owner/manager ----------
  declare
    k_o uuid := gen_random_uuid(); k_m uuid := gen_random_uuid(); k_c1 uuid := gen_random_uuid(); k_c2 uuid := gen_random_uuid();
    k_c3 uuid := gen_random_uuid(); k_c4 uuid := gen_random_uuid(); k_x uuid := gen_random_uuid();
    k_s uuid; k_s2 uuid; k_t1 uuid; k_t2 uuid; k_t3 uuid; k_tm uuid; k_p1 uuid; k_p2 uuid; k_p3 uuid; k_px uuid;
    k_e1 uuid; k_e2 uuid; k_e3 uuid; k_e4 uuid; k_ex uuid; k_ec1 uuid; k_ec2 uuid; k_ec3 uuid;
    k_txt text; k_n int; k_u uuid; k_d date := current_date + 30;
  begin
    reset role;
    insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at)
    select u, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'rpc-cr-' || n || '@example.invalid', json_build_object('full_name', 'Crew RLS ' || n)::jsonb, now(), now()
      from (values (k_o, 'owner'), (k_m, 'manager'), (k_c1, 'c1'), (k_c2, 'c2'), (k_c3, 'c3'), (k_c4, 'c4'), (k_x, 'other')) v(u, n);
    perform set_config('request.jwt.claims', json_build_object('sub', k_o, 'role', 'authenticated')::text, true);
    set local role authenticated;
    k_s := public.create_studio('Crew RLS Test', 'rpc-cr-zz-a', '+919820012345', 'Jaipur');
    perform set_config('request.jwt.claims', json_build_object('sub', k_x, 'role', 'authenticated')::text, true);
    k_s2 := public.create_studio('Crew RLS Other', 'rpc-cr-zz-b', '+919820012346', 'Pune');
    reset role;
    insert into public.studio_members (studio_id, user_id, role) values (k_s, k_m, 'manager'), (k_s, k_c1, 'crew'), (k_s, k_c2, 'crew'), (k_s, k_c3, 'crew'), (k_s, k_c4, 'crew');
    insert into public.team_members (studio_id, user_id, name, phone, role_title, member_type, day_rate) values (k_s, k_c1, 'Crew One', '+919800000001', 'Lead Candid', 'in_house', 5000) returning id into k_t1;
    insert into public.team_members (studio_id, user_id, name, phone, role_title, member_type, day_rate) values (k_s, k_c2, 'Crew Two', '+919800000002', 'Videographer', 'in_house', 6000) returning id into k_t2;
    insert into public.team_members (studio_id, user_id, name, phone, role_title, member_type, day_rate) values (k_s, k_c3, 'Crew Three', '+919800000003', 'Drone', 'in_house', 7000) returning id into k_t3;
    insert into public.team_members (studio_id, name, phone, role_title, member_type, day_rate) values (k_s, 'Freelancer Four', '+919800000004', 'Assistant', 'freelancer', 800) returning id into k_tm;
    insert into public.projects (studio_id, name) values (k_s, 'P1 Wedding') returning id into k_p1;
    insert into public.projects (studio_id, name) values (k_s, 'P2 Deliverable Only') returning id into k_p2;
    insert into public.projects (studio_id, name) values (k_s, 'P3 Nobody Of Ours') returning id into k_p3;
    insert into public.projects (studio_id, name) values (k_s2, 'Other Studio Project') returning id into k_px;
    insert into public.events (studio_id, project_id, name, date) values (k_s, k_p1, 'E1 Haldi', k_d) returning id into k_e1;
    insert into public.events (studio_id, project_id, name, date) values (k_s, k_p3, 'E2 Sangeet', k_d) returning id into k_e2;
    insert into public.events (studio_id, project_id, name, date) values (k_s, k_p2, 'E3 Reception', k_d + 1) returning id into k_e3;
    insert into public.events (studio_id, project_id, name, date) values (k_s, k_p3, 'E4 Engagement', k_d) returning id into k_e4;
    insert into public.events (studio_id, project_id, name, date) values (k_s2, k_px, 'EX Other', k_d) returning id into k_ex;
    -- C1: E1 and E4 (same day: a clash). C2: E1 and E2 (same day: a clash). C3: E3 only.
    insert into public.event_crew (studio_id, event_id, team_member_id, slot_label) values (k_s, k_e1, k_t1, 'Candid 1') returning id into k_ec1;
    insert into public.event_crew (studio_id, event_id, team_member_id, slot_label) values (k_s, k_e4, k_t1, 'Candid 1');
    insert into public.event_crew (studio_id, event_id, team_member_id, slot_label) values (k_s, k_e1, k_t2, 'Video 1') returning id into k_ec2;
    insert into public.event_crew (studio_id, event_id, team_member_id, slot_label) values (k_s, k_e2, k_t2, 'Video 1');
    insert into public.event_crew (studio_id, event_id, team_member_id, slot_label) values (k_s, k_e3, k_t3, 'Drone 1') returning id into k_ec3;
    insert into public.event_crew_private (event_crew_id, studio_id, rate) values (k_ec1, k_s, 4000), (k_ec2, k_s, 4500);
    insert into public.deliverables (studio_id, project_id, name, assigned_to) values (k_s, k_p2, 'Teaser for C1', k_t1);
    insert into public.payments (studio_id, project_id, name, amount) values (k_s, k_p1, 'Advance', 50000);
    insert into public.services (studio_id, name, input_type, price) values (k_s, 'Rls Drone', 'checkbox', 12345);
    insert into public.deliverable_types (studio_id, name, price) values (k_s, 'Rls Album', 54321);

    -- 27a. as crew C1: only OWN assignment rows; never a teammate's slot (event_crew)
    k_txt := '';
    perform set_config('request.jwt.claims', json_build_object('sub', k_c1, 'role', 'authenticated')::text, true);
    set local role authenticated;
    if (select count(*) from public.event_crew) <> 2 then k_txt := k_txt || 'own-count-' || (select count(*) from public.event_crew) || ' '; end if;
    if exists (select 1 from public.event_crew where team_member_id is distinct from k_t1) then k_txt := k_txt || 'teammate-slot-visible '; end if;
    if exists (select 1 from public.event_crew where id = k_ec2 or id = k_ec3) then k_txt := k_txt || 'foreign-slot-by-id '; end if;
    reset role;
    if k_txt = '' then v_out := v_out || 'PASS 27a  '; else v_fail := v_fail + 1; v_out := v_out || E'FAIL 27a own slots: ' || k_txt || E'\n'; end if;

    -- 27b. events: only the ones C1 is on; projects: those, plus the deliverable-linked project ROW (never its events)
    k_txt := '';
    set local role authenticated;
    if (select string_agg(name, ',' order by name) from public.events) is distinct from 'E1 Haldi,E4 Engagement' then k_txt := k_txt || 'events-' || coalesce((select string_agg(name, ',' order by name) from public.events), 'none') || ' '; end if;
    if (select string_agg(name, ',' order by name) from public.projects) is distinct from 'P1 Wedding,P2 Deliverable Only,P3 Nobody Of Ours' then k_txt := k_txt || 'projects-' || coalesce((select string_agg(name, ',' order by name) from public.projects), 'none') || ' '; end if;
    if exists (select 1 from public.events where project_id = k_p2) then k_txt := k_txt || 'deliverable-project-events-visible '; end if;
    if exists (select 1 from public.events where id in (k_e2, k_e3, k_ex)) then k_txt := k_txt || 'foreign-event-by-id '; end if;
    if exists (select 1 from public.projects where id = k_px) then k_txt := k_txt || 'other-studio-project '; end if;
    reset role;
    if k_txt = '' then v_out := v_out || 'PASS 27b  '; else v_fail := v_fail + 1; v_out := v_out || E'FAIL 27b events and projects: ' || k_txt || E'\n'; end if;

    -- 27c. teammates: self and people on C1's own events only, names and role titles; phone and day rate are not selectable at all
    k_txt := '';
    set local role authenticated;
    if (select string_agg(name, ',' order by name) from public.team_members) is distinct from 'Crew One,Crew Two' then k_txt := k_txt || 'members-' || coalesce((select string_agg(name, ',' order by name) from public.team_members), 'none') || ' '; end if;
    if (select role_title from public.team_members where id = k_t2) is distinct from 'Videographer' then k_txt := k_txt || 'teammate-title '; end if;
    begin perform phone from public.team_members; k_txt := k_txt || 'phone-readable '; exception when insufficient_privilege then null; end;
    begin perform day_rate from public.team_members; k_txt := k_txt || 'rate-readable '; exception when insufficient_privilege then null; end;
    reset role;
    if k_txt = '' then v_out := v_out || 'PASS 27c  '; else v_fail := v_fail + 1; v_out := v_out || E'FAIL 27c teammates: ' || k_txt || E'\n'; end if;

    -- 27d. no money, no price lists, no tokens for crew
    k_txt := '';
    set local role authenticated;
    if exists (select 1 from public.payments) then k_txt := k_txt || 'payments '; end if;
    if exists (select 1 from public.event_crew_private) then k_txt := k_txt || 'slot-rates '; end if;
    if exists (select 1 from public.project_private) then k_txt := k_txt || 'project-private '; end if;
    if exists (select 1 from public.expenses) or exists (select 1 from public.crew_payouts) or exists (select 1 from public.payment_receipts) then k_txt := k_txt || 'expenses-payouts-receipts '; end if;
    if exists (select 1 from public.quotes) or exists (select 1 from public.clients) or exists (select 1 from public.leads) then k_txt := k_txt || 'quotes-clients-leads '; end if;
    if exists (select 1 from public.services) or exists (select 1 from public.deliverable_types) then k_txt := k_txt || 'price-lists '; end if;
    if exists (select 1 from public.v_project_finance) then k_txt := k_txt || 'finance-view '; end if;
    reset role;
    if k_txt = '' then v_out := v_out || 'PASS 27d  '; else v_fail := v_fail + 1; v_out := v_out || E'FAIL 27d money: ' || k_txt || E'\n'; end if;

    -- 27e. clashes: a crew member sees only clashes between their OWN assignments, never another crew member's slot
    k_txt := '';
    set local role authenticated;
    if (select count(*) from public.v_crew_clashes) < 1 then k_txt := k_txt || 'own-clash-missing '; end if;
    if exists (select 1 from public.v_crew_clashes where team_member_id is distinct from k_t1) then k_txt := k_txt || 'other-members-clash '; end if;
    if exists (select 1 from public.v_crew_clashes where event_id not in (k_e1, k_e4) or clashing_event_id not in (k_e1, k_e4)) then k_txt := k_txt || 'foreign-event-in-clash '; end if;
    reset role;
    perform set_config('request.jwt.claims', json_build_object('sub', k_c2, 'role', 'authenticated')::text, true);
    set local role authenticated;
    if exists (select 1 from public.v_crew_clashes where team_member_id is distinct from k_t2) or (select count(*) from public.v_crew_clashes) < 1 then k_txt := k_txt || 'c2-clash-scope '; end if;
    reset role;
    perform set_config('request.jwt.claims', json_build_object('sub', k_c3, 'role', 'authenticated')::text, true);
    set local role authenticated;
    if exists (select 1 from public.v_crew_clashes) then k_txt := k_txt || 'c3-sees-clash '; end if;
    reset role;
    if k_txt = '' then v_out := v_out || 'PASS 27e  '; else v_fail := v_fail + 1; v_out := v_out || E'FAIL 27e clashes: ' || k_txt || E'\n'; end if;

    -- 27f. members and emails: crew see only their own membership and profile; managers still see co-members
    k_txt := '';
    perform set_config('request.jwt.claims', json_build_object('sub', k_c1, 'role', 'authenticated')::text, true);
    set local role authenticated;
    if (select count(*) from public.studio_members) <> 1 then k_txt := k_txt || 'members-' || (select count(*) from public.studio_members) || ' '; end if;
    if (select count(*) from public.profiles) <> 1 then k_txt := k_txt || 'profiles-' || (select count(*) from public.profiles) || ' '; end if;
    if (select count(*) from public.studios where id = k_s) <> 1 then k_txt := k_txt || 'own-studio-lost '; end if;
    reset role;
    perform set_config('request.jwt.claims', json_build_object('sub', k_m, 'role', 'authenticated')::text, true);
    set local role authenticated;
    if (select count(*) from public.studio_members where studio_id = k_s) <> 6 then k_txt := k_txt || 'manager-members-' || (select count(*) from public.studio_members where studio_id = k_s) || ' '; end if;
    if (select count(*) from public.profiles where email like 'rpc-cr-%') <> 6 then k_txt := k_txt || 'manager-profiles-' || (select count(*) from public.profiles where email like 'rpc-cr-%') || ' '; end if;
    reset role;
    if k_txt = '' then v_out := v_out || 'PASS 27f  '; else v_fail := v_fail + 1; v_out := v_out || E'FAIL 27f members and profiles: ' || k_txt || E'\n'; end if;

    -- 27g. owner and manager still read everything in their studio and nothing in another; a crew login not linked to a team member reads nothing
    k_txt := '';
    foreach k_u in array array[k_o, k_m] loop
      perform set_config('request.jwt.claims', json_build_object('sub', k_u, 'role', 'authenticated')::text, true);
      set local role authenticated;
      if (select count(*) from public.projects where studio_id = k_s) <> 3 then k_txt := k_txt || 'projects-' || (select count(*) from public.projects) || ' '; end if;
      if (select count(*) from public.events where studio_id = k_s) <> 4 then k_txt := k_txt || 'events-' || (select count(*) from public.events) || ' '; end if;
      if (select count(*) from public.event_crew where studio_id = k_s) <> 5 then k_txt := k_txt || 'slots-' || (select count(*) from public.event_crew) || ' '; end if;
      if (select count(*) from public.team_members where studio_id = k_s) <> 4 then k_txt := k_txt || 'team-' || (select count(*) from public.team_members) || ' '; end if;
      if (select count(*) from public.services where studio_id = k_s) < 1 or (select count(*) from public.deliverable_types where studio_id = k_s) < 1 then k_txt := k_txt || 'price-lists-lost '; end if;
      if (select count(*) from public.payments where studio_id = k_s) <> 1 or (select count(*) from public.event_crew_private) <> 2 then k_txt := k_txt || 'money-lost '; end if;
      if exists (select 1 from public.projects where studio_id = k_s2) or exists (select 1 from public.events where studio_id = k_s2) then k_txt := k_txt || 'other-studio '; end if;
      reset role;
    end loop;
    perform set_config('request.jwt.claims', json_build_object('sub', k_x, 'role', 'authenticated')::text, true);
    set local role authenticated;
    if exists (select 1 from public.projects where studio_id = k_s) or exists (select 1 from public.events where studio_id = k_s) or exists (select 1 from public.event_crew where studio_id = k_s) or exists (select 1 from public.team_members where studio_id = k_s) then k_txt := k_txt || 'other-owner-sees-s1 '; end if;
    reset role;
    perform set_config('request.jwt.claims', json_build_object('sub', k_c4, 'role', 'authenticated')::text, true);
    set local role authenticated;
    if exists (select 1 from public.projects) or exists (select 1 from public.events) or exists (select 1 from public.event_crew) or (select count(*) from public.team_members) <> 0 then k_txt := k_txt || 'unlinked-crew-reads '; end if;
    reset role;
    -- C3 (only E3 on P2): sees P2 via the event, E3, their slot and nobody else's
    perform set_config('request.jwt.claims', json_build_object('sub', k_c3, 'role', 'authenticated')::text, true);
    set local role authenticated;
    if (select string_agg(name, ',') from public.events) is distinct from 'E3 Reception' or (select count(*) from public.event_crew) <> 1 or (select count(*) from public.team_members) <> 1 then k_txt := k_txt || 'c3-scope '; end if;
    reset role;
    if k_txt = '' then v_out := v_out || 'PASS 27g  '; else v_fail := v_fail + 1; v_out := v_out || E'FAIL 27g owner, manager, other studio: ' || k_txt || E'\n'; end if;

    -- 27h. storage: crew cannot write the studio's folder; owner and manager can; other studios cannot; the three helpers are hardened
    k_txt := '';
    perform set_config('request.jwt.claims', json_build_object('sub', k_c1, 'role', 'authenticated')::text, true);
    set local role authenticated;
    begin insert into storage.objects (bucket_id, name) values ('studio-assets', k_s::text || '/crew-logo.png'); k_txt := k_txt || 'crew-insert '; exception when insufficient_privilege then null; when others then k_txt := k_txt || 'crew-insert-code-' || sqlstate || ' '; end;
    reset role;
    insert into storage.objects (bucket_id, name) values ('studio-assets', k_s::text || '/existing.png');
    set local role authenticated;
    begin update storage.objects set name = k_s::text || '/hijack.png' where bucket_id = 'studio-assets' and name = k_s::text || '/existing.png'; get diagnostics k_n = row_count; if k_n > 0 then k_txt := k_txt || 'crew-update '; end if; exception when others then null; end;
    begin delete from storage.objects where bucket_id = 'studio-assets' and name = k_s::text || '/existing.png'; get diagnostics k_n = row_count; if k_n > 0 then k_txt := k_txt || 'crew-delete '; end if; exception when others then null; end;
    reset role;
    foreach k_u in array array[k_o, k_m] loop
      perform set_config('request.jwt.claims', json_build_object('sub', k_u, 'role', 'authenticated')::text, true);
      set local role authenticated;
      begin insert into storage.objects (bucket_id, name) values ('studio-assets', k_s::text || '/logo-' || left(k_u::text, 8) || '.png');
      exception when others then k_txt := k_txt || 'manager-insert-' || sqlstate || ' '; end;
      reset role;
    end loop;
    perform set_config('request.jwt.claims', json_build_object('sub', k_x, 'role', 'authenticated')::text, true);
    set local role authenticated;
    begin insert into storage.objects (bucket_id, name) values ('studio-assets', k_s::text || '/foreign.png'); k_txt := k_txt || 'other-studio-insert '; exception when insufficient_privilege then null; when others then k_txt := k_txt || 'other-code-' || sqlstate || ' '; end;
    reset role;
    if (select count(*) from storage.objects where bucket_id = 'studio-assets' and name like k_s::text || '/%') <> 3 then k_txt := k_txt || 'object-count-' || (select count(*) from storage.objects where bucket_id = 'studio-assets' and name like k_s::text || '/%') || ' '; end if;
    if (select count(*) from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'studio_assets_write') <> 0 then k_txt := k_txt || 'old-policy-left '; end if;
    -- helpers: security definer, empty search_path, authenticated only (not anon, not PUBLIC)
    if (select count(*) from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in ('is_my_event', 'is_my_project', 'shares_event_with')
          and p.prosecdef and 'search_path=""' = any (p.proconfig)
          and has_function_privilege('authenticated', p.oid, 'execute') and not has_function_privilege('anon', p.oid, 'execute') and not has_function_privilege('public', p.oid, 'execute')) <> 3 then k_txt := k_txt || 'helper-hardening '; end if;
    if k_txt = '' then v_out := v_out || 'PASS 27h  '; else v_fail := v_fail + 1; v_out := v_out || E'FAIL 27h storage and helpers: ' || k_txt || E'\n'; end if;

    delete from public.studios where id in (k_s, k_s2);
    reset role;
  end;

  -- ---------- 28. Day 14 step 5 (contract done): crew_role_rates (owner/manager only), insert trigger, old crew_roles rate columns and sync triggers gone ----------
  declare
    r_o uuid := gen_random_uuid(); r_m uuid := gen_random_uuid(); r_c uuid := gen_random_uuid(); r_x uuid := gen_random_uuid();
    r_s uuid; r_s2 uuid; r_role uuid; r_role2 uuid; r_xrole uuid; r_txt text; r_n int; r_t timestamptz; r_f numeric; r_h numeric;
  begin
    reset role;
    insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at)
    select u, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'rpc-rr-' || n || '@example.invalid', json_build_object('full_name', 'Rates ' || n)::jsonb, now(), now()
      from (values (r_o, 'owner'), (r_m, 'manager'), (r_c, 'crew'), (r_x, 'other')) v(u, n);
    perform set_config('request.jwt.claims', json_build_object('sub', r_o, 'role', 'authenticated')::text, true);
    set local role authenticated;
    r_s := public.create_studio('Rates Test', 'rpc-rr-zz-a', '+919820012345', 'Jaipur');
    perform set_config('request.jwt.claims', json_build_object('sub', r_x, 'role', 'authenticated')::text, true);
    r_s2 := public.create_studio('Rates Other', 'rpc-rr-zz-b', '+919820012346', 'Pune');
    reset role;
    insert into public.studio_members (studio_id, user_id, role) values (r_s, r_m, 'manager'), (r_s, r_c, 'crew');
    select id into r_role from public.crew_roles where studio_id = r_s order by sort_order limit 1;
    select id into r_role2 from public.crew_roles where studio_id = r_s order by sort_order offset 1 limit 1;
    select id into r_xrole from public.crew_roles where studio_id = r_s2 limit 1;

    -- 28a. catalog: RLS on, one policy, grants as planned, the insert trigger function hardened
    r_txt := '';
    if not (select relrowsecurity from pg_class where oid = 'public.crew_role_rates'::regclass) then r_txt := r_txt || 'rls-off '; end if;
    if (select count(*) from pg_policies where schemaname = 'public' and tablename = 'crew_role_rates') <> 1
       or not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'crew_role_rates' and policyname = 'managers_all') then r_txt := r_txt || 'policies '; end if;
    if has_table_privilege('anon', 'public.crew_role_rates', 'select,insert,update,delete,truncate,references,trigger') then r_txt := r_txt || 'anon-grant '; end if;
    if not has_table_privilege('authenticated', 'public.crew_role_rates', 'select') or has_table_privilege('authenticated', 'public.crew_role_rates', 'delete') or has_table_privilege('authenticated', 'public.crew_role_rates', 'insert') or has_table_privilege('authenticated', 'public.crew_role_rates', 'update') then r_txt := r_txt || 'auth-table-grant '; end if;
    if not has_column_privilege('authenticated', 'public.crew_role_rates', 'full_day_rate', 'update') or not has_column_privilege('authenticated', 'public.crew_role_rates', 'half_day_rate', 'update') or has_column_privilege('authenticated', 'public.crew_role_rates', 'studio_id', 'update') or has_column_privilege('authenticated', 'public.crew_role_rates', 'crew_role_id', 'update') then r_txt := r_txt || 'auth-column-update '; end if;
    if not has_table_privilege('service_role', 'public.crew_role_rates', 'select,insert,update,delete') then r_txt := r_txt || 'service-role '; end if;
    if (select count(*) from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = 'crew_roles_default_rate'
          and p.prosecdef and 'search_path=""' = any (p.proconfig)
          and not has_function_privilege('authenticated', p.oid, 'execute') and not has_function_privilege('anon', p.oid, 'execute') and not has_function_privilege('public', p.oid, 'execute')) <> 1 then r_txt := r_txt || 'trigger-fn-hardening '; end if;
    if r_txt = '' then v_out := v_out || 'PASS 28a  '; else v_fail := v_fail + 1; v_out := v_out || E'FAIL 28a catalog: ' || r_txt || E'\n'; end if;

    -- 28b. 1:1 invariant: every role has a rate row; create_studio's roles got zero rows; a new role gets one
    r_txt := '';
    if exists (select 1 from public.crew_roles r where not exists (select 1 from public.crew_role_rates q where q.crew_role_id = r.id)) then r_txt := r_txt || 'role-without-rate '; end if;
    if (select count(*) from public.crew_role_rates where studio_id = r_s) <> (select count(*) from public.crew_roles where studio_id = r_s) or (select count(*) from public.crew_roles where studio_id = r_s) = 0 then r_txt := r_txt || 'studio-count '; end if;
    if exists (select 1 from public.crew_role_rates where studio_id = r_s and (full_day_rate, half_day_rate) <> (0, 0)) then r_txt := r_txt || 'not-zero '; end if;
    insert into public.crew_roles (studio_id, name, sort_order) values (r_s, 'Rates New Role', 99) returning id into r_role2;
    if not exists (select 1 from public.crew_role_rates where crew_role_id = r_role2 and full_day_rate = 0 and half_day_rate = 0) then r_txt := r_txt || 'new-role-row '; end if;
    delete from public.crew_roles where id = r_role2;
    if exists (select 1 from public.crew_role_rates where crew_role_id = r_role2) then r_txt := r_txt || 'cascade '; end if;
    if r_txt = '' then v_out := v_out || 'PASS 28b  '; else v_fail := v_fail + 1; v_out := v_out || E'FAIL 28b one row per role: ' || r_txt || E'\n'; end if;

    -- 28c. contract: crew_roles has no rate column, the two temporary sync triggers and functions are gone, the insert trigger stays
    r_txt := '';
    if (select string_agg(column_name::text, ',' order by column_name) from information_schema.columns where table_schema = 'public' and table_name = 'crew_roles')
         is distinct from 'created_at,id,name,sort_order,studio_id' then r_txt := r_txt || 'columns-' || coalesce((select string_agg(column_name::text, ',' order by column_name) from information_schema.columns where table_schema = 'public' and table_name = 'crew_roles'), 'none') || ' '; end if;
    if exists (select 1 from pg_trigger where not tgisinternal and tgname in ('crew_roles_rates_sync', 'crew_role_rates_sync')) then r_txt := r_txt || 'sync-trigger-left '; end if;
    if exists (select 1 from pg_proc where pronamespace = 'public'::regnamespace and proname in ('crew_roles_rates_sync', 'crew_role_rates_sync')) then r_txt := r_txt || 'sync-function-left '; end if;
    if not exists (select 1 from pg_trigger where not tgisinternal and tgname = 'crew_roles_default_rate' and tgrelid = 'public.crew_roles'::regclass) then r_txt := r_txt || 'default-rate-trigger-missing '; end if;
    -- no function body still reads the old columns through crew_roles
    if exists (select 1 from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prokind = 'f' and pg_get_functiondef(p.oid) ~ '\mcrew_roles\M[^;]*\M(full|half)_day_rate') then r_txt := r_txt || 'function-reads-old-column '; end if;
    if r_txt = '' then v_out := v_out || 'PASS 28c  '; else v_fail := v_fail + 1; v_out := v_out || E'FAIL 28c contract: ' || r_txt || E'\n'; end if;

    -- 28d. nobody can read a rate from crew_roles: crew and manager both get "column does not exist"; crew still read the role list
    r_txt := '';
    perform set_config('request.jwt.claims', json_build_object('sub', r_c, 'role', 'authenticated')::text, true);
    set local role authenticated;
    begin execute 'select full_day_rate from public.crew_roles'; r_txt := r_txt || 'crew-reads-full '; exception when undefined_column then null; when others then r_txt := r_txt || 'crew-full-code-' || sqlstate || ' '; end;
    begin execute 'select half_day_rate from public.crew_roles'; r_txt := r_txt || 'crew-reads-half '; exception when undefined_column then null; when others then r_txt := r_txt || 'crew-half-code-' || sqlstate || ' '; end;
    select count(*) into r_n from public.crew_roles where studio_id = r_s; if r_n = 0 then r_txt := r_txt || 'crew-cannot-list-roles '; end if;
    reset role;
    perform set_config('request.jwt.claims', json_build_object('sub', r_m, 'role', 'authenticated')::text, true);
    set local role authenticated;
    begin execute 'select full_day_rate from public.crew_roles'; r_txt := r_txt || 'manager-reads-old '; exception when undefined_column then null; when others then r_txt := r_txt || 'manager-code-' || sqlstate || ' '; end;
    begin execute 'update public.crew_roles set half_day_rate = 1'; r_txt := r_txt || 'manager-writes-old '; exception when undefined_column then null; when others then r_txt := r_txt || 'manager-write-code-' || sqlstate || ' '; end;
    reset role;
    -- a write to crew_role_rates does not touch crew_roles (no sync any more) and keeps its own updated_at
    update public.crew_role_rates set updated_at = '2020-01-01 00:00:00+00' where crew_role_id = r_role;
    update public.crew_role_rates set full_day_rate = 22222, half_day_rate = 11111 where crew_role_id = r_role;
    select full_day_rate, half_day_rate, updated_at into r_f, r_h, r_t from public.crew_role_rates where crew_role_id = r_role;
    if (r_f, r_h) <> (22222, 11111) then r_txt := r_txt || 'rate-write-lost '; end if;
    update public.crew_role_rates set full_day_rate = 0, half_day_rate = 0 where crew_role_id = r_role;
    if r_txt = '' then v_out := v_out || 'PASS 28d  '; else v_fail := v_fail + 1; v_out := v_out || E'FAIL 28d old columns gone: ' || r_txt || E'\n'; end if;

    -- 28e. access: crew and other studios read nothing; owner/manager read and write their own rates only
    r_txt := '';
    perform set_config('request.jwt.claims', json_build_object('sub', r_c, 'role', 'authenticated')::text, true);
    set local role authenticated;
    select count(*) into r_n from public.crew_role_rates; if r_n <> 0 then r_txt := r_txt || 'crew-reads-' || r_n || ' '; end if;
    begin update public.crew_role_rates set full_day_rate = 1 where crew_role_id = r_role; get diagnostics r_n = row_count; if r_n > 0 then r_txt := r_txt || 'crew-update '; end if; exception when others then null; end;
    begin insert into public.crew_role_rates (crew_role_id, studio_id) values (r_role, r_s); r_txt := r_txt || 'crew-insert '; exception when others then null; end;
    reset role;
    perform set_config('request.jwt.claims', json_build_object('sub', r_x, 'role', 'authenticated')::text, true);
    set local role authenticated;
    select count(*) into r_n from public.crew_role_rates where studio_id = r_s; if r_n <> 0 then r_txt := r_txt || 'other-reads '; end if;
    begin update public.crew_role_rates set full_day_rate = 1 where crew_role_id = r_role; get diagnostics r_n = row_count; if r_n > 0 then r_txt := r_txt || 'other-update '; end if; exception when others then null; end;
    reset role;
    perform set_config('request.jwt.claims', json_build_object('sub', r_m, 'role', 'authenticated')::text, true);
    set local role authenticated;
    select count(*) into r_n from public.crew_role_rates; if r_n <> (select count(*) from public.crew_roles where studio_id = r_s) then r_txt := r_txt || 'manager-reads-' || r_n || ' '; end if;
    update public.crew_role_rates set full_day_rate = 31000, half_day_rate = 19000 where crew_role_id = r_role; get diagnostics r_n = row_count;
    if r_n <> 1 then r_txt := r_txt || 'manager-update '; end if;
    begin update public.crew_role_rates set full_day_rate = 1 where crew_role_id = r_xrole; get diagnostics r_n = row_count; if r_n > 0 then r_txt := r_txt || 'manager-other-update '; end if; exception when others then null; end;
    begin update public.crew_role_rates set studio_id = r_s2 where crew_role_id = r_role; r_txt := r_txt || 'studio_id-update '; exception when insufficient_privilege then null; when others then r_txt := r_txt || 'studio_id-code-' || sqlstate || ' '; end;
    begin delete from public.crew_role_rates where crew_role_id = r_role; r_txt := r_txt || 'delete '; exception when insufficient_privilege then null; when others then r_txt := r_txt || 'delete-code-' || sqlstate || ' '; end;
    reset role;
    if (select full_day_rate from public.crew_role_rates where crew_role_id = r_role) <> 31000 then r_txt := r_txt || 'manager-write-not-saved '; end if;
    if r_txt = '' then v_out := v_out || 'PASS 28e  '; else v_fail := v_fail + 1; v_out := v_out || E'FAIL 28e access: ' || r_txt || E'\n'; end if;

    -- 28f. add_crew_slot reads the new table; a missing rate row raises "rate missing" and never prices at 0
    r_txt := '';
    declare r_p uuid; r_e uuid; r_slot uuid; r_rate numeric;
    begin
      insert into public.projects (studio_id, name) values (r_s, 'Rates Project') returning id into r_p;
      insert into public.events (studio_id, project_id, name, date) values (r_s, r_p, 'Rates Event', current_date + 60) returning id into r_e;
      perform set_config('request.jwt.claims', json_build_object('sub', r_o, 'role', 'authenticated')::text, true);
      set local role authenticated;
      r_slot := public.add_crew_slot(r_e, r_role, 'full');
      reset role;
      select p.rate into r_rate from public.event_crew_private p where p.event_crew_id = r_slot;
      if r_rate is distinct from 31000 then r_txt := r_txt || 'full-rate-' || coalesce(r_rate::text, 'null') || ' '; end if;
      set local role authenticated;
      r_slot := public.add_crew_slot(r_e, r_role, 'half');
      reset role;
      select p.rate into r_rate from public.event_crew_private p where p.event_crew_id = r_slot;
      if r_rate is distinct from 19000 then r_txt := r_txt || 'half-rate-' || coalesce(r_rate::text, 'null') || ' '; end if;
      -- an explicit rate wins
      set local role authenticated;
      r_slot := public.add_crew_slot(r_e, r_role, 'full', 4242);
      reset role;
      select p.rate into r_rate from public.event_crew_private p where p.event_crew_id = r_slot;
      if r_rate is distinct from 4242 then r_txt := r_txt || 'explicit-rate '; end if;
      -- no rate row: raises, creates no slot
      delete from public.crew_role_rates where crew_role_id = r_role;
      select count(*) into r_n from public.event_crew where event_id = r_e;
      begin
        set local role authenticated;
        perform public.add_crew_slot(r_e, r_role, 'full');
        r_txt := r_txt || 'missing-no-error ';
      exception when others then
        if sqlerrm not like '%rate missing%' then r_txt := r_txt || 'missing-wrong-error ';  end if;
      end;
      reset role;
      if (select count(*) from public.event_crew where event_id = r_e) <> r_n then r_txt := r_txt || 'missing-made-a-slot '; end if;
    end;
    if r_txt = '' then v_out := v_out || 'PASS 28f  '; else v_fail := v_fail + 1; v_out := v_out || E'FAIL 28f add_crew_slot: ' || r_txt || E'\n'; end if;

    delete from public.studios where id in (r_s, r_s2);
    reset role;
  end;

  -- summary first: long error messages can get cut off by the client
  -- LAST = the final 150 characters, repeated up front so a truncating client still shows the newest checks
  raise exception E'RESULTS (rolled back): %\nLAST: %\n%',
    case when v_fail = 0 then 'ALL PASSED' else v_fail || ' FAILED' end, right(v_out, 150), v_out;
end $$;
