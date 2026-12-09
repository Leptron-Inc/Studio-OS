-- Undo of 20261215100000_day14_crew_role_rates_expand.sql. NOT applied automatically; run by hand only with the owner's
-- go-ahead. The old crew_roles columns still hold every rate (the sync triggers kept them current), so nothing is lost.
-- Run it only after the code that reads crew_role_rates has been reverted and add_crew_slot is back on the old columns.
begin;
drop trigger if exists crew_role_rates_sync on public.crew_role_rates;
drop trigger if exists crew_roles_rates_sync on public.crew_roles;
drop trigger if exists crew_roles_default_rate on public.crew_roles;
drop function if exists public.crew_role_rates_sync();
drop function if exists public.crew_roles_rates_sync();
drop function if exists public.crew_roles_default_rate();
drop table if exists public.crew_role_rates;
commit;
