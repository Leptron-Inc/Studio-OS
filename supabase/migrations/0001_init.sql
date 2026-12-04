-- =====================================================================
-- Studio OS — 0001_init.sql
-- Core schema, row level security, and public RPCs for v1.
-- Every business table carries studio_id; RLS limits each studio to its own rows.
-- Public pages (enquiry form, quote link, client portal) use the
-- security-definer functions at the bottom, never direct table access.
-- =====================================================================

-- ---------- Enums ----------------------------------------------------
create type public.member_role        as enum ('owner', 'manager', 'crew');
create type public.lead_status        as enum ('new', 'contacted', 'quoted', 'won', 'lost');
create type public.quote_status       as enum ('draft', 'sent', 'changes_requested', 'accepted', 'expired');
create type public.project_status     as enum ('active', 'completed', 'archived', 'cancelled');
create type public.payment_status     as enum ('due', 'partially_paid', 'paid', 'waived');
create type public.deliverable_status as enum ('not_started', 'in_progress', 'review', 'done');
create type public.request_status     as enum ('pending', 'done');
create type public.member_type        as enum ('in_house', 'freelancer');
create type public.due_anchor         as enum ('on_booking', 'before_first_event', 'after_last_event');
create type public.line_kind          as enum ('crew', 'service', 'deliverable', 'custom');
create type public.payout_status      as enum ('pending', 'paid');

-- Short helper for random URL tokens (32 hex chars, no extension needed)
create or replace function public.new_token()
returns text language sql volatile as $$
  select replace(gen_random_uuid()::text, '-', '');
$$;

-- Today's date in India
create or replace function public.today_ist()
returns date language sql stable as $$
  select (now() at time zone 'Asia/Kolkata')::date;
$$;

-- ---------- Studios, people ------------------------------------------
create table public.studios (
  id                   uuid primary key default gen_random_uuid(),
  name                 text not null,
  slug                 text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{2,40}$'),
  logo_url             text,
  whatsapp             text,
  email                text,
  address              text,
  city                 text,
  gstin                text,
  upi_id               text,
  upi_payee_name       text,
  plan                 text not null default 'free',
  onboarding_completed boolean not null default false,
  survey               jsonb not null default '{}'::jsonb,
  created_by           uuid references auth.users(id),
  created_at           timestamptz not null default now()
);

create table public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  full_name   text,
  email       text,
  phone       text,
  avatar_url  text,
  created_at  timestamptz not null default now()
);

create table public.studio_members (
  id          uuid primary key default gen_random_uuid(),
  studio_id   uuid not null references public.studios(id) on delete cascade,
  user_id     uuid not null references auth.users(id) on delete cascade,
  role        public.member_role not null default 'manager',
  created_at  timestamptz not null default now(),
  unique (studio_id, user_id)
);

-- ---------- Studio settings ------------------------------------------
create table public.crew_roles (
  id             uuid primary key default gen_random_uuid(),
  studio_id      uuid not null references public.studios(id) on delete cascade,
  name           text not null,
  full_day_rate  numeric(12,2) not null default 0,
  half_day_rate  numeric(12,2) not null default 0,
  sort_order     int not null default 0,
  created_at     timestamptz not null default now()
);

create table public.services (
  id          uuid primary key default gen_random_uuid(),
  studio_id   uuid not null references public.studios(id) on delete cascade,
  name        text not null,
  input_type  text not null default 'checkbox' check (input_type in ('checkbox', 'number', 'text')),
  price       numeric(12,2) not null default 0,
  sort_order  int not null default 0,
  created_at  timestamptz not null default now()
);

create table public.deliverable_types (
  id               uuid primary key default gen_random_uuid(),
  studio_id        uuid not null references public.studios(id) on delete cascade,
  name             text not null,
  default_spec     text,
  turnaround_days  int check (turnaround_days >= 0),
  price            numeric(12,2) not null default 0,
  sort_order       int not null default 0,
  created_at       timestamptz not null default now()
);

-- items: { "crew": [{ "crew_role_id", "qty", "day": "full"|"half" }],
--          "services": [{ "service_id", "qty" }],
--          "deliverables": [{ "deliverable_type_id", "spec" }] }
create table public.packages (
  id           uuid primary key default gen_random_uuid(),
  studio_id    uuid not null references public.studios(id) on delete cascade,
  name         text not null,
  description  text,
  price        numeric(12,2),
  items        jsonb not null default '{"crew":[],"services":[],"deliverables":[]}'::jsonb,
  sort_order   int not null default 0,
  created_at   timestamptz not null default now()
);

