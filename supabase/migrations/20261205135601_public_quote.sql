-- =====================================================================
-- Day 5: public quote page /q/[token]
-- - get_public_quote(): read-only (no more viewed_at write), returns only what
--   the couple should see: no line prices, no lead notes/contact, no owner data
-- - mark_quote_viewed(): called by the page's JavaScript after load, so link
--   preview bots (WhatsApp unfurls) don't mark a quote viewed
-- - accept_quote(token, name, expected_total): rejects with 'quote changed'
--   if the total differs from what the couple saw. The 2-argument version is
--   dropped so the check can't be bypassed.
-- - request_quote_changes(): also rejects expired quotes
-- Expiry: a quote is valid for the whole of its valid_until day in IST
-- (expired when valid_until < today_ist()).
-- =====================================================================

-- ---------- get_public_quote -------------------------------------------
create or replace function public.get_public_quote(p_token text)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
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
    'portal_token', (select pr.portal_token from public.projects pr where pr.quote_id = q.id and q.status = 'accepted'),
    'today', v_today
  ) into v_result;

  return v_result;
end $$;

-- ---------- mark_quote_viewed ------------------------------------------
create or replace function public.mark_quote_viewed(p_token text)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_token is null or p_token !~ '^[0-9a-f]{32}$' then
    return;
  end if;
  update public.quotes set viewed_at = now()
   where public_token = p_token and viewed_at is null and status in ('sent', 'changes_requested');
end $$;

-- ---------- accept_quote(token, name, expected_total) -------------------
drop function public.accept_quote(text, text);

create function public.accept_quote(p_token text, p_name text, p_expected_total numeric)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  q          public.quotes%rowtype;
  v_name     text := left(btrim(coalesce(p_name, '')), 120);
  v_project  uuid;
  v_portal   text;
  v_pname    text;
  v_pamount  numeric;
  v_pdue     date;
begin
  if p_token is null or p_token !~ '^[0-9a-f]{32}$' then
    raise exception 'quote is not open for acceptance';
  end if;
  select * into q from quotes where public_token = p_token for update;
  if not found or q.status not in ('sent', 'changes_requested') then
    raise exception 'quote is not open for acceptance';
  end if;
  if q.valid_until is not null and q.valid_until < today_ist() then
    raise exception 'quote has expired';
  end if;
  if p_expected_total is null or q.total <> p_expected_total then
    raise exception 'quote changed';
  end if;
  if length(v_name) < 2 then
    raise exception 'please type your full name to accept';
  end if;

  update quotes
     set status = 'accepted', accepted_name = v_name, accepted_at = now(), accepted_via = 'client'
   where id = q.id;

  perform set_config('app.lead_event_note', 'Quote accepted on the link', true);
  v_project := _convert_quote(q.id);
  update leads set status = 'won', lost_reason = null where id = q.lead_id and status <> 'won';
  perform set_config('app.lead_event_note', '', true);

  select portal_token into v_portal from projects where id = v_project;
  select name, amount, due_date into v_pname, v_pamount, v_pdue
    from payments where project_id = v_project order by sort_order limit 1;

  return jsonb_build_object(
    'portal_token', v_portal,
    'first_payment', jsonb_build_object('name', v_pname, 'amount', v_pamount, 'due_date', v_pdue)
  );
end $$;

-- ---------- request_quote_changes --------------------------------------
create or replace function public.request_quote_changes(p_token text, p_message text)
returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(btrim(p_message), '') = '' then
    raise exception 'please describe the changes';
  end if;
  if p_token is null or p_token !~ '^[0-9a-f]{32}$' then
    return false;
  end if;
  update public.quotes
     set status = 'changes_requested', change_request = left(btrim(p_message), 4000),
         change_requested_at = now()
   where public_token = p_token and status in ('sent', 'changes_requested')
     and (valid_until is null or valid_until >= public.today_ist());
  return found;
end $$;

-- ---------- Privileges -------------------------------------------------
revoke execute on function public.get_public_quote(text)              from public;
revoke execute on function public.mark_quote_viewed(text)             from public;
revoke execute on function public.accept_quote(text, text, numeric)   from public;
revoke execute on function public.request_quote_changes(text, text)   from public;
grant execute on function public.get_public_quote(text)               to anon, authenticated, service_role;
grant execute on function public.mark_quote_viewed(text)              to anon, authenticated, service_role;
grant execute on function public.accept_quote(text, text, numeric)    to anon, authenticated, service_role;
grant execute on function public.request_quote_changes(text, text)    to anon, authenticated, service_role;
