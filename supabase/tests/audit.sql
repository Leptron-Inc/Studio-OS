-- Day 14: security audit of the public schema. READ-ONLY (selects only), safe on the local stack and on production:
--   npx supabase db query -f supabase/tests/audit.sql                  (local)
--   npx supabase db query --remote --yes -f supabase/tests/audit.sql   (production)
-- Every row is a finding: level FAIL = fix it, WARN = look at it, INFO = inventory. A clean database prints no
-- FAIL rows. Rows named "allowed: ..." are deliberate and listed so a change shows up as a diff.
with
tbl as (
  select c.oid, c.relname, c.relkind, c.relrowsecurity, c.relforcerowsecurity
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind in ('r', 'p', 'v', 'm')
),
rolegrants as (   -- table-level grants, one row per grantee and privilege
  select t.relname, g.grantee, g.privilege_type
    from tbl t join information_schema.role_table_grants g on g.table_schema = 'public' and g.table_name = t.relname
   where g.grantee in ('anon', 'authenticated', 'PUBLIC')
),
colgrants as (    -- column-level grants
  select table_name as relname, grantee, privilege_type, string_agg(column_name, ',' order by column_name) as cols, count(*) as ncols
    from information_schema.column_privileges
   where table_schema = 'public' and grantee in ('anon', 'authenticated', 'PUBLIC')
   group by 1, 2, 3
),
fn as (
  select p.oid, p.oid::regprocedure::text as sig, p.proname, p.prosecdef, p.proconfig, p.proacl, p.prokind
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.prokind in ('f', 'p')
)
select * from (
  -- 1. RLS must be on for every table
  select 'rls-off' as kind, 'FAIL' as level, relname as object, 'table has row level security disabled' as detail
    from tbl where relkind in ('r', 'p') and not relrowsecurity
  union all
  -- 2. RLS on but no policy at all: nobody but the owner and service_role can read it (fine if intended)
  select 'rls-no-policy', 'INFO', t.relname, 'RLS on, no policy: only service_role and definer functions can touch it'
    from tbl t where t.relkind in ('r', 'p') and t.relrowsecurity
     and not exists (select 1 from pg_policies p where p.schemaname = 'public' and p.tablename = t.relname)
  union all
  -- 3. anon and PUBLIC must have nothing on any table or view
  select 'anon-table-grant', 'FAIL', relname, grantee || ' has ' || string_agg(privilege_type, ',' order by privilege_type)
    from rolegrants where grantee in ('anon', 'PUBLIC') group by relname, grantee
  union all
  select 'anon-column-grant', 'FAIL', relname, grantee || ' has column ' || privilege_type || ' on ' || cols
    from colgrants where grantee in ('anon', 'PUBLIC')
  union all
  -- 4. authenticated: table-level write grants (inventory + warning: column-level is preferred where a column must stay read-only)
  select 'authenticated-table-write', 'INFO', relname, 'table-level ' || string_agg(privilege_type, ',' order by privilege_type)
    from rolegrants where grantee = 'authenticated' and privilege_type in ('INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER')
     and relname in (select relname from tbl where relkind in ('r', 'p')) group by relname
  union all
  select 'authenticated-column-write', 'INFO', relname, privilege_type || ' on ' || ncols || ' columns'
    from colgrants where grantee = 'authenticated' and privilege_type in ('INSERT', 'UPDATE')
  union all
  select 'authenticated-truncate-trigger-refs', 'FAIL', relname, 'authenticated has ' || string_agg(privilege_type, ',')
    from rolegrants where grantee = 'authenticated' and privilege_type in ('TRUNCATE', 'TRIGGER', 'REFERENCES') group by relname
  union all
  -- 5. is_demo must never be writable by authenticated (column-level privilege)
  select 'is-demo-writable', 'FAIL', t.relname, 'authenticated can ' || a.act || ' is_demo'
    from tbl t
    join information_schema.columns c on c.table_schema = 'public' and c.table_name = t.relname and c.column_name = 'is_demo'
    cross join (values ('INSERT'), ('UPDATE')) a(act)
   where t.relkind = 'r' and has_column_privilege('authenticated', ('public.' || quote_ident(t.relname))::regclass, 'is_demo', a.act)
  union all
  -- 6. views must run as the caller
  select 'view-not-invoker', 'FAIL', t.relname, 'view without security_invoker=true'
    from tbl t join pg_class c on c.oid = t.oid
   where t.relkind = 'v' and not coalesce('security_invoker=true' = any (c.reloptions) or 'security_invoker=on' = any (c.reloptions), false)
  union all
  -- 7. security definer functions need a fixed, empty search_path
  select 'definer-search-path', 'FAIL', sig, 'security definer without search_path set'
    from fn where prosecdef and not exists (select 1 from unnest(coalesce(proconfig, '{}')) s where s like 'search_path=%')
  union all
  select 'definer-search-path-nonempty', 'WARN', sig, 'security definer with search_path = ' || (select s from unnest(proconfig) s where s like 'search_path=%' limit 1)
    from fn where prosecdef and exists (select 1 from unnest(coalesce(proconfig, '{}')) s where s like 'search_path=%' and s not in ('search_path=""', 'search_path=''''', 'search_path='))
  union all
  -- 8. who can execute which function. proacl null = the default = PUBLIC can execute!
  select 'function-public-execute', case when prosecdef then 'FAIL' else 'WARN' end, sig,
         'PUBLIC can execute (acl is ' || coalesce(proacl::text, 'null = default') || '); ' || case when prosecdef then 'security definer' else 'not security definer' end
    from fn where has_function_privilege('public', oid, 'EXECUTE')
  union all
  select 'function-anon-execute', case when proname in ('submit_enquiry', 'get_public_studio', 'get_public_quote', 'mark_quote_viewed', 'accept_quote', 'request_quote_changes') then 'INFO' else 'FAIL' end,
         sig, case when proname in ('submit_enquiry', 'get_public_studio', 'get_public_quote', 'mark_quote_viewed', 'accept_quote', 'request_quote_changes')
                   then 'allowed: anon-callable public RPC (Day 14 step 3 moves it behind a server-only wrapper)' else 'anon can execute' end
    from fn where has_function_privilege('anon', oid, 'EXECUTE') and not has_function_privilege('public', oid, 'EXECUTE')
  union all
  select 'function-authenticated-execute', 'INFO', sig, case when prosecdef then 'security definer' else 'invoker' end
    from fn where has_function_privilege('authenticated', oid, 'EXECUTE') and not has_function_privilege('public', oid, 'EXECUTE')
  union all
  -- 9. policies: open (true) policies, policies for anon/public roles
  select 'policy-open', 'FAIL', tablename || '.' || policyname, 'qual or with-check is literally true for roles ' || roles::text
    from pg_policies where schemaname = 'public' and (qual = 'true' or with_check = 'true')
  union all
  select 'policy-anon-or-public', 'FAIL', tablename || '.' || policyname, 'applies to ' || roles::text
    from pg_policies where schemaname = 'public' and (roles && array['anon'::name, 'public'::name])
  union all
  select 'policy-no-studio-scope', 'WARN', tablename || '.' || policyname, 'policy text does not mention studio: ' || cmd
    from pg_policies where schemaname = 'public' and coalesce(qual, '') || coalesce(with_check, '') !~* '(studio|has_studio_role|is_studio_member|current_team_member|crew_can)'
  union all
  -- 10. business tables should carry studio_id
  select 'no-studio-id', 'INFO', t.relname, 'table has no studio_id column'
    from tbl t where t.relkind = 'r' and not exists (select 1 from information_schema.columns c where c.table_schema = 'public' and c.table_name = t.relname and c.column_name = 'studio_id')
  union all
  -- 11. default privileges for anon or authenticated must not exist (CLAUDE.md)
  select 'default-privileges', case when n.nspname = 'public' then 'WARN' else 'INFO' end, coalesce(r.rolname, '?') || ' in ' || coalesce(n.nspname, 'all schemas'),
         'default ACL ' || d.defaclacl::text || case when n.nspname = 'public' then ' (platform default: objects created by this role in public start with these grants; every migration must revoke them)' else ' (platform-managed schema)' end
    from pg_default_acl d join pg_roles r on r.oid = d.defaclrole left join pg_namespace n on n.oid = d.defaclnamespace
   where d.defaclacl::text ~ '(anon|authenticated)='
  union all
  -- 12. sequences
  select 'sequence-grant', 'WARN', c.relname, 'sequence ACL ' || c.relacl::text
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind = 'S' and c.relacl::text ~ '(anon|authenticated)?=[rwU]*'
     and (c.relacl::text ~ '(^|,|\{)(anon|authenticated)=' or c.relacl::text ~ '(^|,|\{)=[a-zA-Z]')
  union all
  -- 13. storage: public buckets and object policies
  select 'storage-bucket', case when public then 'WARN' else 'INFO' end, id, 'public=' || public || ', size limit=' || coalesce(file_size_limit::text, 'none') || ', types=' || coalesce(allowed_mime_types::text, 'any')
    from storage.buckets
  union all
  select 'storage-policy', 'INFO', policyname, cmd || ' roles=' || roles::text
    from pg_policies where schemaname = 'storage' and tablename = 'objects'
  union all
  -- 14. extensions in public (they would expose their functions to the API)
  select 'extension-in-public', 'WARN', e.extname, 'installed in schema public'
    from pg_extension e join pg_namespace n on n.oid = e.extnamespace where n.nspname = 'public'
  union all
  -- 15. totals, so a diff is easy
  select 'summary', 'INFO', 'tables', (select count(*) from tbl where relkind in ('r', 'p'))::text || ' tables, ' || (select count(*) from tbl where relkind = 'v') || ' views, ' || (select count(*) from fn) || ' functions, ' ||
         (select count(*) from pg_policies where schemaname = 'public') || ' policies'
) x
order by case level when 'FAIL' then 0 when 'WARN' then 1 else 2 end, kind, object;
