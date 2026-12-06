-- =====================================================================
-- Day 8: payments ledger, expenses, crew payouts.
--  1. payment_receipts: every rupee received is a row. Corrections are voids, never
--     deletes. payments.paid_amount / status / paid_at are derived from non-voided
--     receipts by triggers and can't be written by clients.
--  2. Receipts are written only through two RPCs (record_receipt, void_receipt). Studio
--     and role come from auth.uid(); the payment row is locked (for update) so two
--     simultaneous receipts can't overpay an instalment; a repeated idempotency key is a
--     no-op that returns the existing receipt.
--  3. save_payment_schedule(): edit the schedule in one transaction; must total the
--     project amount; can't remove or cut an instalment below what was received.
--  4. expenses / crew_payouts: whole rupees, studio-safe FKs, column grants.
--     A payout is a snapshot (member + amount): a later rate change never alters it.
--     If its slot is deleted the payout stays (slot link cleared, description kept).
--     If the slot is reassigned the old payout stays with the old member; the new member
--     can get their own suggested payout (unique per slot + member).
--  5. v_project_finance gains paid_out (payouts already paid). profit is unchanged:
--     received - all payouts - expenses.
--  6. delete_project: the receipts check only counts non-voided receipts.
-- One migration file = one transaction (supabase db push).
-- =====================================================================

-- ---------- 1. payments: integrity ------------------------------------
alter table public.payments add constraint payments_id_studio_key unique (id, studio_id);
alter table public.payments add constraint payments_values check (
  length(btrim(name)) between 1 and 60
  and amount = trunc(amount)
  and paid_amount = trunc(paid_amount)
  and paid_amount <= amount);

-- ---------- 2. payment_receipts ---------------------------------------
create table public.payment_receipts (
  id               uuid primary key default gen_random_uuid(),
  studio_id        uuid not null references public.studios(id) on delete cascade,
  payment_id       uuid not null,
  amount           numeric(12,2) not null check (amount > 0 and amount = trunc(amount)),
  received_on      date not null,
  method           text not null check (method in ('upi', 'cash', 'bank', 'card', 'cheque', 'razorpay', 'other')),
  reference        text check (reference is null or length(reference) <= 80),
  idempotency_key  text not null check (length(idempotency_key) between 8 and 80),
  voided_at        timestamptz,
  voided_by        uuid references auth.users(id),
  void_reason      text check (void_reason is null or length(void_reason) between 3 and 200),
  created_by       uuid references auth.users(id),
  created_at       timestamptz not null default now(),
  constraint payment_receipts_payment_studio_fkey
    foreign key (payment_id, studio_id) references public.payments (id, studio_id) on delete cascade,
  constraint payment_receipts_key unique (payment_id, idempotency_key),
  constraint payment_receipts_void_complete check (
    (voided_at is null and voided_by is null and void_reason is null)
    or (voided_at is not null and void_reason is not null))
);
create index on public.payment_receipts (payment_id);
create index on public.payment_receipts (studio_id, received_on);

alter table public.payment_receipts enable row level security;
create policy managers_read on public.payment_receipts for select to authenticated
  using (public.has_studio_role(studio_id, array['owner','manager']::public.member_role[]));
-- No write policies and no write grants: record_receipt / void_receipt (security definer) only.
grant select on public.payment_receipts to authenticated;
grant all on public.payment_receipts to service_role;

-- Receipt rules that hold for every writer (RPCs, service role, SQL console).
create function public.payment_receipts_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    if new.received_on > public.today_ist() then raise exception 'received date can''t be in the future'; end if;
    if new.received_on < date '2000-01-01' then raise exception 'received date is not valid'; end if;
    return new;
  elsif tg_op = 'UPDATE' then
    -- only a one-time void is allowed
    if old.voided_at is not null
       or new.voided_at is null
       or (new.id, new.studio_id, new.payment_id, new.amount, new.received_on, new.method,
           new.reference, new.idempotency_key, new.created_by, new.created_at)
          is distinct from
          (old.id, old.studio_id, old.payment_id, old.amount, old.received_on, old.method,
           old.reference, old.idempotency_key, old.created_by, old.created_at) then
      raise exception 'receipts can only be voided, not changed';
    end if;
    return new;
  else
    -- deleting the payment (project delete) removes its receipts; nothing else may
    if exists (select 1 from public.payments where id = old.payment_id) then
      raise exception 'receipts can''t be deleted: void them instead';
    end if;
    return old;
  end if;
