-- Day 14 step 3, migration A (additive): rate-limit gate for the public pages.
-- Nothing existing changes. The six public functions are untouched here; migration B revokes anon/authenticated.
--
-- public_rate_limits + _public_allow(kind, subject, key): called ONLY by the server (service_role) before it calls
-- one of the six public functions. The key is an HMAC of the visitor IP made on the server; the subject is the
-- quote token or studio slug (stored only as sha256).
--
--   kind            per key (IP)         per subject
--   studio_read     120 / 10 min         1200 / hour (slug)
--   enquiry_submit   10 / 10 min           60 / hour (slug)
--   quote_read      300 / 10 min          600 / hour (token)
--   quote_viewed     60 / 10 min          120 / hour (token)
--   quote_accept     10 / 10 min           10 / hour (token)
--   quote_changes     5 / 10 min           10 / day  (token)
--
-- No key (IP header or secret missing): the shared bucket 'unknown' is used with 4x the per-key number, and the
-- per-subject limit still applies. Refused calls are not logged, so an attacker cannot extend their own window.
begin;

create table if not exists public.public_rate_limits (
  id          bigint generated always as identity primary key,
  kind        text not null check (kind in ('studio_read', 'enquiry_submit', 'quote_read', 'quote_viewed', 'quote_accept', 'quote_changes')),
  key_hash    text not null,        -- HMAC of the visitor IP made by the server, or 'unknown'
  token_hash  text not null,        -- sha256 of the token or slug (the raw value is never stored)
  created_at  timestamptz not null default now()
);
create index if not exists public_rate_limits_key_idx     on public.public_rate_limits (kind, key_hash, created_at);
create index if not exists public_rate_limits_subject_idx on public.public_rate_limits (kind, token_hash, created_at);
create index if not exists public_rate_limits_created_idx on public.public_rate_limits (created_at);
alter table public.public_rate_limits enable row level security;
-- No policies; no grants for anon/authenticated.
revoke all on public.public_rate_limits from public, anon, authenticated;
grant all on public.public_rate_limits to service_role;

create or replace function public._public_allow(p_kind text, p_subject text, p_key text)
returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  v_key     text := coalesce(nullif(p_key, ''), 'unknown');
  v_hash    text := encode(sha256(convert_to(coalesce(p_subject, ''), 'utf8')), 'hex');
  v_key_max int;
  v_sub_max int;
  v_sub_win interval;
  v_key_n   int;
  v_sub_n   int;
begin
  select k, s, w into v_key_max, v_sub_max, v_sub_win
    from (values
      ('studio_read',    120, 1200, interval '1 hour'),
      ('enquiry_submit',  10,   60, interval '1 hour'),
      ('quote_read',     300,  600, interval '1 hour'),
      ('quote_viewed',    60,  120, interval '1 hour'),
      ('quote_accept',    10,   10, interval '1 hour'),
      ('quote_changes',    5,   10, interval '1 day')
    ) as t(kind, k, s, w)
   where t.kind = p_kind;
  if v_key_max is null then raise exception 'unknown rate-limit kind'; end if;
  if v_key = 'unknown' then v_key_max := v_key_max * 4; end if;

  if random() < 0.01 then
    delete from public.public_rate_limits where created_at < now() - interval '2 days';
  end if;

  -- one caller at a time per key, so two parallel requests can't both slip under the limit
  perform pg_advisory_xact_lock(hashtextextended(p_kind || ':' || v_key, 0));

  select count(*) into v_key_n from public.public_rate_limits
   where kind = p_kind and key_hash = v_key and created_at > now() - interval '10 minutes';
  select count(*) into v_sub_n from public.public_rate_limits
   where kind = p_kind and token_hash = v_hash and created_at > now() - v_sub_win;
  if v_key_n >= v_key_max or v_sub_n >= v_sub_max then
    return false;
  end if;
  insert into public.public_rate_limits (kind, key_hash, token_hash) values (p_kind, v_key, v_hash);
  return true;
end $$;
revoke execute on function public._public_allow(text, text, text) from public, anon, authenticated;
grant execute on function public._public_allow(text, text, text) to service_role;

commit;
