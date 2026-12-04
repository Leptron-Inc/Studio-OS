-- Day 2 RPC test: onboarding + settings functions, run as the first signed-up user.
-- Always rolls back: the block ends with RAISE EXCEPTION carrying the results.
-- Run: npx supabase db query --remote --yes -f supabase/tests/rpc_test.sql
-- Each step catches its own error, so one failure doesn't hide the rest.
do $$
declare
  v_user uuid := (select id from auth.users order by created_at limit 1);
  v_studio uuid;
  v_out text := '';
  v_txt text;
begin
  if v_user is null then
    raise exception 'no users in auth.users: sign in once first';
  end if;
  perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated')::text, true);
  set local role authenticated;

  -- 1. slug check
  begin
    v_out := v_out || format(E'1 slug: "ab" available=%s (expect f), fresh available=%s (expect t)\n',
      public.is_slug_available('ab'), public.is_slug_available('rpc-test-studio-zz'));
  exception when others then v_out := v_out || E'1 slug: ERROR ' || sqlerrm || E'\n';
  end;

  -- 2. create_studio + slug now taken
  begin
    v_studio := public.create_studio('RPC Test', 'rpc-test-studio-zz', '+919820012345', 'Mumbai');
    v_out := v_out || format(E'2 create_studio: ok, slug available after=%s (expect f)\n',
      public.is_slug_available('rpc-test-studio-zz'));
  exception when others then v_out := v_out || E'2 create_studio: ERROR ' || sqlerrm || E'\n';
  end;

  -- 3. read seeded rows through RLS (table privileges + policies)
  begin
    select format('roles=%s services=%s deliverables=%s split=%s default_terms=%s',
      (select count(*) from public.crew_roles where studio_id = v_studio),
      (select count(*) from public.services where studio_id = v_studio),
      (select count(*) from public.deliverable_types where studio_id = v_studio),
      (select string_agg(name || ' ' || percent || '%', ', ' order by sort_order)
         from public.payment_split_items where studio_id = v_studio),
      (select default_terms is not null from public.studios where id = v_studio))
    into v_txt;
    v_out := v_out || E'3 seeded (expect 6/3/5, 50/40/10, t): ' || v_txt || E'\n';
  exception when others then v_out := v_out || E'3 seeded read: ERROR ' || sqlerrm || E'\n';
  end;

  -- 4. split totalling 90% must be rejected
  begin
    perform public.save_payment_split(v_studio,
      '[{"name":"A","percent":60,"anchor":"on_booking","offset_days":0},
        {"name":"B","percent":30,"anchor":"after_last_event","offset_days":10}]');
    v_out := v_out || E'4 90% split: FAIL, was accepted\n';
  exception when others then v_out := v_out || E'4 90% split rejected (expect "must total 100%"): ' || sqlerrm || E'\n';
  end;

  -- 5. 33.33/33.33/33.34 saved; on_booking offset forced to 0
  begin
    perform public.save_payment_split(v_studio,
      '[{"name":"A","percent":33.33,"anchor":"on_booking","offset_days":5},
        {"name":"B","percent":33.33,"anchor":"before_first_event","offset_days":7},
        {"name":"C","percent":33.34,"anchor":"after_last_event","offset_days":45}]');
    select string_agg(name || ':' || percent || ':' || offset_days, ', ' order by sort_order) into v_txt
      from public.payment_split_items where studio_id = v_studio;
    v_out := v_out || E'5 100% split (expect A:33.33:0, B:33.33:7, C:33.34:45): ' || coalesce(v_txt, '(no rows)') || E'\n';
  exception when others then v_out := v_out || E'5 100% split: ERROR ' || sqlerrm || E'\n';
  end;

  raise exception E'RESULTS (rolled back)\n%', v_out;
end $$;
