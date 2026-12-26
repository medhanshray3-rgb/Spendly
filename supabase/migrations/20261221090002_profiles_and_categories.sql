-- Spendly · Migration 02: profiles and categories
--
-- profiles: one row per auth user. A trigger on auth.users creates the row on
-- sign-up, so the app never has to insert it from the browser.
-- categories: built-in categories have user_id = null and are shared by all
-- users. A user can also add private categories with user_id = auth.uid().

-- Profiles ---------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '' check (char_length(full_name) <= 80),
  email text,
  avatar_url text,
  currency text not null default 'INR'
    check (currency in ('INR', 'USD', 'EUR', 'GBP', 'AED', 'SGD', 'AUD', 'CAD')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.profiles is
  'Public profile for each Supabase auth user. Created by trigger on auth.users.';

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Create a profile when a user signs up (email or OAuth) -----------------------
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

  return new;
end;
$$;

revoke all on function public.handle_new_user() from public;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Keep the profile email in step with the auth email ---------------------------
create or replace function public.handle_user_email_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles
  set email = new.email
  where id = new.id;

  return new;
end;
$$;

revoke all on function public.handle_user_email_update() from public;

create trigger on_auth_user_email_updated
  after update of email on auth.users
  for each row
  when (old.email is distinct from new.email)
  execute function public.handle_user_email_update();

-- Categories -------------------------------------------------------------------
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  -- null = built-in category shared by every user.
  user_id uuid references public.profiles (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  icon text not null default 'tag' check (char_length(icon) <= 40),
  color text not null default '#A1A1AA' check (char_length(color) <= 16),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.categories is
  'Expense and income categories. user_id is null for the built-in Spendly categories.';

-- One built-in category per name.
create unique index categories_system_name_key
  on public.categories (lower(name))
  where user_id is null;

-- One custom category per name for each user.
create unique index categories_user_name_key
  on public.categories (user_id, lower(name))
  where user_id is not null;

create index if not exists categories_user_id_idx on public.categories (user_id);

create trigger categories_set_updated_at
  before update on public.categories
  for each row execute function public.set_updated_at();

-- Built-in categories. Fixed ids keep the frontend mapping stable.
insert into public.categories (id, user_id, name, icon, color, sort_order) values
  ('00000000-0000-4000-8000-000000000001', null, 'Food', 'utensils', '#22C55E', 1),
  ('00000000-0000-4000-8000-000000000002', null, 'Shopping', 'shopping-bag', '#86EFAC', 2),
  ('00000000-0000-4000-8000-000000000003', null, 'Travel', 'plane', '#2DD4BF', 3),
  ('00000000-0000-4000-8000-000000000004', null, 'Transportation', 'car', '#F59E0B', 4),
  ('00000000-0000-4000-8000-000000000005', null, 'Education', 'graduation-cap', '#A1A1AA', 5),
  ('00000000-0000-4000-8000-000000000006', null, 'Healthcare', 'heart-pulse', '#EF4444', 6),
  ('00000000-0000-4000-8000-000000000007', null, 'Entertainment', 'film', '#71717A', 7),
  ('00000000-0000-4000-8000-000000000008', null, 'Bills', 'zap', '#FB923C', 8),
  ('00000000-0000-4000-8000-000000000009', null, 'Groceries', 'shopping-cart', '#4ADE80', 9),
  ('00000000-0000-4000-8000-000000000010', null, 'Other', 'tag', '#52525B', 10);

-- Row Level Security: profiles -------------------------------------------------
alter table public.profiles enable row level security;

-- Users can read their own profile. Group co-members can also read it
-- (policy added in migration 04 after the group helper exists).
create policy "Profiles are visible to their owner"
  on public.profiles for select
  to authenticated
  using ((select auth.uid()) = id);

-- Fallback insert for the owner only. Normally the trigger creates the row.
create policy "Users can create their own profile"
  on public.profiles for insert
  to authenticated
  with check ((select auth.uid()) = id);

create policy "Users can update their own profile"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- No delete policy: profiles are removed by the auth.users cascade.

-- Row Level Security: categories -----------------------------------------------
alter table public.categories enable row level security;

create policy "Anyone signed in can view built-in and own categories"
  on public.categories for select
  to authenticated
  using (user_id is null or user_id = (select auth.uid()));

create policy "Users can add their own categories"
  on public.categories for insert
  to authenticated
  with check (user_id = (select auth.uid()));

create policy "Users can update their own categories"
  on public.categories for update
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "Users can delete their own categories"
  on public.categories for delete
  to authenticated
  using (user_id = (select auth.uid()));