end $$;
create trigger payment_receipts_guard_ins before insert on public.payment_receipts
  for each row execute function public.payment_receipts_guard();
create trigger payment_receipts_guard_upd before update on public.payment_receipts
  for each row execute function public.payment_receipts_guard();
create trigger payment_receipts_guard_del before delete on public.payment_receipts
  for each row execute function public.payment_receipts_guard();

-- paid_amount (+ paid_at, method, reference of the latest receipt) = non-voided receipts
create function public.payment_receipts_sync() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  with s as (
    select coalesce(sum(r.amount), 0) as total, max(r.created_at) as last_at
    from public.payment_receipts r where r.payment_id = new.payment_id and r.voided_at is null
  ), l as (
    select r.method, r.reference from public.payment_receipts r
    where r.payment_id = new.payment_id and r.voided_at is null
    order by r.created_at desc, r.id desc limit 1
  )
  update public.payments p
     set paid_amount = s.total,
         paid_at = case when s.total > 0 and s.total >= p.amount then s.last_at end,
         method = (select method from l),
         reference = (select reference from l)
    from s
   where p.id = new.payment_id;
  return null;
end $$;
create trigger payment_receipts_sync after insert or update on public.payment_receipts
  for each row execute function public.payment_receipts_sync();

-- payments: paid_amount only moves through the receipts trigger (trigger depth 2);
-- status follows the money (waived is left alone).
create function public.payments_derive() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    if new.paid_amount <> 0 then raise exception 'paid_amount comes from receipts'; end if;
  elsif new.paid_amount is distinct from old.paid_amount and pg_trigger_depth() < 2 then
    raise exception 'paid_amount comes from receipts';
  end if;
  if new.status <> 'waived' then
    new.status := case when new.paid_amount >= new.amount then 'paid'
                       when new.paid_amount > 0 then 'partially_paid'
                       else 'due' end::public.payment_status;
  end if;
  new.paid_at := case when new.status = 'paid' then coalesce(new.paid_at, now()) end;
  return new;
end $$;
create trigger payments_derive before insert or update on public.payments
  for each row execute function public.payments_derive();

-- An instalment with receipts can't be deleted on its own (the project delete is the way out).
create function public.payments_guard_delete() returns trigger
language plpgsql set search_path = '' as $$
begin
  if exists (select 1 from public.payment_receipts where payment_id = old.id)
     and exists (select 1 from public.projects where id = old.project_id) then
    raise exception 'instalment has receipts';
  end if;
  return old;
end $$;
create trigger payments_guard_delete before delete on public.payments
  for each row execute function public.payments_guard_delete();

-- Existing received money (none in production today) becomes one migrated receipt each.
insert into public.payment_receipts (studio_id, payment_id, amount, received_on, method, reference, idempotency_key)
select p.studio_id, p.id, p.paid_amount,
       least(coalesce((p.paid_at at time zone 'Asia/Kolkata')::date, (p.created_at at time zone 'Asia/Kolkata')::date),
             public.today_ist()),
       case when p.method in ('upi', 'cash', 'bank', 'card', 'cheque', 'razorpay') then p.method else 'other' end,
       left(p.reference, 80), 'migrated-' || p.id
from public.payments p where p.paid_amount > 0;

-- Payments: clients read; every write goes through an RPC.
revoke insert, update on public.payments from authenticated;
revoke delete on public.payments from authenticated;
grant select on public.payments to authenticated;

