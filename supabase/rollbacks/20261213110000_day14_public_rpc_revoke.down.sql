-- Undo of 20261213110000_day14_public_rpc_revoke.sql: anon and authenticated can execute the six functions again
-- (the state before Day 14 step 3). NOT applied automatically; run by hand only with the owner's go-ahead.
begin;
grant execute on function public.get_public_studio(text)                                         to anon, authenticated;
grant execute on function public.submit_enquiry(text, text, text, text, date, text, text, text)  to anon, authenticated;
grant execute on function public.get_public_quote(text)                                          to anon, authenticated;
grant execute on function public.mark_quote_viewed(text)                                         to anon, authenticated;
grant execute on function public.accept_quote(text, text, numeric)                               to anon, authenticated;
grant execute on function public.request_quote_changes(text, text)                               to anon, authenticated;
commit;
