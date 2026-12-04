-- =====================================================================
-- Day 3: enquiries
-- - normalize_phone(): one phone format (+<country><number>) everywhere
-- - existing phones normalised, then check constraints on every phone column
-- - leads: a lost lead must have a reason
-- - lead_events: activity log, written only by a trigger
-- - set_lead_status(): the one way the app changes status (adds a note to the log)
-- - enquiry_rate_limits + submit_enquiry() rebuilt with limits and dedupe
-- - get_public_studio(): name/logo for the public enquiry form
-- =====================================================================

-- ---------- Phone normalisation --------------------------------------
-- Mirrors toE164() in src/lib/phone.ts. Null for blank or unreadable input.
create or replace function public.normalize_phone(p_phone text)
returns text
language plpgsql immutable set search_path = '' as $$
declare
  v_raw    text := btrim(coalesce(p_phone, ''));
  v_digits text;
begin
  if v_raw = '' then
    return null;
  end if;
  v_digits := regexp_replace(v_raw, '\D', '', 'g');

  if left(v_raw, 1) = '+' then
    return case when v_digits ~ '^[1-9][0-9]{7,14}$' then '+' || v_digits end;
  end if;

  if length(v_digits) = 11 and left(v_digits, 1) = '0' then
    v_digits := substr(v_digits, 2);
  end if;
  if length(v_digits) = 12 and left(v_digits, 2) = '91' then
    v_digits := substr(v_digits, 3);
  end if;
  return case when v_digits ~ '^[6-9][0-9]{9}$' then '+91' || v_digits end;
end $$;

revoke execute on function public.normalize_phone(text) from public, anon;
grant execute on function public.normalize_phone(text) to authenticated, service_role;

-- Normalise existing data. Blank -> null. Anything unreadable stops the
-- migration with a list, rather than silently losing a number.
update public.studios      set whatsapp = public.normalize_phone(whatsapp)
  where whatsapp is not null and (btrim(whatsapp) = '' or public.normalize_phone(whatsapp) is not null);
update public.profiles     set phone = public.normalize_phone(phone)
  where phone is not null and (btrim(phone) = '' or public.normalize_phone(phone) is not null);
update public.team_members set phone = public.normalize_phone(phone)
  where phone is not null and (btrim(phone) = '' or public.normalize_phone(phone) is not null);
update public.clients      set phone = public.normalize_phone(phone)
  where phone is not null and (btrim(phone) = '' or public.normalize_phone(phone) is not null);
update public.leads        set phone = public.normalize_phone(phone)
  where phone is not null and (btrim(phone) = '' or public.normalize_phone(phone) is not null);

do $$
declare v_bad text;
begin
  select string_agg(format('%s %s: %s', t, id, val), '; ') into v_bad
  from (
    select 'studios' t, id, whatsapp val from public.studios where whatsapp is not null and public.normalize_phone(whatsapp) is distinct from whatsapp
    union all select 'profiles', id, phone from public.profiles where phone is not null and public.normalize_phone(phone) is distinct from phone
    union all select 'team_members', id, phone from public.team_members where phone is not null and public.normalize_phone(phone) is distinct from phone
    union all select 'clients', id, phone from public.clients where phone is not null and public.normalize_phone(phone) is distinct from phone
    union all select 'leads', id, phone from public.leads where phone is not null and public.normalize_phone(phone) is distinct from phone
  ) x;
  if v_bad is not null then
    raise exception 'phone numbers that could not be normalised (fix them, then re-run): %', v_bad;
  end if;
end $$;

-- Optional columns stay nullable; a value must be E.164.
alter table public.studios      add constraint studios_whatsapp_e164   check (whatsapp is null or whatsapp ~ '^\+[1-9][0-9]{7,14}$');
alter table public.profiles     add constraint profiles_phone_e164     check (phone is null or phone ~ '^\+[1-9][0-9]{7,14}$');
alter table public.team_members add constraint team_members_phone_e164 check (phone is null or phone ~ '^\+[1-9][0-9]{7,14}$');
alter table public.clients      add constraint clients_phone_e164      check (phone is null or phone ~ '^\+[1-9][0-9]{7,14}$');
alter table public.leads        add constraint leads_phone_e164        check (phone is null or phone ~ '^\+[1-9][0-9]{7,14}$');

