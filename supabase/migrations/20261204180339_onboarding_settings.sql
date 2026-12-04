-- =====================================================================
-- Day 2: onboarding + settings
-- - studios.default_terms (default quote terms, edited in Settings → Studio)
-- - is_slug_available(): live slug check during onboarding (RLS hides other studios)
-- - save_payment_split(): atomic replace of the split, must total exactly 100%
-- - packages.items now holds crew per event template
-- - studio-assets bucket: size + MIME limits
-- =====================================================================

-- ---------- Default quote terms --------------------------------------
alter table public.studios
  add column default_terms text default
'1. The booking is confirmed only after the advance is received.
2. The advance is non-refundable if the booking is cancelled by the client.
3. Travel and stay outside the city are charged at actuals unless included above.
4. Deliverable timelines start after the last event and after the final selection from the client.
5. Raw footage and photos are kept for 6 months after delivery.';

-- ---------- Live slug check ------------------------------------------
-- Returns false for taken or malformed slugs. Signed-in users only (onboarding).
create or replace function public.is_slug_available(p_slug text)
returns boolean
language sql stable security definer set search_path = public as $$
  select lower(trim(p_slug)) ~ '^[a-z0-9][a-z0-9-]{2,40}$'
     and not exists (select 1 from public.studios s where s.slug = lower(trim(p_slug)));
$$;

revoke execute on function public.is_slug_available(text) from public, anon;
grant execute on function public.is_slug_available(text) to authenticated;

-- ---------- Payment split: replace all rows atomically ---------------
-- p_items: [{ "name": text, "percent": numeric, "anchor": due_anchor, "offset_days": int }]
-- Runs as the caller (security invoker), so RLS still limits it to owner/manager.
create or replace function public.save_payment_split(p_studio_id uuid, p_items jsonb)
returns void
language plpgsql security invoker set search_path = public as $$
declare
  v_total numeric;
begin
  if not public.has_studio_role(p_studio_id, array['owner','manager']::public.member_role[]) then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'payment split needs at least one row' using errcode = '22023';
  end if;

  select coalesce(sum((x ->> 'percent')::numeric), 0) into v_total
  from jsonb_array_elements(p_items) x;

  if v_total <> 100 then
    raise exception 'payment split must total 100%% (got %)', v_total using errcode = '22023';
  end if;

  delete from payment_split_items where studio_id = p_studio_id;

  insert into payment_split_items (studio_id, name, percent, anchor, offset_days, sort_order)
  select p_studio_id,
         trim(x ->> 'name'),
         (x ->> 'percent')::numeric,
         (x ->> 'anchor')::public.due_anchor,
         case when (x ->> 'anchor') = 'on_booking' then 0
              else coalesce((x ->> 'offset_days')::int, 0) end,
         ord::int
  from jsonb_array_elements(p_items) with ordinality as t(x, ord);
end $$;

revoke execute on function public.save_payment_split(uuid, jsonb) from public, anon;
grant execute on function public.save_payment_split(uuid, jsonb) to authenticated;

-- ---------- Packages: crew per event template ------------------------
alter table public.packages
  alter column items set default '{"events":[],"services":[],"deliverables":[]}'::jsonb;

comment on column public.packages.items is
  '{ "events": [{ "name", "crew": [{ "crew_role_id", "qty", "day": "full"|"half" }] }],
     "services": [{ "service_id", "qty" }],
     "deliverables": [{ "deliverable_type_id", "spec" }] }
   price null = use the sum of the rates.';

-- ---------- Storage limits -------------------------------------------
-- Public bucket: no SVG (can carry script). Logos + PDFs only.
update storage.buckets
set file_size_limit = 5 * 1024 * 1024,
    allowed_mime_types = array['image/png', 'image/jpeg', 'image/webp', 'application/pdf']
where id = 'studio-assets';
