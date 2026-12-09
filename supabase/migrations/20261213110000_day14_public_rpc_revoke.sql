-- Day 14 step 3, migration B (revoke): the six public functions become server-only.
-- After this, anon and authenticated cannot execute them (a direct call with the public anon key is refused);
-- the Next.js server calls them as service_role through src/lib/supabase/publicRpc.ts, behind _public_allow.
-- Function bodies are NOT changed, so every payload and error message stays identical.
-- Deploy the code that uses publicRpc.ts BEFORE this migration (service_role could already execute them).
begin;

revoke execute on function public.get_public_studio(text)                                         from public, anon, authenticated;
revoke execute on function public.submit_enquiry(text, text, text, text, date, text, text, text)  from public, anon, authenticated;
revoke execute on function public.get_public_quote(text)                                          from public, anon, authenticated;
revoke execute on function public.mark_quote_viewed(text)                                         from public, anon, authenticated;
revoke execute on function public.accept_quote(text, text, numeric)                               from public, anon, authenticated;
revoke execute on function public.request_quote_changes(text, text)                               from public, anon, authenticated;

grant execute on function public.get_public_studio(text)                                          to service_role;
grant execute on function public.submit_enquiry(text, text, text, text, date, text, text, text)   to service_role;
grant execute on function public.get_public_quote(text)                                           to service_role;
grant execute on function public.mark_quote_viewed(text)                                          to service_role;
grant execute on function public.accept_quote(text, text, numeric)                                to service_role;
grant execute on function public.request_quote_changes(text, text)                                to service_role;

do $$
declare r record;
begin
  for r in select p.oid, p.oid::regprocedure::text as sig from pg_proc p
            where p.pronamespace = 'public'::regnamespace
              and p.proname in ('get_public_studio','submit_enquiry','get_public_quote','mark_quote_viewed','accept_quote','request_quote_changes')
  loop
    if has_function_privilege('anon', r.oid, 'execute') or has_function_privilege('authenticated', r.oid, 'execute') then
      raise exception 'still executable by anon/authenticated: %', r.sig;
    end if;
    if not has_function_privilege('service_role', r.oid, 'execute') then
      raise exception 'service_role lost execute on %', r.sig;
    end if;
  end loop;
end $$;

commit;