-- ---------- Lost needs a reason --------------------------------------
alter table public.leads add constraint leads_lost_needs_reason
  check (status <> 'lost' or nullif(btrim(lost_reason), '') is not null);

create index on public.leads (studio_id, created_at desc);
create index on public.leads (studio_id, phone);

-- ---------- Lead activity --------------------------------------------
create table public.lead_events (
  id           uuid primary key default gen_random_uuid(),
  studio_id    uuid not null references public.studios(id) on delete cascade,
  lead_id      uuid not null references public.leads(id) on delete cascade,
  kind         text not null check (kind in ('created', 'status_changed')),
  from_status  public.lead_status,
  to_status    public.lead_status,
  note         text,
  actor_id     uuid references auth.users(id) on delete set null,
  -- clock_timestamp: several changes in one transaction still sort in order
  created_at   timestamptz not null default clock_timestamp()
);
create index on public.lead_events (lead_id, created_at);
create index on public.lead_events (studio_id);

alter table public.lead_events enable row level security;
-- Read like leads (owner/manager). No write policies: only the trigger writes.
create policy managers_read on public.lead_events for select to authenticated
  using (public.has_studio_role(studio_id, array['owner','manager']::public.member_role[]));

grant select on public.lead_events to authenticated;
grant all on public.lead_events to service_role;

-- Note for the next log row, set by set_lead_status() for this transaction only.
create or replace function public.log_lead_event()
returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_note text := nullif(current_setting('app.lead_event_note', true), '');
begin
  if tg_op = 'INSERT' then
    insert into public.lead_events (studio_id, lead_id, kind, to_status, note, actor_id)
    values (new.studio_id, new.id, 'created', new.status, coalesce(v_note, new.source), auth.uid());
  elsif new.status is distinct from old.status then
    insert into public.lead_events (studio_id, lead_id, kind, from_status, to_status, note, actor_id)
    values (new.studio_id, new.id, 'status_changed', old.status, new.status,
            coalesce(v_note, case when new.status = 'lost' then new.lost_reason end), auth.uid());
  end if;
  return new;
end $$;

revoke execute on function public.log_lead_event() from public, anon, authenticated;

create trigger leads_log_event
  after insert or update of status on public.leads
  for each row execute function public.log_lead_event();

-- ---------- Status changes -------------------------------------------
-- Runs as the caller, so RLS limits it to owner/manager rows.
-- p_only_from: change only if the lead is currently in this status (e.g. WhatsApp intro: new -> contacted).
-- Returns true if the status changed. Leaving 'lost' clears the reason (it stays in the log).
create or replace function public.set_lead_status(
  p_lead_id      uuid,
  p_status       public.lead_status,
  p_lost_reason  text default null,
  p_note         text default null,
  p_only_from    public.lead_status default null
) returns boolean
language plpgsql security invoker set search_path = '' as $$
declare
  v_reason text := nullif(left(btrim(coalesce(p_lost_reason, '')), 300), '');
  v_count  int;
begin
  if p_status = 'lost' and v_reason is null then
    raise exception 'a reason is required to mark a lead lost' using errcode = '22023';
  end if;

  perform set_config('app.lead_event_note', coalesce(left(btrim(p_note), 300), ''), true);

  update public.leads
     set status = p_status,
         lost_reason = case when p_status = 'lost' then v_reason end
   where id = p_lead_id
     and status <> p_status
     and (p_only_from is null or status = p_only_from);
  get diagnostics v_count = row_count;

  perform set_config('app.lead_event_note', '', true);
  return v_count > 0;
end $$;

revoke execute on function public.set_lead_status(uuid, public.lead_status, text, text, public.lead_status) from public, anon;
grant execute on function public.set_lead_status(uuid, public.lead_status, text, text, public.lead_status) to authenticated, service_role;