create table public.payment_split_items (
  id           uuid primary key default gen_random_uuid(),
  studio_id    uuid not null references public.studios(id) on delete cascade,
  name         text not null,
  percent      numeric(5,2) not null check (percent > 0 and percent <= 100),
  anchor       public.due_anchor not null,
  offset_days  int not null default 0 check (offset_days >= 0),
  sort_order   int not null default 0
);

create table public.team_members (
  id                    uuid primary key default gen_random_uuid(),
  studio_id             uuid not null references public.studios(id) on delete cascade,
  user_id               uuid references auth.users(id) on delete set null,  -- set when they get a login
  name                  text not null,
  phone                 text,
  role_title            text,
  member_type           public.member_type not null default 'in_house',
  default_crew_role_id  uuid references public.crew_roles(id) on delete set null,
  day_rate              numeric(12,2),
  priority              int not null default 0,       -- freelancer bench order (lower = call first)
  show_phone_to_client  boolean not null default false,
  active                boolean not null default true,
  created_at            timestamptz not null default now()
);

-- ---------- Sales: clients, leads, quotes ----------------------------
create table public.clients (
  id            uuid primary key default gen_random_uuid(),
  studio_id     uuid not null references public.studios(id) on delete cascade,
  name          text not null,
  partner_name  text,
  phone         text,
  email         text,
  city          text,
  notes         text,
  created_at    timestamptz not null default now()
);

create table public.leads (
  id            uuid primary key default gen_random_uuid(),
  studio_id     uuid not null references public.studios(id) on delete cascade,
  client_id     uuid references public.clients(id) on delete set null,
  name          text not null,
  partner_name  text,
  phone         text,
  email         text,
  city          text,
  wedding_date  date,
  budget        numeric(12,2),
  source        text not null default 'manual',  -- manual | enquiry_form | instagram | referral | ai_paste | csv | other
  status        public.lead_status not null default 'new',
  events_note   text,                             -- free text: "Haldi 28 Dec, Wedding 30 Dec"
  raw_message   text,                             -- original pasted chat for AI intake
  notes         text,
  lost_reason   text,
  follow_up_on  date,
  created_at    timestamptz not null default now()
);

create table public.quotes (
  id                   uuid primary key default gen_random_uuid(),
  studio_id            uuid not null references public.studios(id) on delete cascade,
  lead_id              uuid references public.leads(id) on delete set null,
  client_id            uuid references public.clients(id) on delete set null,
  public_token         text not null unique default public.new_token(),
  status               public.quote_status not null default 'draft',
  title                text not null,
  subtotal             numeric(12,2) not null default 0,
  discount             numeric(12,2) not null default 0,
  tax_percent          numeric(5,2)  not null default 0,
  total                numeric(12,2) not null default 0,
  valid_until          date,
  notes                text,
  terms                text,
  sent_at              timestamptz,
  viewed_at            timestamptz,
  accepted_name        text,
  accepted_at          timestamptz,
  change_request       text,
  change_requested_at  timestamptz,
  created_at           timestamptz not null default now()
);

create table public.quote_events (
  id          uuid primary key default gen_random_uuid(),
  studio_id   uuid not null references public.studios(id) on delete cascade,
  quote_id    uuid not null references public.quotes(id) on delete cascade,
  name        text not null,
  date        date,
  start_time  time,
  end_time    time,
  venue       text,
  city        text,
  sort_order  int not null default 0
);

-- ref_id points at crew_roles / services / deliverable_types depending on kind
create table public.quote_lines (
  id              uuid primary key default gen_random_uuid(),
  studio_id       uuid not null references public.studios(id) on delete cascade,
  quote_id        uuid not null references public.quotes(id) on delete cascade,
  quote_event_id  uuid references public.quote_events(id) on delete cascade,  -- crew lines belong to an event
  kind            public.line_kind not null,
  ref_id          uuid,
  description     text not null,
  spec            text,
  qty             numeric(10,2) not null default 1 check (qty > 0),
  unit_price      numeric(12,2) not null default 0,
  amount          numeric(12,2) not null default 0,
  sort_order      int not null default 0
);

-- ---------- Delivery: projects, events, crew, deliverables -----------
create table public.projects (
  id            uuid primary key default gen_random_uuid(),
  studio_id     uuid not null references public.studios(id) on delete cascade,
  client_id     uuid references public.clients(id) on delete set null,
  quote_id      uuid unique references public.quotes(id) on delete set null,
  lead_id       uuid references public.leads(id) on delete set null,
  name          text not null,
  type          text not null default 'wedding',
  status        public.project_status not null default 'active',
  total_amount  numeric(12,2) not null default 0,
  portal_token  text not null unique default public.new_token(),
  notes         text,
  created_at    timestamptz not null default now()
);

