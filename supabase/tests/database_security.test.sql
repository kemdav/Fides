-- catalog checks for the database boundary. run with: supabase test db
-- a new function or table that breaks a rule fails here before it reaches production.
begin;
select plan(6);

-- every table in public has row level security on
select is_empty(
  $$ select c.relname::text from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relkind in ('r', 'p') and not c.relrowsecurity $$,
  'every public table has row level security enabled'
);

-- views run with the caller's rights, so they cannot read past row level security
select is_empty(
  $$ select c.relname::text from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relkind = 'v'
       and not coalesce(c.reloptions::text ilike '%security_invoker=true%', false) $$,
  'every public view uses security_invoker'
);

-- security definer functions pin search_path, so a caller cannot swap in their own objects
select is_empty(
  $$ select p.proname::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.prosecdef
       and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%') $$,
  'every security definer function sets search_path'
);

-- functions behind the tenant guard are never callable signed out
select is_empty(
  $$ select p.proname::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.prosecdef
       and (p.prosrc ilike '%assert_tenant_operator%' or p.prosrc ilike '%assert_tenant_manager%')
       and has_function_privilege('anon', p.oid, 'execute') $$,
  'guarded security definer functions are not executable by anon'
);

-- the only security definer functions anon may call. they answer questions about the caller
-- and return nothing for a signed-out visitor. adding one here needs a security review
select is(
  array(select p.proname::text collate "C" from pg_proc p join pg_namespace n on n.oid = p.pronamespace
        where n.nspname = 'public' and p.prosecdef and has_function_privilege('anon', p.oid, 'execute')
        order by 1),
  array['current_profile_role', 'get_my_tenant_id', 'is_assigned_service_staff', 'is_platform_admin'] collate "C",
  'anon can execute only the allowed security definer functions'
);

-- the guard itself stays server side
select ok(
  not has_function_privilege('anon', 'public.assert_tenant_operator(uuid)', 'execute')
  and not has_function_privilege('authenticated', 'public.assert_tenant_operator(uuid)', 'execute'),
  'assert_tenant_operator is not callable from the client'
);

select * from finish();
rollback;
