-- Day 11: client portal.
--  1. project_private.portal_enabled + portal_token_rotated_at; rotate_portal_token(project)
--  2. get_portal / submit_portal_request become SERVER-ONLY (service_role). The Next.js server derives
--     an HMAC of the visitor IP and passes it in; anon/authenticated can no longer call them, so nobody
--     can pass random keys to dodge the per-IP limit. The per-token limit lives here.
--  3. get_portal returns no crew, no project status, no studio-internal ids, only http(s) gallery
--     links, only portal-sourced requests; unknown, disabled, rotated and cancelled all return null.
--  4. portal_rate_limits (service_role only); old rows purged on ~1% of calls.
--  5. get_public_quote returns portal_token only while the portal is enabled.
-- One transaction. Safe to run twice. Nothing is deleted except the two old function signatures.
begin;

-- ---------- 1. enable / rotate -----------------------------------------
alter table public.project_private
  add column if not exists portal_enabled boolean not null default true,
  add column if not exists portal_token_rotated_at timestamptz;

grant update (portal_enabled) on public.project_private to authenticated;  -- RLS: owner/manager only

create or replace function public.rotate_portal_token(p_project uuid)
returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_studio uuid;
  v_new text;
begin
  select studio_id into v_studio from public.project_private where project_id = p_project;
  if v_studio is null or not public.has_studio_role(v_studio, array['owner','manager']::public.member_role[]) then
    raise exception 'project not found';
  end if;
  v_new := public.new_token();
  update public.project_private
     set portal_token = v_new, portal_token_rotated_at = now()
   where project_id = p_project;
  return v_new;
end $$;
revoke execute on function public.rotate_portal_token(uuid) from public, anon;
grant execute on function public.rotate_portal_token(uuid) to authenticated, service_role;

-- ---------- 2. rate-limit log -------------------------------------------
create table if not exists public.portal_rate_limits (
  id          bigint generated always as identity primary key,
  kind        text not null check (kind in ('read', 'submit')),
  key_hash    text,                 -- HMAC of the visitor IP, made by the server; null if unknown
  token_hash  text not null,        -- sha256 of the token tried (the raw token is never stored)
  created_at  timestamptz not null default now()
);
create index if not exists portal_rate_limits_key_idx   on public.portal_rate_limits (kind, key_hash, created_at);
create index if not exists portal_rate_limits_token_idx on public.portal_rate_limits (kind, token_hash, created_at);
create index if not exists portal_rate_limits_created_idx on public.portal_rate_limits (created_at);
alter table public.portal_rate_limits enable row level security;
-- No policies; no grants for anon/authenticated.
revoke all on public.portal_rate_limits from public, anon, authenticated;
grant all on public.portal_rate_limits to service_role;

-- Counts, logs and (about 1 call in 100) purges. Returns true when the call is allowed.
-- Limits: read 120 per key per 10 min, 600 per token per hour;
--         submit 10 per key per 10 min, 10 per token per day.
create or replace function public._portal_allow(p_kind text, p_token text, p_key text)
returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  v_hash text := encode(sha256(convert_to(coalesce(p_token, ''), 'utf8')), 'hex');
  v_key_n int := 0;
  v_tok_n int;
begin
  if random() < 0.01 then
    delete from public.portal_rate_limits where created_at < now() - interval '2 days';
  end if;
  if p_key is not null then
    select count(*) into v_key_n from public.portal_rate_limits
     where kind = p_kind and key_hash = p_key and created_at > now() - interval '10 minutes';
  end if;
  select count(*) into v_tok_n from public.portal_rate_limits
   where kind = p_kind and token_hash = v_hash
     and created_at > now() - case p_kind when 'read' then interval '1 hour' else interval '1 day' end;
  if (p_kind = 'read' and (v_key_n >= 120 or v_tok_n >= 600))
     or (p_kind = 'submit' and (v_key_n >= 10 or v_tok_n >= 10)) then
    return false;
  end if;
  insert into public.portal_rate_limits (kind, key_hash, token_hash) values (p_kind, p_key, v_hash);
  return true;
end $$;
revoke execute on function public._portal_allow(text, text, text) from public, anon, authenticated;
grant execute on function public._portal_allow(text, text, text) to service_role;

-- ---------- 3. the two portal RPCs: server-only -------------------------
drop function if exists public.get_portal(text);
drop function if exists public.submit_portal_request(text, text, text);

-- null = no such portal (unknown, malformed, rotated, disabled or cancelled: all identical);
-- {"rate_limited": true} = slow down. Otherwise the portal.
create or replace function public.get_portal(p_token text, p_client_key text default null)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_pid uuid;
  v_studio uuid;
  v_client uuid;
  v_name text;
  v_total numeric;
