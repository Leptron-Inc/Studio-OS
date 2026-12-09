-- Day 14 step 5, stage 2a: add_crew_slot reads the role's day rate from crew_role_rates instead of crew_roles.
-- Same result while the two are in sync (rpc_test 28 compares them); a role without a rate row now raises
-- 'rate missing for this crew role' instead of silently using 0. Only the rate lookup changes.
begin;
CREATE OR REPLACE FUNCTION public.add_crew_slot(p_event_id uuid, p_crew_role_id uuid, p_day_type text, p_rate numeric DEFAULT NULL::numeric, p_label text DEFAULT NULL::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare ev public.events%rowtype; r public.crew_roles%rowtype; rr public.crew_role_rates%rowtype; v_rate numeric; v_label text;
        v_id uuid; v_n int;
begin
  select * into ev from public.events where id = p_event_id;
  if not found or not public.has_studio_role(ev.studio_id, array['owner','manager']::public.member_role[]) then
    raise exception 'event not found';
  end if;
  select * into r from public.crew_roles where id = p_crew_role_id and studio_id = ev.studio_id;
  if not found then raise exception 'crew role not found'; end if;
  if p_day_type not in ('full', 'half') then raise exception 'day type must be full or half'; end if;
  if p_rate is null then
    select * into rr from public.crew_role_rates where crew_role_id = r.id;
    if not found then raise exception 'rate missing for this crew role'; end if;
    v_rate := case p_day_type when 'half' then rr.half_day_rate else rr.full_day_rate end;
  else
    v_rate := p_rate;
  end if;
  if v_rate < 0 or v_rate <> trunc(v_rate) then raise exception 'rate must be whole rupees'; end if;
  select count(*) into v_n from public.event_crew where event_id = ev.id;
  if v_n >= 50 then raise exception 'too many crew slots on this event'; end if;
  v_label := nullif(btrim(coalesce(p_label, '')), '');
  if v_label is null then
    select count(*) into v_n from public.event_crew where event_id = ev.id and crew_role_id = r.id;
    v_label := case when v_n = 0 then r.name else r.name || ' #' || (v_n + 1) end;
  end if;
  if length(v_label) > 80 then raise exception 'label too long'; end if;

  insert into public.event_crew (studio_id, event_id, crew_role_id, slot_label, day_type)
  values (ev.studio_id, ev.id, r.id, v_label, p_day_type) returning id into v_id;
  insert into public.event_crew_private (event_crew_id, studio_id, rate) values (v_id, ev.studio_id, v_rate);
  return v_id;
end $function$;
commit;
