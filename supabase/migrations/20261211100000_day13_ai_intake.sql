-- Day 13, part C: AI enquiry intake ("Paste a chat"). One transaction, safe to run twice.
--
--  * ai_usage: one row per model call a studio was allowed to make. Written only by the RPCs below.
--  * ai_intake_allow(studio, chars): owner/manager only. Checks the per-studio allowance (20 per rolling hour,
--    100 per rolling 24 hours) and, if there is room, records the call in the same statement block. The studio
--    row is locked while it counts, so two parallel calls can't both take the last slot. Refused calls are not
--    recorded. The app calls this BEFORE the model is called.
--  * ai_intake_finish(usage, status): marks that call 'ok' or 'failed' (for support; it does not change the count).
-- No pasted text is ever stored here: only its length.
begin;

create table if not exists public.ai_usage (
  id          uuid primary key default gen_random_uuid(),
  studio_id   uuid not null references public.studios(id) on delete cascade,
  user_id     uuid references auth.users(id) on delete set null,
  kind        text not null default 'intake' check (kind = 'intake'),
  status      text not null default 'started' check (status in ('started', 'ok', 'failed')),
  input_chars int  not null check (input_chars between 1 and 8000),
  created_at  timestamptz not null default now()
);
create index if not exists ai_usage_studio_created_idx on public.ai_usage (studio_id, created_at desc);

alter table public.ai_usage enable row level security;
drop policy if exists managers_read on public.ai_usage;
create policy managers_read on public.ai_usage for select to authenticated
  using (public.has_studio_role(studio_id, array['owner','manager']::public.member_role[]));

-- no write policies and no write grants: the RPCs (security definer) are the only writers
revoke all on public.ai_usage from anon, authenticated;
grant select on public.ai_usage to authenticated;
grant all on public.ai_usage to service_role;

create or replace function public.ai_intake_allow(p_studio_id uuid, p_chars int)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  c_hour constant int := 20;
  c_day  constant int := 100;
  v_hour int;
  v_day  int;
  v_id   uuid;
begin
  if auth.uid() is null or not public.has_studio_role(p_studio_id, array['owner','manager']::public.member_role[]) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_chars is null or p_chars < 1 or p_chars > 8000 then
    raise exception 'the pasted text must be 1 to 8000 characters' using errcode = '22023';
  end if;
  perform 1 from public.studios where id = p_studio_id for update;   -- serialise this studio's checks

  select count(*) filter (where created_at > now() - interval '1 hour'), count(*)
    into v_hour, v_day
    from public.ai_usage
   where studio_id = p_studio_id and kind = 'intake' and created_at > now() - interval '24 hours';

  if v_hour >= c_hour then
    return jsonb_build_object('allowed', false, 'reason', 'hour', 'usage_id', null, 'remaining_hour', 0, 'remaining_day', greatest(c_day - v_day, 0));
  end if;
  if v_day >= c_day then
    return jsonb_build_object('allowed', false, 'reason', 'day', 'usage_id', null, 'remaining_hour', c_hour - v_hour, 'remaining_day', 0);
  end if;

  insert into public.ai_usage (studio_id, user_id, input_chars) values (p_studio_id, auth.uid(), p_chars) returning id into v_id;
  return jsonb_build_object('allowed', true, 'reason', null, 'usage_id', v_id,
                            'remaining_hour', c_hour - v_hour - 1, 'remaining_day', c_day - v_day - 1);
end $$;
revoke execute on function public.ai_intake_allow(uuid, int) from public, anon;
grant execute on function public.ai_intake_allow(uuid, int) to authenticated, service_role;

create or replace function public.ai_intake_finish(p_usage uuid, p_status text)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  u public.ai_usage%rowtype;
begin
  if p_status is null or p_status not in ('ok', 'failed') then
    raise exception 'status must be ok or failed' using errcode = '22023';
  end if;
  select * into u from public.ai_usage where id = p_usage;
  if not found or auth.uid() is null
     or not public.has_studio_role(u.studio_id, array['owner','manager']::public.member_role[]) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  update public.ai_usage set status = p_status where id = p_usage and status = 'started';
end $$;
revoke execute on function public.ai_intake_finish(uuid, text) from public, anon;
grant execute on function public.ai_intake_finish(uuid, text) to authenticated, service_role;

commit;