create table public.events (
  id          uuid primary key default gen_random_uuid(),
  studio_id   uuid not null references public.studios(id) on delete cascade,
  project_id  uuid not null references public.projects(id) on delete cascade,
  name        text not null,
  date        date,
  start_time  time,
  end_time    time,
  venue       text,
  city        text,
  notes       text,
  sort_order  int not null default 0
);

-- one row = one crew slot at one event (e.g. "Candid Photographer #2")
create table public.event_crew (
  id              uuid primary key default gen_random_uuid(),
  studio_id       uuid not null references public.studios(id) on delete cascade,
  event_id        uuid not null references public.events(id) on delete cascade,
  crew_role_id    uuid references public.crew_roles(id) on delete set null,
  team_member_id  uuid references public.team_members(id) on delete set null,
  slot_label      text not null,
  call_time       time,
  confirmed       boolean not null default false,
  created_at      timestamptz not null default now()
);

create table public.deliverables (
  id                   uuid primary key default gen_random_uuid(),
  studio_id            uuid not null references public.studios(id) on delete cascade,
  project_id           uuid not null references public.projects(id) on delete cascade,
  deliverable_type_id  uuid references public.deliverable_types(id) on delete set null,
  name                 text not null,
  spec                 text,
  assigned_to          uuid references public.team_members(id) on delete set null,
  status               public.deliverable_status not null default 'not_started',
  due_date             date,
  gallery_url          text,
  visible_to_client    boolean not null default true,
  completed_at         timestamptz,
  sort_order           int not null default 0,
  created_at           timestamptz not null default now()
);

create table public.footage_logs (
  id                uuid primary key default gen_random_uuid(),
  studio_id         uuid not null references public.studios(id) on delete cascade,
  event_id          uuid not null references public.events(id) on delete cascade,
  event_crew_id     uuid references public.event_crew(id) on delete set null,
  label             text not null,          -- "Candid Photographer #1"
  storage_location  text,                   -- "SSD 1"
  remark            text,                   -- "2 cards"
  recorded          boolean not null default false,
  updated_at        timestamptz not null default now()
);

create table public.client_requests (
  id            uuid primary key default gen_random_uuid(),
  studio_id     uuid not null references public.studios(id) on delete cascade,
  project_id    uuid not null references public.projects(id) on delete cascade,
  category      text not null default 'other',   -- photos | video | album | other
  description   text not null,
  assigned_to   uuid references public.team_members(id) on delete set null,
  status        public.request_status not null default 'pending',
  source        text not null default 'studio' check (source in ('studio', 'portal')),
  created_at    timestamptz not null default now(),
  completed_at  timestamptz
);

-- ---------- Money: payments, expenses, payouts -----------------------
create table public.payments (
  id           uuid primary key default gen_random_uuid(),
  studio_id    uuid not null references public.studios(id) on delete cascade,
  project_id   uuid not null references public.projects(id) on delete cascade,
  name         text not null,
  percent      numeric(5,2),
  amount       numeric(12,2) not null check (amount >= 0),
  due_date     date,
  status       public.payment_status not null default 'due',
  paid_amount  numeric(12,2) not null default 0 check (paid_amount >= 0),
  paid_at      timestamptz,
  method       text,          -- upi | cash | bank | card | razorpay
  reference    text,
  notes        text,
  sort_order   int not null default 0,
  created_at   timestamptz not null default now()
);

create table public.expenses (
  id           uuid primary key default gen_random_uuid(),
  studio_id    uuid not null references public.studios(id) on delete cascade,
  project_id   uuid references public.projects(id) on delete set null,  -- null = company expense
  category     text not null default 'other',  -- travel | equipment | food | album | software | rent | other
  description  text,
  amount       numeric(12,2) not null check (amount >= 0),
  spent_on     date not null default public.today_ist(),
  created_at   timestamptz not null default now()
);

create table public.crew_payouts (
  id              uuid primary key default gen_random_uuid(),
  studio_id       uuid not null references public.studios(id) on delete cascade,
  project_id      uuid references public.projects(id) on delete set null,
  team_member_id  uuid references public.team_members(id) on delete set null,
  event_crew_id   uuid references public.event_crew(id) on delete set null,
  amount          numeric(12,2) not null check (amount >= 0),
  status          public.payout_status not null default 'pending',
  paid_at         timestamptz,
  notes           text,
  created_at      timestamptz not null default now()
);

