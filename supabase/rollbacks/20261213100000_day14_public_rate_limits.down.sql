-- Undo of 20261213100000_day14_public_rate_limits.sql. NOT applied automatically; run by hand only with the
-- owner's go-ahead, and ONLY after the code that calls _public_allow has been reverted (otherwise public pages fail).
begin;
drop function if exists public._public_allow(text, text, text);
drop table if exists public.public_rate_limits;
commit;