begin
  if not public._portal_allow('read', p_token, p_client_key) then
    return jsonb_build_object('rate_limited', true);
  end if;
  if p_token is null or p_token !~ '^[0-9a-f]{32}$' then
    return null;
  end if;
  select p.id, p.studio_id, p.client_id, p.name, pp.total_amount
    into v_pid, v_studio, v_client, v_name, v_total
    from public.project_private pp join public.projects p on p.id = pp.project_id
   where pp.portal_token = p_token and pp.portal_enabled and p.status <> 'cancelled';
  if v_pid is null then
    return null;
  end if;

  return jsonb_build_object(
    'project', jsonb_build_object(
      'name', v_name,
      'total_amount', v_total,
      'balance', (select coalesce(sum(pay.amount - pay.paid_amount), 0)
                    from public.payments pay where pay.project_id = v_pid and pay.status <> 'waived')),
    'client_name', (select c.name from public.clients c where c.id = v_client),
    'studio', (select jsonb_build_object('name', s.name, 'logo_url', s.logo_url, 'whatsapp', s.whatsapp,
                                         'email', s.email, 'upi_id', s.upi_id, 'upi_payee_name', s.upi_payee_name)
               from public.studios s where s.id = v_studio),
    'events', coalesce((select jsonb_agg(jsonb_build_object(
                  'name', e.name, 'date', e.date, 'start_time', e.start_time, 'end_time', e.end_time,
                  'venue', e.venue, 'city', e.city)
                  order by e.date nulls last, e.sort_order)
               from public.events e where e.project_id = v_pid), '[]'::jsonb),
    'deliverables', coalesce((select jsonb_agg(jsonb_build_object(
                  'name', d.name, 'spec', d.spec, 'status', d.status, 'due_date', d.due_date,
                  'gallery_url', case when d.gallery_url ~* '^https?://' then d.gallery_url end)
                  order by d.sort_order)
               from public.deliverables d where d.project_id = v_pid and d.visible_to_client), '[]'::jsonb),
    'payments', coalesce((select jsonb_agg(jsonb_build_object(
                  'name', pay.name, 'amount', pay.amount, 'paid_amount', pay.paid_amount,
                  'due_date', pay.due_date, 'status', pay.status,
                  'overdue', (pay.status in ('due', 'partially_paid') and pay.due_date < public.today_ist()))
                  order by pay.sort_order)
               from public.payments pay where pay.project_id = v_pid and pay.status <> 'waived'), '[]'::jsonb),
    'requests', coalesce((select jsonb_agg(x.j order by x.created_at desc) from (
                  select jsonb_build_object('category', r.category, 'description', r.description,
                                            'status', r.status, 'created_at', r.created_at) as j, r.created_at
                    from public.client_requests r
                   where r.project_id = v_pid and r.source = 'portal'
                   order by r.created_at desc limit 50) x), '[]'::jsonb),
    'today', public.today_ist()
  );
end $$;
revoke execute on function public.get_portal(text, text) from public, anon, authenticated;
grant execute on function public.get_portal(text, text) to service_role;

-- 'sent' | 'rate_limited' | 'not_found' | 'invalid' | 'too_many_open'. Never raises for bad input.
create or replace function public.submit_portal_request(p_token text, p_category text, p_description text,
                                                        p_client_key text default null)
returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_pid uuid;
  v_studio uuid;
  v_cat text;
  v_desc text := trim(coalesce(p_description, ''));
begin
  if not public._portal_allow('submit', p_token, p_client_key) then
    return 'rate_limited';
  end if;
  if p_token is null or p_token !~ '^[0-9a-f]{32}$' then
    return 'not_found';
  end if;
  select p.id, p.studio_id into v_pid, v_studio
    from public.project_private pp join public.projects p on p.id = pp.project_id
   where pp.portal_token = p_token and pp.portal_enabled and p.status <> 'cancelled';
  if v_pid is null then
    return 'not_found';
  end if;
  if v_desc = '' or length(v_desc) > 1000 then
    return 'invalid';
  end if;
  if (select count(*) from public.client_requests
       where project_id = v_pid and source = 'portal' and status = 'pending') >= 20 then
    return 'too_many_open';
  end if;
  v_cat := lower(coalesce(trim(p_category), ''));
  if v_cat not in ('photos', 'video', 'album', 'other') then v_cat := 'other'; end if;
  insert into public.client_requests (studio_id, project_id, category, description, source)
  values (v_studio, v_pid, v_cat, v_desc, 'portal');
  return 'sent';
end $$;
revoke execute on function public.submit_portal_request(text, text, text, text) from public, anon, authenticated;
grant execute on function public.submit_portal_request(text, text, text, text) to service_role;

-- ---------- 4. quote page: portal link only while the portal is on ------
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
                     where pr.quote_id = q.id and q.status = 'accepted' and pp.portal_enabled),
    'today', v_today
  ) into v_result;

  return v_result;
end $function$;

commit;
