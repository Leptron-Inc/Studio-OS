-- Read-only. Day 14 step 5: the money numbers before and after each stage must be identical.
--   npx supabase db query --local -f supabase/tests/money_snapshot.sql      (or --linked --yes on production)
-- v_project_finance depends on the signed-in user (security invoker), so it is covered by the Finances CSV hashes of
-- scripts/money-snapshot.ts (the by-project CSV is that view as the owner), not here.
-- One row per measure: k (what), v (value). Compare two runs with a plain diff. crew_role_rates (the day-rate card, which
-- moved out of crew_roles in stage 3) is listed too, so the rates survive the contract unchanged.
select 'payments' k, count(*)::text || ' / ' || coalesce(sum(amount), 0)::text || ' / ' || coalesce(sum(paid_amount), 0)::text v from public.payments
union all select 'receipts', count(*)::text || ' / ' || coalesce(sum(amount), 0)::text from public.payment_receipts
union all select 'expenses', count(*)::text || ' / ' || coalesce(sum(amount), 0)::text from public.expenses
union all select 'crew_payouts', count(*)::text || ' / ' || coalesce(sum(amount), 0)::text from public.crew_payouts
union all select 'slot_rates', count(*)::text || ' / ' || coalesce(sum(rate), 0)::text from public.event_crew_private
union all select 'quotes', count(*)::text || ' / ' || coalesce(sum(total), 0)::text from public.quotes
union all select 'quote_lines', count(*)::text || ' / ' || coalesce(sum(amount), 0)::text || ' / ' || coalesce(sum(unit_price), 0)::text from public.quote_lines
union all select 'project_totals', count(*)::text || ' / ' || coalesce(sum(total_amount), 0)::text from public.project_private
union all select 'crew_role_rates', count(*)::text || ' / ' || coalesce(sum(full_day_rate), 0)::text || ' / ' || coalesce(sum(half_day_rate), 0)::text from public.crew_role_rates
order by 1;
