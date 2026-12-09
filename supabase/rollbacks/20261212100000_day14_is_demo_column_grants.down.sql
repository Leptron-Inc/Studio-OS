-- Undo of 20261212100000_day14_is_demo_column_grants.sql: back to table-level INSERT and UPDATE for authenticated
-- on leads and clients. NOT applied automatically; run by hand only with the owner's go-ahead.
-- After this, is_demo is protected only by the guard_is_demo trigger again (rpc_test 22f).
begin;
revoke insert, update on public.leads   from authenticated;
revoke insert, update on public.clients from authenticated;
grant insert, update on public.leads   to authenticated;
grant insert, update on public.clients to authenticated;
commit;
