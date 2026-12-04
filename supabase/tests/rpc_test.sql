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
  where n.nspname = 'public' and c.relkind in ('r','v') and not has_table_privilege('authenticated', c.oid, 'SELECT');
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
    insert into public.leads (studio_id, name) values (v_studio, 'RPC Lead');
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
    select format('leads=%s clients=%s quotes=%s payments=%s expenses=%s payouts=%s packages=%s split=%s finance_view=%s',
      (select count(*) from public.leads), (select count(*) from public.clients),
      (select count(*) from public.quotes), (select count(*) from public.payments),
      (select count(*) from public.expenses), (select count(*) from public.crew_payouts),
      (select count(*) from public.packages), (select count(*) from public.payment_split_items),
      (select count(*) from public.v_project_finance))
    into v_txt;
    if v_txt = 'leads=0 clients=0 quotes=0 payments=0 expenses=0 payouts=0 packages=0 split=0 finance_view=0' then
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

  -- summary first: long error messages can get cut off by the client
  raise exception E'RESULTS (rolled back): %\n%',
    case when v_fail = 0 then 'ALL PASSED' else v_fail || ' FAILED' end, v_out;
end $$;