-- ---------- 3. record_receipt / void_receipt ---------------------------
create function public.record_receipt(
  p_payment_id uuid, p_amount numeric, p_received_on date, p_method text,
  p_reference text, p_idempotency_key text)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_studio uuid; pay public.payments%rowtype; ex public.payment_receipts%rowtype;
  v_ref text; v_key text; v_id uuid;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  select studio_id into v_studio from public.payments where id = p_payment_id;
  if v_studio is null or not public.has_studio_role(v_studio, array['owner','manager']::public.member_role[]) then
    raise exception 'payment not found';
  end if;

  -- one writer at a time per instalment: the balance below can't go stale
  select * into pay from public.payments where id = p_payment_id for update;
  if not found then raise exception 'payment not found'; end if;

  v_key := btrim(coalesce(p_idempotency_key, ''));
  if length(v_key) < 8 or length(v_key) > 80 then raise exception 'idempotency key must be 8 to 80 characters'; end if;
  v_ref := nullif(btrim(coalesce(p_reference, '')), '');

  select * into ex from public.payment_receipts where payment_id = pay.id and idempotency_key = v_key;
  if found then
    if ex.amount <> p_amount or ex.received_on is distinct from p_received_on or ex.method is distinct from p_method then
      raise exception 'idempotency key already used for a different receipt';
    end if;
    return jsonb_build_object('receipt_id', ex.id, 'replayed', true);
  end if;

  if p_amount is null or p_amount <= 0 or p_amount <> trunc(p_amount) then raise exception 'amount must be whole rupees above zero'; end if;
  if p_received_on is null then raise exception 'received date is required'; end if;
  if p_method is null or p_method not in ('upi', 'cash', 'bank', 'card', 'cheque', 'razorpay', 'other') then
    raise exception 'choose how the money was received';
  end if;
  if v_ref is not null and length(v_ref) > 80 then raise exception 'reference is too long'; end if;
  if pay.status = 'waived' then raise exception 'this instalment is waived'; end if;
  if p_amount > pay.amount - pay.paid_amount then
    raise exception 'over balance: %', (pay.amount - pay.paid_amount)::bigint;
  end if;

  insert into public.payment_receipts (studio_id, payment_id, amount, received_on, method, reference,
                                       idempotency_key, created_by)
  values (pay.studio_id, pay.id, p_amount, p_received_on, p_method, v_ref, v_key, auth.uid())
  returning id into v_id;
  return jsonb_build_object('receipt_id', v_id, 'replayed', false);
end $$;

create function public.void_receipt(p_receipt_id uuid, p_reason text)
returns void
language plpgsql security definer set search_path = '' as $$
declare rc public.payment_receipts%rowtype; v_reason text;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  select * into rc from public.payment_receipts where id = p_receipt_id;
  if not found or not public.has_studio_role(rc.studio_id, array['owner','manager']::public.member_role[]) then
    raise exception 'receipt not found';
  end if;
  perform 1 from public.payments where id = rc.payment_id for update;   -- same lock as record_receipt
  select * into rc from public.payment_receipts where id = p_receipt_id for update;
  if rc.voided_at is not null then return; end if;                       -- already voided: no-op
  v_reason := btrim(coalesce(p_reason, ''));
  if length(v_reason) < 3 or length(v_reason) > 200 then raise exception 'give a reason (3 to 200 characters)'; end if;
  update public.payment_receipts
     set voided_at = now(), voided_by = auth.uid(), void_reason = v_reason
   where id = rc.id;
end $$;

-- ---------- 4. save_payment_schedule -----------------------------------
-- p_rows: [{ "id": uuid|null, "name": text, "amount": whole rupees > 0, "due_date": "YYYY-MM-DD"|null }, ...]
create function public.save_payment_schedule(p_project_id uuid, p_rows jsonb)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  pr public.projects%rowtype; v_total numeric; v_sum numeric := 0; v_n int; v_i int;
  v_row jsonb; v_id uuid; v_name text; v_amount numeric; v_due date; v_paid numeric;
  v_ids uuid[] := '{}'; v_pay public.payments%rowtype;