-- ---------- Public enquiry form --------------------------------------
-- Studio header for /e/[slug]. Null when the slug doesn't exist.
create or replace function public.get_public_studio(p_slug text)
returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('name', s.name, 'slug', s.slug, 'logo_url', s.logo_url,
                            'whatsapp', s.whatsapp, 'city', s.city)
  from public.studios s
  where s.slug = lower(btrim(p_slug));
$$;

revoke execute on function public.get_public_studio(text) from public;
grant execute on function public.get_public_studio(text) to anon, authenticated, service_role;

-- Submissions log for rate limits. Only submit_enquiry() (security definer) touches it.
-- key_hash = HMAC of the visitor IP, computed by the app; null for direct callers.
create table public.enquiry_rate_limits (
  id          uuid primary key default gen_random_uuid(),
  studio_id   uuid not null references public.studios(id) on delete cascade,
  key_hash    text,
  created_at  timestamptz not null default now()
);
create index on public.enquiry_rate_limits (key_hash, created_at);
create index on public.enquiry_rate_limits (studio_id, created_at);
create index on public.enquiry_rate_limits (created_at);

alter table public.enquiry_rate_limits enable row level security;
-- No policies and no grants for anon/authenticated.
grant all on public.enquiry_rate_limits to service_role;

-- Rebuilt: normalises the phone, dedupes, rate-limits, returns a status.
--   'ok'           lead created
--   'duplicate'    same phone for this studio in the last 10 minutes (no new row)
--   'rate_limited' 5 per key per 10 min, 20 per key per day, or 30 per studio per hour
drop function public.submit_enquiry(text, text, text, text, date, text, text);

create function public.submit_enquiry(
  p_slug          text,
  p_name          text,
  p_phone         text,
  p_email         text default null,
  p_wedding_date  date default null,
  p_city          text default null,
  p_message       text default null,
  p_client_key    text default null
) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_studio uuid;
  v_name   text := left(btrim(coalesce(p_name, '')), 120);
  v_phone  text := public.normalize_phone(p_phone);
  v_email  text := nullif(left(btrim(coalesce(p_email, '')), 200), '');
  v_key    text := nullif(left(btrim(coalesce(p_client_key, '')), 128), '');
begin
  select id into v_studio from public.studios where slug = lower(btrim(p_slug));
  if v_studio is null then
    raise exception 'studio not found' using errcode = 'P0002';
  end if;
  if v_name = '' then
    raise exception 'name is required' using errcode = '22023';
  end if;
  if v_phone is null then
    raise exception 'invalid phone' using errcode = '22023';
  end if;
  if v_email is not null and v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    v_email := null;
  end if;

  -- One submission at a time per studio, so the counts below can't race.
  perform pg_advisory_xact_lock(hashtextextended('submit_enquiry:' || v_studio::text, 0));

  delete from public.enquiry_rate_limits where created_at < now() - interval '2 days';

  if exists (select 1 from public.leads
             where studio_id = v_studio and phone = v_phone
               and created_at > now() - interval '10 minutes') then
    return 'duplicate';
  end if;

  if v_key is not null and (
       (select count(*) from public.enquiry_rate_limits
         where key_hash = v_key and created_at > now() - interval '10 minutes') >= 5
    or (select count(*) from public.enquiry_rate_limits
         where key_hash = v_key and created_at > now() - interval '1 day') >= 20) then
    return 'rate_limited';
  end if;

  if (select count(*) from public.enquiry_rate_limits
       where studio_id = v_studio and created_at > now() - interval '1 hour') >= 30 then
    return 'rate_limited';
  end if;

  insert into public.enquiry_rate_limits (studio_id, key_hash) values (v_studio, v_key);

  insert into public.leads (studio_id, name, phone, email, wedding_date, city, raw_message, source)
  values (v_studio, v_name, v_phone, v_email, p_wedding_date,
          nullif(left(btrim(coalesce(p_city, '')), 80), ''),
          nullif(left(btrim(coalesce(p_message, '')), 4000), ''),
          'enquiry_form');
  return 'ok';
end $$;

revoke execute on function public.submit_enquiry(text, text, text, text, date, text, text, text) from public;
grant execute on function public.submit_enquiry(text, text, text, text, date, text, text, text)
  to anon, authenticated, service_role;
