-- Spendly · Production verification (read-only)
--
-- Run this whole file in the Supabase SQL Editor after you apply the
-- migrations. It changes nothing. Each result set shows PASS or a list of
-- items to fix.
--
-- Expected after all 15 migrations:
--   rls_check        -> all 16 tables show PASS
--   policy_check     -> every table has at least one policy
--   anon_grants      -> no rows (anon has no table privileges)
--   notify_rpc       -> notify_group_members present
--   realtime_check   -> notifications listed (or "not enabled" note)

-- 1. Row Level Security must be on for every table in public.
select
  c.relname as table_name,
  case when c.relrowsecurity then 'PASS' else 'FAIL: enable RLS' end as rls
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relkind = 'r'
order by c.relname;

-- 2. Every table must have at least one policy.
select
  c.relname as table_name,
  count(p.policyname) as policy_count,
  case when count(p.policyname) > 0 then 'PASS' else 'FAIL: add policies' end as status
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
left join pg_policies p
  on p.schemaname = 'public' and p.tablename = c.relname
where n.nspname = 'public'
  and c.relkind = 'r'
group by c.relname
order by c.relname;

-- 3. anon must have no table privileges. No rows here is the goal.
select table_name, privilege_type
from information_schema.role_table_grants
where grantee = 'anon'
  and table_schema = 'public'
order by table_name, privilege_type;

-- 4. authenticated must be able to read and write the tables it needs.
select table_name, count(*) as privilege_count
from information_schema.role_table_grants
where grantee = 'authenticated'
  and table_schema = 'public'
group by table_name
order by table_name;

-- 5. Notifications: the browser can select, update and delete, never insert.
select privilege_type
from information_schema.role_table_grants
where grantee = 'authenticated'
  and table_schema = 'public'
  and table_name = 'notifications'
order by privilege_type;

-- 6. Required database functions from migrations 13 and 14.
select
  p.proname as function_name,
  case when p.prosecdef then 'security definer' else 'invoker' end as security
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in (
    'create_shared_expense',
    'create_notification',
    'notify_group_members',
    'get_invitation_details',
    'accept_group_invitation',
    'is_group_member',
    'shares_group_with'
  )
order by p.proname;

-- 7. Realtime publication: notifications should be listed for live bell updates.
select
  case
    when exists (
      select 1 from pg_publication where pubname = 'supabase_realtime'
    ) then (
      select case
        when exists (
          select 1 from pg_publication_tables
          where pubname = 'supabase_realtime'
            and schemaname = 'public'
            and tablename = 'notifications'
        ) then 'PASS: notifications in supabase_realtime'
        else 'NOT ENABLED: run migration 14 or add notifications in Database -> Publications'
      end
    )
    else 'NO PUBLICATION: enable Realtime in the Supabase dashboard'
  end as realtime_check;

-- 8. Push tokens (migration 15): authenticated users have select/insert/update/delete
-- on device_push_tokens, but anon has none. The owner-only RLS policies limit rows.
select grantee, privilege_type
from information_schema.role_table_grants
where table_schema = 'public'
  and table_name = 'device_push_tokens'
  and grantee in ('anon', 'authenticated', 'service_role')
order by grantee, privilege_type;

-- 9. Settlement update policies must enforce receiver confirmation (migration 13).
select policyname, cmd, qual, with_check
from pg_policies
where schemaname = 'public'
  and tablename = 'settlements'
  and cmd = 'UPDATE'
order by policyname;