begin
  select * into pr from public.projects where id = p_project_id for update;
  if not found or not public.has_studio_role(pr.studio_id, array['owner','manager']::public.member_role[]) then
    raise exception 'project not found';
  end if;
  if p_rows is null or jsonb_typeof(p_rows) <> 'array' then raise exception 'schedule must be a list'; end if;
  v_n := jsonb_array_length(p_rows);
  if v_n < 1 or v_n > 20 then raise exception 'a schedule needs 1 to 20 instalments'; end if;
  select total_amount into v_total from public.project_private where project_id = pr.id;

  -- pass 1: validate every row, add up
  for v_i in 0 .. v_n - 1 loop
    v_row := p_rows -> v_i;
    v_name := btrim(coalesce(v_row ->> 'name', ''));
    v_amount := (v_row ->> 'amount')::numeric;
    if length(v_name) < 1 or length(v_name) > 60 then raise exception 'instalment names need 1 to 60 characters'; end if;
    if v_amount is null or v_amount <= 0 or v_amount <> trunc(v_amount) then
      raise exception 'instalment amounts must be whole rupees above zero';
    end if;
    v_id := nullif(v_row ->> 'id', '')::uuid;
    if v_id is not null then
      if v_id = any (v_ids) then raise exception 'instalment listed twice'; end if;
      v_ids := v_ids || v_id;
    end if;
    v_sum := v_sum + v_amount;
  end loop;
  if v_sum <> v_total then
    raise exception 'schedule total mismatch: expected % got %', v_total::bigint, v_sum::bigint;
  end if;

  -- remove instalments left out (only ones that never had a receipt)
  for v_pay in select * from public.payments where project_id = pr.id and id <> all (v_ids) loop
    if exists (select 1 from public.payment_receipts where payment_id = v_pay.id) then
      raise exception 'instalment has receipts: %', v_pay.name;
    end if;
    delete from public.payments where id = v_pay.id;
  end loop;

  -- pass 2: update or insert
  for v_i in 0 .. v_n - 1 loop
    v_row := p_rows -> v_i;
    v_name := btrim(v_row ->> 'name');
    v_amount := (v_row ->> 'amount')::numeric;
    v_due := nullif(v_row ->> 'due_date', '')::date;
    v_id := nullif(v_row ->> 'id', '')::uuid;
    if v_id is null then
      insert into public.payments (studio_id, project_id, name, percent, amount, due_date, sort_order)
      values (pr.studio_id, pr.id, v_name, round(v_amount * 100 / v_total, 2), v_amount, v_due, v_i);
    else
      select * into v_pay from public.payments where id = v_id and project_id = pr.id for update;
      if not found then raise exception 'instalment not found'; end if;
      if v_amount < v_pay.paid_amount then raise exception 'below received: %', v_pay.name; end if;
      update public.payments
         set name = v_name, amount = v_amount, due_date = v_due, sort_order = v_i,
             percent = round(v_amount * 100 / v_total, 2)
       where id = v_id;
    end if;
  end loop;
end $$;

-- ---------- 5. expenses ------------------------------------------------
alter table public.expenses add constraint expenses_values check (
  amount = trunc(amount)
  and category in ('travel', 'equipment', 'food', 'album', 'software', 'rent', 'other')
  and coalesce(length(description), 0) <= 200);
alter table public.expenses drop constraint expenses_project_id_fkey,
  add constraint expenses_project_studio_fkey
  foreign key (project_id, studio_id) references public.projects (id, studio_id) on delete set null (project_id);

revoke insert, update on public.expenses from authenticated;
grant insert (studio_id, project_id, category, description, amount, spent_on) on public.expenses to authenticated;
grant update (category, description, amount, spent_on) on public.expenses to authenticated;

