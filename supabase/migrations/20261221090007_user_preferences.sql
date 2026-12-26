-- Spendly · Migration 07: user preferences
--
-- One row per user, created together with the profile on sign-up.
-- The row holds the currency and the notification switches of the settings page.
-- profiles.currency stays in step through a trigger.
-- Every user can read and change only their own row (Row Level Security).

create table if not exists public.user_preferences (
  user_id uuid primary key default auth.uid()
    references public.profiles (id) on delete cascade,
  currency text not null default 'INR'
    check (currency in ('INR', 'USD', 'EUR', 'GBP', 'AED', 'SGD', 'AUD', 'CAD')),
  notify_budget_warnings boolean not null default true,
  notify_group_activity boolean not null default true,
  notify_weekly_summary boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.user_preferences is
  'One row per user: currency and notification switches. Created by trigger on auth.users.';

create trigger user_preferences_set_updated_at
  before update on public.user_preferences
  for each row execute function public.set_updated_at();

-- Keep profiles.currency in step with the preference -----------------------------
create or replace function public.sync_preference_currency()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles
  set currency = new.currency
  where id = new.user_id
    and currency <> new.currency;

  return new;
end;
$$;

revoke all on function public.sync_preference_currency() from public;

create trigger user_preferences_sync_currency
  after insert or update of currency on public.user_preferences
  for each row execute function public.sync_preference_currency();

-- Sign-up creates the profile and the preferences row in one step ---------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, email, avatar_url)
  values (
    new.id,
    left(
      coalesce(
        nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
        nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
        ''
      ),
      80
    ),
    new.email,
    coalesce(
      nullif(new.raw_user_meta_data ->> 'avatar_url', ''),
      nullif(new.raw_user_meta_data ->> 'picture', ''),
      nullif(new.raw_user_meta_data ->> 'photo', '')
    )
  )
  on conflict (id) do nothing;

  insert into public.user_preferences (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

revoke all on function public.handle_new_user() from public;

-- Accounts that already exist get their default preferences row -----------------
insert into public.user_preferences (user_id)
select p.id from public.profiles p
on conflict (user_id) do nothing;

-- Row Level Security ------------------------------------------------------------
alter table public.user_preferences enable row level security;

create policy "Users can view their own preferences"
  on public.user_preferences for select
  to authenticated
  using ((select auth.uid()) = user_id);

-- Fallback insert for the owner only. Normally the sign-up trigger inserts it.
create policy "Users can create their own preferences"
  on public.user_preferences for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own preferences"
  on public.user_preferences for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- No delete policy: the row is removed by the profiles cascade.

-- Privileges --------------------------------------------------------------------
revoke all on table public.user_preferences from anon;
grant select, insert, update, delete on table public.user_preferences to authenticated;