-- ---------- Indexes --------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array[
    'studio_members','crew_roles','services','deliverable_types','packages','payment_split_items',
    'team_members','clients','leads','quotes','quote_events','quote_lines','projects','events',
    'event_crew','deliverables','footage_logs','client_requests','payments','expenses','crew_payouts'
  ] loop
    execute format('create index on public.%I (studio_id)', t);
  end loop;
end $$;

create index on public.studio_members (user_id);
create index on public.leads (studio_id, status);
create index on public.quote_events (quote_id);
create index on public.quote_lines (quote_id);
create index on public.events (project_id);
create index on public.events (studio_id, date);
create index on public.event_crew (event_id);
create index on public.event_crew (team_member_id);
create index on public.deliverables (project_id);
create index on public.payments (project_id);
create index on public.payments (studio_id, status, due_date);
create index on public.client_requests (project_id);

-- ---------- Access helpers ------------------------------------------
create or replace function public.is_studio_member(p_studio_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.studio_members m
    where m.studio_id = p_studio_id and m.user_id = auth.uid()
  );
$$;

create or replace function public.has_studio_role(p_studio_id uuid, p_roles public.member_role[])
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.studio_members m
    where m.studio_id = p_studio_id and m.user_id = auth.uid() and m.role = any (p_roles)
  );
$$;

-- ---------- Row level security --------------------------------------
alter table public.studios        enable row level security;
alter table public.profiles       enable row level security;
alter table public.studio_members enable row level security;

create policy studios_select on public.studios for select to authenticated
  using (public.is_studio_member(id));
create policy studios_update on public.studios for update to authenticated
  using (public.has_studio_role(id, array['owner','manager']::public.member_role[]))
  with check (public.has_studio_role(id, array['owner','manager']::public.member_role[]));
-- studios are created only through create_studio()

create policy profiles_select on public.profiles for select to authenticated
  using (
    id = auth.uid()
    or exists (
      select 1 from public.studio_members a
      join public.studio_members b on b.studio_id = a.studio_id
      where a.user_id = auth.uid() and b.user_id = profiles.id
    )
  );
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

create policy members_select on public.studio_members for select to authenticated
  using (public.is_studio_member(studio_id));
create policy members_owner_write on public.studio_members for all to authenticated
  using (public.has_studio_role(studio_id, array['owner']::public.member_role[]))
  with check (public.has_studio_role(studio_id, array['owner']::public.member_role[]));

