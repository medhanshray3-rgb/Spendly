-- Spendly · Migration 06: table privileges
--
-- RLS decides which rows a request can touch. Privileges decide which
-- operations are possible at all. Both are needed.
--
-- anon (no signed-in user): no table access in public. Every Spendly table is
-- for signed-in users only.
-- authenticated (signed-in user): table access, limited by RLS policies.

grant usage on schema public to anon, authenticated;

revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;

grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- Future tables in public start closed for anon and open for authenticated
-- (RLS still applies to every table that enables it).
alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke all on sequences from anon;
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public grant usage, select on sequences to authenticated;
