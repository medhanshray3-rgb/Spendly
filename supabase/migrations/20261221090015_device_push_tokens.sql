-- Spendly · Migration 15: device push tokens
--
-- Stores Expo push tokens for the Android and iOS apps.
-- Row Level Security: a user can read, add, change and delete only their own
-- rows. The send-push Edge Function reads tokens on the server with the
-- service role key and sends generic, privacy-safe push messages.
--
-- The unique constraint on expo_token lets the app upsert one row per device.
-- Turning notifications off sets enabled = false; the server skips those rows.

create table if not exists public.device_push_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  expo_token text not null unique,
  platform text not null check (platform in ('ios', 'android')),
  device_name text,
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists device_push_tokens_user_enabled_idx
  on public.device_push_tokens (user_id)
  where enabled;

alter table public.device_push_tokens enable row level security;

drop policy if exists "Users read own push tokens" on public.device_push_tokens;
create policy "Users read own push tokens"
  on public.device_push_tokens for select
  to authenticated
  using (user_id = auth.uid());

drop policy if exists "Users add own push tokens" on public.device_push_tokens;
create policy "Users add own push tokens"
  on public.device_push_tokens for insert
  to authenticated
  with check (user_id = auth.uid());

drop policy if exists "Users update own push tokens" on public.device_push_tokens;
create policy "Users update own push tokens"
  on public.device_push_tokens for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "Users delete own push tokens" on public.device_push_tokens;
create policy "Users delete own push tokens"
  on public.device_push_tokens for delete
  to authenticated
  using (user_id = auth.uid());

drop trigger if exists device_push_tokens_set_updated_at on public.device_push_tokens;
create trigger device_push_tokens_set_updated_at
  before update on public.device_push_tokens
  for each row execute function public.set_updated_at();

-- Only signed-in users touch this table from the app. Anonymous clients have
-- no access. The server-side Edge Function uses the service role.
revoke all on table public.device_push_tokens from anon;
revoke all on table public.device_push_tokens from authenticated;
grant select, insert, update, delete on table public.device_push_tokens to authenticated;
grant select, update on table public.device_push_tokens to service_role;