do $$
declare t text;
begin
  -- Operations: every member of the studio (owner, manager, crew) can read and write
  foreach t in array array['projects','events','event_crew','deliverables','client_requests','footage_logs'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy members_all on public.%I for all to authenticated
         using (public.is_studio_member(studio_id)) with check (public.is_studio_member(studio_id))', t);
  end loop;

  -- Settings + roster: everyone reads, owner/manager write
  foreach t in array array['crew_roles','services','deliverable_types','team_members'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy members_read on public.%I for select to authenticated
         using (public.is_studio_member(studio_id))', t);
    execute format(
      'create policy managers_write on public.%I for all to authenticated
         using (public.has_studio_role(studio_id, array[''owner'',''manager'']::public.member_role[]))
         with check (public.has_studio_role(studio_id, array[''owner'',''manager'']::public.member_role[]))', t);
  end loop;

  -- Sales + money: owner/manager only (crew never sees these)
  foreach t in array array['clients','leads','quotes','quote_events','quote_lines','packages',
                           'payment_split_items','payments','expenses','crew_payouts'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy managers_all on public.%I for all to authenticated
         using (public.has_studio_role(studio_id, array[''owner'',''manager'']::public.member_role[]))
         with check (public.has_studio_role(studio_id, array[''owner'',''manager'']::public.member_role[]))', t);
  end loop;
end $$;

-- Note: crew can read projects but not total_amount-related tables. The UI must not show
-- projects.total_amount to crew; if that becomes a concern, move it to a manager-only table.

-- ---------- New user -> profile -------------------------------------
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, email, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
    new.email,
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (id) do nothing;
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- Onboarding: create a studio with sensible defaults -------
create or replace function public.create_studio(
  p_name      text,
  p_slug      text,
  p_whatsapp  text default null,
  p_city      text default null
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_id uuid;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;

  insert into studios (name, slug, whatsapp, city, created_by)
  values (trim(p_name), lower(trim(p_slug)), p_whatsapp, p_city, auth.uid())
  returning id into v_id;

  insert into studio_members (studio_id, user_id, role) values (v_id, auth.uid(), 'owner');

  insert into crew_roles (studio_id, name, sort_order) values
    (v_id, 'Candid Photographer', 1),
    (v_id, 'Traditional Photographer', 2),
    (v_id, 'Cinematographer', 3),
    (v_id, 'Traditional Videographer', 4),
    (v_id, 'Drone Operator', 5),
    (v_id, 'Assistant', 6);

  insert into services (studio_id, name, input_type, sort_order) values
    (v_id, 'LED Screen', 'checkbox', 1),
    (v_id, 'Live Streaming', 'checkbox', 2),
    (v_id, 'Pre-wedding Shoot', 'checkbox', 3);

  insert into deliverable_types (studio_id, name, default_spec, turnaround_days, sort_order) values
    (v_id, 'Edited Photos',       '500 photos',  30, 1),
    (v_id, 'Highlight Film',      '4-5 minutes', 45, 2),
    (v_id, 'Teaser / Reel',       '60 seconds',  10, 3),
    (v_id, 'Documentary Film',    'Full length', 60, 4),
    (v_id, 'Album',               '12x36, 40 sheets', 75, 5);

  -- Fixes the common gap in other tools: final payment is tied to delivery, not the event
  insert into payment_split_items (studio_id, name, percent, anchor, offset_days, sort_order) values
    (v_id, 'Advance (booking)',  50, 'on_booking',          0,  1),
    (v_id, 'Before first event', 40, 'before_first_event',  7,  2),
    (v_id, 'On delivery',        10, 'after_last_event',    45, 3);

  return v_id;
end $$;

-- ---------- Quote -> project conversion (internal) -------------------
create or replace function public._convert_quote(p_quote_id uuid)
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  q          public.quotes%rowtype;
  l          public.leads%rowtype;
  v_client   uuid;
  v_project  uuid;
  v_first    date;
  v_last     date;
  v_map      jsonb := '{}'::jsonb;
  v_new_ev   uuid;
  e          record;
  ln         record;
  s          record;
  i          int;
  v_total    numeric;
  v_running  numeric := 0;
  v_amount   numeric;
  v_count    int;
  v_idx      int := 0;
  v_due      date;
begin
  select * into q from quotes where id = p_quote_id for update;
  if not found then
    raise exception 'quote not found';
  end if;

  select id into v_project from projects where quote_id = q.id;
  if v_project is not null then
    return v_project;  -- already converted
  end if;

  v_client := q.client_id;
  if v_client is null and q.lead_id is not null then
    select * into l from leads where id = q.lead_id;
    v_client := l.client_id;
    if v_client is null then
      insert into clients (studio_id, name, partner_name, phone, email, city)
      values (q.studio_id, l.name, l.partner_name, l.phone, l.email, l.city)
      returning id into v_client;
    end if;
    update leads set client_id = v_client, status = 'won' where id = l.id;
  end if;
  if v_client is null then
    raise exception 'quote has no client or lead';
  end if;
  update quotes set client_id = v_client where id = q.id;

  insert into projects (studio_id, client_id, quote_id, lead_id, name, total_amount)
  values (q.studio_id, v_client, q.id, q.lead_id, q.title, q.total)
  returning id into v_project;

  for e in select * from quote_events where quote_id = q.id order by sort_order, date loop
    insert into events (studio_id, project_id, name, date, start_time, end_time, venue, city, sort_order)
    values (q.studio_id, v_project, e.name, e.date, e.start_time, e.end_time, e.venue, e.city, e.sort_order)
    returning id into v_new_ev;
    v_map := v_map || jsonb_build_object(e.id::text, v_new_ev);
  end loop;

  select min(date), max(date) into v_first, v_last from events where project_id = v_project;

  -- crew lines -> one event_crew slot per unit
  for ln in
    select * from quote_lines
    where quote_id = q.id and kind = 'crew' and quote_event_id is not null
    order by sort_order
  loop
    for i in 1 .. greatest(ceil(ln.qty)::int, 1) loop
      insert into event_crew (studio_id, event_id, crew_role_id, slot_label)
      values (
        q.studio_id,
        (v_map ->> ln.quote_event_id::text)::uuid,
        ln.ref_id,
        case when ln.qty > 1 then ln.description || ' #' || i else ln.description end
      );
    end loop;
  end loop;

  -- deliverable lines -> deliverables with due dates from turnaround
  insert into deliverables (studio_id, project_id, deliverable_type_id, name, spec, due_date, sort_order)
  select q.studio_id, v_project, dt.id, ql.description, coalesce(ql.spec, dt.default_spec),
         case when v_last is not null and dt.turnaround_days is not null
              then v_last + dt.turnaround_days end,
         ql.sort_order
  from quote_lines ql
  left join deliverable_types dt on dt.id = ql.ref_id
  where ql.quote_id = q.id and ql.kind = 'deliverable';

  -- payment schedule from the studio's split (last instalment absorbs rounding)
  v_total := coalesce(q.total, 0);
  select count(*) into v_count from payment_split_items where studio_id = q.studio_id;
  for s in select * from payment_split_items where studio_id = q.studio_id order by sort_order loop
    v_idx := v_idx + 1;
    if v_idx = v_count then
      v_amount := v_total - v_running;
    else
      v_amount := round(v_total * s.percent / 100);
      v_running := v_running + v_amount;
    end if;
    v_due := case s.anchor
      when 'on_booking'         then today_ist() + s.offset_days
      when 'before_first_event' then coalesce(v_first, today_ist()) - s.offset_days
      when 'after_last_event'   then coalesce(v_last,  today_ist()) + s.offset_days
    end;
    insert into payments (studio_id, project_id, name, percent, amount, due_date, sort_order)
    values (q.studio_id, v_project, s.name, s.percent, v_amount, v_due, s.sort_order);
  end loop;

  return v_project;
end $$;

-- Studio-side "convert to project" button (owner/manager only)
create or replace function public.convert_quote_to_project(p_quote_id uuid)
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_studio uuid;
begin
  select studio_id into v_studio from quotes where id = p_quote_id;
  if v_studio is null or not has_studio_role(v_studio, array['owner','manager']::member_role[]) then
    raise exception 'not allowed';
  end if;
  update quotes set status = 'accepted', accepted_at = coalesce(accepted_at, now())
  where id = p_quote_id and status <> 'accepted';
  return _convert_quote(p_quote_id);
end $$;

-- ---------- Public RPCs (anon) ---------------------------------------
-- 1. Enquiry form at /e/[slug]
create or replace function public.submit_enquiry(
  p_slug          text,
  p_name          text,
  p_phone         text,
  p_email         text default null,
  p_wedding_date  date default null,
  p_city          text default null,
  p_message       text default null
) returns boolean
language plpgsql security definer set search_path = public as $$
declare
  v_studio uuid;
begin
  select id into v_studio from studios where slug = lower(p_slug);
  if v_studio is null then
    raise exception 'studio not found';
  end if;
  if coalesce(trim(p_name), '') = '' or coalesce(trim(p_phone), '') = '' then
    raise exception 'name and phone are required';
  end if;
  insert into leads (studio_id, name, phone, email, wedding_date, city, raw_message, source)
  values (v_studio, left(trim(p_name), 120), left(trim(p_phone), 20), left(p_email, 200),
          p_wedding_date, left(p_city, 80), left(p_message, 4000), 'enquiry_form');
  return true;
end $$;

-- 2. Quote link at /q/[token]
create or replace function public.get_public_quote(p_token text)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  q public.quotes%rowtype;
  v_result jsonb;
begin
  select * into q from quotes where public_token = p_token and status <> 'draft';
  if not found then
    return null;
  end if;

  update quotes set viewed_at = coalesce(viewed_at, now()) where id = q.id;

  select jsonb_build_object(
    'quote', jsonb_build_object(
      'title', q.title, 'status', q.status, 'subtotal', q.subtotal, 'discount', q.discount,
      'tax_percent', q.tax_percent, 'total', q.total, 'valid_until', q.valid_until,
      'notes', q.notes, 'terms', q.terms, 'accepted_name', q.accepted_name,
      'accepted_at', q.accepted_at),
    'client_name', (select coalesce(c.name, l.name)
                    from (select 1) x
                    left join clients c on c.id = q.client_id
                    left join leads   l on l.id = q.lead_id),
    'studio', (select jsonb_build_object('name', s.name, 'logo_url', s.logo_url, 'whatsapp', s.whatsapp,
                                         'email', s.email, 'city', s.city,
                                         'upi_id', s.upi_id, 'upi_payee_name', s.upi_payee_name)
               from studios s where s.id = q.studio_id),
    'events', coalesce((select jsonb_agg(jsonb_build_object(
                  'id', e.id, 'name', e.name, 'date', e.date, 'start_time', e.start_time,
                  'end_time', e.end_time, 'venue', e.venue, 'city', e.city)
                  order by e.sort_order, e.date)
               from quote_events e where e.quote_id = q.id), '[]'::jsonb),
    'lines', coalesce((select jsonb_agg(jsonb_build_object(
                  'event_id', ql.quote_event_id, 'kind', ql.kind, 'description', ql.description,
                  'spec', ql.spec, 'qty', ql.qty, 'amount', ql.amount)
                  order by ql.sort_order)
               from quote_lines ql where ql.quote_id = q.id), '[]'::jsonb),
    'payment_plan', coalesce((select jsonb_agg(jsonb_build_object(
                  'name', p.name, 'percent', p.percent, 'anchor', p.anchor, 'offset_days', p.offset_days)
                  order by p.sort_order)
               from payment_split_items p where p.studio_id = q.studio_id), '[]'::jsonb),
    'portal_token', (select pr.portal_token from projects pr where pr.quote_id = q.id)
  ) into v_result;

  return v_result;
end $$;

create or replace function public.accept_quote(p_token text, p_name text)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  q          public.quotes%rowtype;
  v_project  uuid;
  v_portal   text;
  v_pname    text;
  v_pamount  numeric;
  v_pdue     date;
begin
  select * into q from quotes where public_token = p_token for update;
  if not found or q.status not in ('sent', 'changes_requested') then
    raise exception 'quote is not open for acceptance';
  end if;
  if q.valid_until is not null and q.valid_until < today_ist() then
    raise exception 'quote has expired';
  end if;
  if coalesce(trim(p_name), '') = '' then
    raise exception 'please type your full name to accept';
  end if;

  update quotes
     set status = 'accepted', accepted_name = left(trim(p_name), 120), accepted_at = now()
   where id = q.id;

  v_project := _convert_quote(q.id);

  select portal_token into v_portal from projects where id = v_project;
  select name, amount, due_date into v_pname, v_pamount, v_pdue
    from payments where project_id = v_project order by sort_order limit 1;

  return jsonb_build_object(
    'portal_token', v_portal,
    'first_payment', jsonb_build_object('name', v_pname, 'amount', v_pamount, 'due_date', v_pdue)
  );
end $$;

create or replace function public.request_quote_changes(p_token text, p_message text)
returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(trim(p_message), '') = '' then
    raise exception 'please describe the changes';
  end if;
  update quotes
     set status = 'changes_requested', change_request = left(trim(p_message), 4000),
         change_requested_at = now()
   where public_token = p_token and status in ('sent', 'changes_requested');
  return found;
end $$;

-- 3. Client portal at /p/[token]
create or replace function public.get_portal(p_token text)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  pr public.projects%rowtype;
begin
  select * into pr from projects where portal_token = p_token and status <> 'cancelled';
  if not found then
    return null;
  end if;

  return jsonb_build_object(
    'project', jsonb_build_object('name', pr.name, 'status', pr.status, 'total_amount', pr.total_amount),
    'client_name', (select c.name from clients c where c.id = pr.client_id),
    'studio', (select jsonb_build_object('name', s.name, 'logo_url', s.logo_url, 'whatsapp', s.whatsapp,
                                         'email', s.email, 'upi_id', s.upi_id,
                                         'upi_payee_name', s.upi_payee_name)
               from studios s where s.id = pr.studio_id),
    'events', coalesce((select jsonb_agg(jsonb_build_object(
                  'name', e.name, 'date', e.date, 'start_time', e.start_time, 'end_time', e.end_time,
                  'venue', e.venue, 'city', e.city,
                  'crew', coalesce((select jsonb_agg(jsonb_build_object(
                              'role', ec.slot_label,
                              'name', tm.name,
                              'phone', case when tm.show_phone_to_client then tm.phone end)
                              order by ec.slot_label)
                            from event_crew ec
                            join team_members tm on tm.id = ec.team_member_id
                            where ec.event_id = e.id), '[]'::jsonb))
                  order by e.date nulls last, e.sort_order)
               from events e where e.project_id = pr.id), '[]'::jsonb),
    'deliverables', coalesce((select jsonb_agg(jsonb_build_object(
                  'name', d.name, 'spec', d.spec, 'status', d.status, 'due_date', d.due_date,
                  'gallery_url', d.gallery_url)
                  order by d.sort_order)
               from deliverables d where d.project_id = pr.id and d.visible_to_client), '[]'::jsonb),
    'payments', coalesce((select jsonb_agg(jsonb_build_object(
                  'name', p.name, 'amount', p.amount, 'paid_amount', p.paid_amount,
                  'due_date', p.due_date, 'status', p.status,
                  'overdue', (p.status in ('due', 'partially_paid') and p.due_date < today_ist()))
                  order by p.sort_order)
               from payments p where p.project_id = pr.id and p.status <> 'waived'), '[]'::jsonb),
    'requests', coalesce((select jsonb_agg(jsonb_build_object(
                  'category', r.category, 'description', r.description, 'status', r.status,
                  'created_at', r.created_at)
                  order by r.created_at desc)
               from client_requests r where r.project_id = pr.id), '[]'::jsonb)
  );
end $$;

create or replace function public.submit_portal_request(p_token text, p_category text, p_description text)
returns boolean
language plpgsql security definer set search_path = public as $$
declare
  pr public.projects%rowtype;
begin
  select * into pr from projects where portal_token = p_token and status <> 'cancelled';
  if not found then
    raise exception 'project not found';
  end if;
  if coalesce(trim(p_description), '') = '' then
    raise exception 'please describe your request';
  end if;
  insert into client_requests (studio_id, project_id, category, description, source)
  values (pr.studio_id, pr.id, coalesce(nullif(p_category, ''), 'other'),
          left(trim(p_description), 4000), 'portal');
  return true;
end $$;

-- ---------- Function permissions ------------------------------------
-- Supabase grants EXECUTE to anon/authenticated by default; lock everything down, then open what's needed.
revoke execute on function public._convert_quote(uuid) from public, anon, authenticated;
revoke execute on function public.create_studio(text, text, text, text) from public, anon;
revoke execute on function public.convert_quote_to_project(uuid) from public, anon;
revoke execute on function public.is_studio_member(uuid) from public, anon;
revoke execute on function public.has_studio_role(uuid, public.member_role[]) from public, anon;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

grant execute on function public.create_studio(text, text, text, text) to authenticated;
grant execute on function public.convert_quote_to_project(uuid) to authenticated;
grant execute on function public.is_studio_member(uuid) to authenticated;
grant execute on function public.has_studio_role(uuid, public.member_role[]) to authenticated;

grant execute on function public.submit_enquiry(text, text, text, text, date, text, text) to anon, authenticated;
grant execute on function public.get_public_quote(text) to anon, authenticated;
grant execute on function public.accept_quote(text, text) to anon, authenticated;
grant execute on function public.request_quote_changes(text, text) to anon, authenticated;
grant execute on function public.get_portal(text) to anon, authenticated;
grant execute on function public.submit_portal_request(text, text, text) to anon, authenticated;

-- ---------- Views (respect RLS of the caller) ------------------------
-- Same crew member booked on two different events on the same date
create view public.v_crew_clashes with (security_invoker = true) as
select a.studio_id,
       a.team_member_id,
       ev_a.date,
       a.id     as event_crew_id,
       ev_a.id  as event_id,
       b.id     as clashing_event_crew_id,
       ev_b.id  as clashing_event_id
from public.event_crew a
join public.events ev_a on ev_a.id = a.event_id
join public.event_crew b on b.team_member_id = a.team_member_id and b.id <> a.id
join public.events ev_b on ev_b.id = b.event_id and ev_b.id <> ev_a.id and ev_b.date = ev_a.date
where a.team_member_id is not null;

-- Real profit per wedding (owner/manager only, because payments/expenses/payouts are manager-only)
create view public.v_project_finance with (security_invoker = true) as
select p.id as project_id,
       p.studio_id,
       p.name,
       p.status,
       p.total_amount,
       pay.received,
       pay.balance_due,
       pay.overdue,
       pay.next_due_date,
       coalesce(po.payouts, 0)  as crew_payouts,
       coalesce(ex.expenses, 0) as expenses,
       pay.received - coalesce(po.payouts, 0) - coalesce(ex.expenses, 0) as profit
from public.projects p
cross join lateral (
  select coalesce(sum(x.paid_amount), 0) as received,
         coalesce(sum(x.amount - x.paid_amount) filter (where x.status <> 'waived'), 0) as balance_due,
         coalesce(sum(x.amount - x.paid_amount)
                  filter (where x.status in ('due', 'partially_paid') and x.due_date < public.today_ist()), 0) as overdue,
         min(x.due_date) filter (where x.status in ('due', 'partially_paid')) as next_due_date
  from public.payments x where x.project_id = p.id
) pay
left join lateral (select sum(c.amount) as payouts from public.crew_payouts c where c.project_id = p.id) po on true
left join lateral (select sum(e.amount) as expenses from public.expenses e where e.project_id = p.id) ex on true;

-- ---------- Storage: logos, PDFs ------------------------------------
-- Files go under <studio_id>/... ; public read (logos appear on quote links and portals)
insert into storage.buckets (id, name, public)
values ('studio-assets', 'studio-assets', true)
on conflict (id) do nothing;

create policy studio_assets_write on storage.objects for all to authenticated
  using (
    bucket_id = 'studio-assets'
    and exists (select 1 from public.studio_members m
                where m.user_id = auth.uid() and m.studio_id::text = (storage.foldername(name))[1])
  )
  with check (
    bucket_id = 'studio-assets'
    and exists (select 1 from public.studio_members m
                where m.user_id = auth.uid() and m.studio_id::text = (storage.foldername(name))[1])
  );