-- ---------- 6. crew_payouts --------------------------------------------
alter table public.crew_payouts add column description text check (description is null or length(description) <= 200);
alter table public.crew_payouts add constraint crew_payouts_values check (
  amount = trunc(amount) and (status = 'paid') = (paid_at is not null) and coalesce(length(notes), 0) <= 200);
alter table public.crew_payouts drop constraint crew_payouts_project_id_fkey,
  add constraint crew_payouts_project_studio_fkey
  foreign key (project_id, studio_id) references public.projects (id, studio_id) on delete set null (project_id);
alter table public.crew_payouts drop constraint crew_payouts_team_member_id_fkey,
  add constraint crew_payouts_member_studio_fkey
  foreign key (team_member_id, studio_id) references public.team_members (id, studio_id) on delete set null (team_member_id);
alter table public.crew_payouts drop constraint crew_payouts_event_crew_id_fkey,
  add constraint crew_payouts_slot_studio_fkey
  foreign key (event_crew_id, studio_id) references public.event_crew (id, studio_id) on delete set null (event_crew_id);
-- one suggested payout per slot and member: a reassigned slot can get a new one for the new member
create unique index crew_payouts_slot_member_key on public.crew_payouts (event_crew_id, team_member_id)
  where event_crew_id is not null and team_member_id is not null;
create index on public.crew_payouts (project_id);

create function public.crew_payouts_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    if old.status = 'paid' and exists (select 1 from public.studios where id = old.studio_id) then
      raise exception 'a paid payout can''t be deleted: mark it unpaid first';
    end if;
    return old;
  end if;
  if tg_op = 'INSERT' then
    new.status := 'pending'; new.paid_at := null;
    return new;
  end if;
  if old.status = 'paid' and new.status = 'paid'
     and (new.amount is distinct from old.amount or new.team_member_id is distinct from old.team_member_id) then
    raise exception 'a paid payout can''t be changed: mark it unpaid first';
  end if;
  new.paid_at := case when new.status = 'paid' then coalesce(old.paid_at, now()) end;
  return new;
end $$;
create trigger crew_payouts_guard before insert or update or delete on public.crew_payouts
  for each row execute function public.crew_payouts_guard();

revoke insert, update on public.crew_payouts from authenticated;
grant insert (studio_id, project_id, team_member_id, amount, description, notes) on public.crew_payouts to authenticated;
grant update (team_member_id, amount, status, description, notes) on public.crew_payouts to authenticated;

-- Suggest one payout per assigned slot at the slot's rate. The amount is copied now (a snapshot);
-- slots that already have a payout for that member are skipped. Returns how many were created.
create function public.create_suggested_payouts(p_project_id uuid)
returns int
language plpgsql security definer set search_path = '' as $$
declare pr public.projects%rowtype; v_n int;
begin
  select * into pr from public.projects where id = p_project_id;
  if not found or not public.has_studio_role(pr.studio_id, array['owner','manager']::public.member_role[]) then
    raise exception 'project not found';
  end if;
  insert into public.crew_payouts (studio_id, project_id, team_member_id, event_crew_id, amount, description)
  select ec.studio_id, pr.id, ec.team_member_id, ec.id, ecp.rate,
         left(ec.slot_label || ' - ' || ev.name, 200)
  from public.event_crew ec
  join public.events ev on ev.id = ec.event_id and ev.project_id = pr.id
  join public.event_crew_private ecp on ecp.event_crew_id = ec.id
  where ec.team_member_id is not null and ecp.rate > 0
  on conflict (event_crew_id, team_member_id) where event_crew_id is not null and team_member_id is not null
  do nothing;
  get diagnostics v_n = row_count;
  return v_n;
end $$;

-- ---------- 7. finance view: add paid_out (new column last) -------------
create or replace view public.v_project_finance with (security_invoker = true) as
select p.id as project_id,
       p.studio_id,
       p.name,
       p.status,
       pp.total_amount,
       pay.received,
       pay.balance_due,
       pay.overdue,
       pay.next_due_date,
       coalesce(po.payouts, 0)  as crew_payouts,
       coalesce(ex.expenses, 0) as expenses,
       pay.received - coalesce(po.payouts, 0) - coalesce(ex.expenses, 0) as profit,
       coalesce(po.paid, 0)     as paid_out
from public.projects p
join public.project_private pp on pp.project_id = p.id
cross join lateral (
  select coalesce(sum(x.paid_amount), 0) as received,
         coalesce(sum(x.amount - x.paid_amount) filter (where x.status <> 'waived'), 0) as balance_due,
         coalesce(sum(x.amount - x.paid_amount)
                  filter (where x.status in ('due', 'partially_paid') and x.due_date < public.today_ist()), 0) as overdue,
         min(x.due_date) filter (where x.status in ('due', 'partially_paid')) as next_due_date
  from public.payments x where x.project_id = p.id
) pay
left join lateral (
  select sum(c.amount) as payouts, sum(c.amount) filter (where c.status = 'paid') as paid
  from public.crew_payouts c where c.project_id = p.id
) po on true
left join lateral (select sum(e.amount) as expenses from public.expenses e where e.project_id = p.id) ex on true
where public.has_studio_role(p.studio_id, array['owner','manager']::public.member_role[]);

-- ---------- 8. delete_project: only non-voided receipts count ------------
create or replace function public.delete_project(p_project_id uuid, p_confirm_name text)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  pr public.projects%rowtype;
begin
  select * into pr from public.projects where id = p_project_id for update;
  if not found or not public.has_studio_role(pr.studio_id, array['owner','manager']::public.member_role[]) then
    raise exception 'project not found';
  end if;
  if trim(coalesce(p_confirm_name, '')) <> trim(pr.name) then
    raise exception 'type the project name exactly to delete it';
  end if;
  if exists (select 1 from public.payment_receipts r join public.payments p on p.id = r.payment_id
              where p.project_id = pr.id and r.voided_at is null)
     or exists (select 1 from public.expenses where project_id = pr.id)
     or exists (select 1 from public.crew_payouts where project_id = pr.id) then
    raise exception 'money is recorded on this project: archive it instead';
  end if;

  if pr.quote_id is not null then
    update public.quotes
       set status = 'draft', accepted_at = null, accepted_name = null, accepted_via = null,
           accepted_by = null, viewed_at = null
     where id = pr.quote_id;
  end if;
  if pr.lead_id is not null then
    perform set_config('app.lead_event_note', 'Project deleted: booking undone', true);
    update public.leads set status = 'quoted' where id = pr.lead_id and status = 'won';
    perform set_config('app.lead_event_note', '', true);
  end if;

  delete from public.projects where id = pr.id;  -- events, slots, payments (+ voided receipts), deliverables, private row cascade
end $$;

-- ---------- 9. function grants -----------------------------------------
revoke execute on function public.record_receipt(uuid, numeric, date, text, text, text) from public, anon;
revoke execute on function public.void_receipt(uuid, text) from public, anon;
revoke execute on function public.save_payment_schedule(uuid, jsonb) from public, anon;
revoke execute on function public.create_suggested_payouts(uuid) from public, anon;
grant execute on function public.record_receipt(uuid, numeric, date, text, text, text) to authenticated, service_role;
grant execute on function public.void_receipt(uuid, text) to authenticated, service_role;
grant execute on function public.save_payment_schedule(uuid, jsonb) to authenticated, service_role;
grant execute on function public.create_suggested_payouts(uuid) to authenticated, service_role;
-- trigger functions are never called by clients
revoke execute on function public.payment_receipts_guard() from public, anon, authenticated;
revoke execute on function public.payment_receipts_sync() from public, anon, authenticated;
revoke execute on function public.payments_derive() from public, anon, authenticated;
revoke execute on function public.payments_guard_delete() from public, anon, authenticated;
revoke execute on function public.crew_payouts_guard() from public, anon, authenticated;
revoke execute on function public.delete_project(uuid, text) from public, anon;
grant execute on function public.delete_project(uuid, text) to authenticated, service_role;
