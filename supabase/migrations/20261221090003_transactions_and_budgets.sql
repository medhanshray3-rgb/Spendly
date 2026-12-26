-- Spendly · Migration 03: transactions and budgets
--
-- Every row belongs to exactly one user (user_id = auth.uid()).
-- Amounts are positive integers in minor units (paise for INR).
-- Transactions:  the "type" column gives the sign.
-- Budgets:       daily_budgets (one row per day), monthly_budgets (one row per
--                month), category_budgets (one row per category per month).

-- Transactions -----------------------------------------------------------------
create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid()
    references public.profiles (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 80),
  amount bigint not null check (amount > 0),
  type public.transaction_type not null,
  category_id uuid references public.categories (id) on delete set null,
  date date not null default current_date,
  method public.payment_method not null default 'upi',
  description text not null default '' check (char_length(description) <= 240),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on column public.transactions.amount is
  'Positive amount in minor units (paise for INR). type gives the sign.';

create index if not exists transactions_user_date_idx
  on public.transactions (user_id, date desc, created_at desc);
create index if not exists transactions_user_category_idx
  on public.transactions (user_id, category_id);
create index if not exists transactions_user_type_idx
  on public.transactions (user_id, type);
create index if not exists transactions_category_id_idx
  on public.transactions (category_id);

create trigger transactions_set_updated_at
  before update on public.transactions
  for each row execute function public.set_updated_at();

-- Daily budgets ----------------------------------------------------------------
create table if not exists public.daily_budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid()
    references public.profiles (id) on delete cascade,
  budget_date date not null,
  amount bigint not null check (amount > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, budget_date)
);

create trigger daily_budgets_set_updated_at
  before update on public.daily_budgets
  for each row execute function public.set_updated_at();

-- Monthly budgets --------------------------------------------------------------
create table if not exists public.monthly_budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid()
    references public.profiles (id) on delete cascade,
  -- Always the first day of the month: 2026-12-01 means December 2026.
  month date not null check (month = date_trunc('month', month)::date),
  amount bigint not null check (amount > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, month)
);

create trigger monthly_budgets_set_updated_at
  before update on public.monthly_budgets
  for each row execute function public.set_updated_at();

-- Category budgets -------------------------------------------------------------
create table if not exists public.category_budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid()
    references public.profiles (id) on delete cascade,
  category_id uuid not null references public.categories (id) on delete cascade,
  -- Always the first day of the month.
  month date not null check (month = date_trunc('month', month)::date),
  amount bigint not null check (amount > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, category_id, month)
);

create index if not exists category_budgets_user_month_idx
  on public.category_budgets (user_id, month);
create index if not exists category_budgets_category_id_idx
  on public.category_budgets (category_id);

create trigger category_budgets_set_updated_at
  before update on public.category_budgets
  for each row execute function public.set_updated_at();

-- Row Level Security: transactions ---------------------------------------------
alter table public.transactions enable row level security;

create policy "Users can view their own transactions"
  on public.transactions for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can add their own transactions"
  on public.transactions for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and (
      category_id is null
      or exists (
        select 1 from public.categories c
        where c.id = category_id
          and (c.user_id is null or c.user_id = (select auth.uid()))
      )
    )
  );

create policy "Users can update their own transactions"
  on public.transactions for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and (
      category_id is null
      or exists (
        select 1 from public.categories c
        where c.id = category_id
          and (c.user_id is null or c.user_id = (select auth.uid()))
      )
    )
  );

create policy "Users can delete their own transactions"
  on public.transactions for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- Row Level Security: daily budgets --------------------------------------------
alter table public.daily_budgets enable row level security;

create policy "Users can view their own daily budgets"
  on public.daily_budgets for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can add their own daily budgets"
  on public.daily_budgets for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own daily budgets"
  on public.daily_budgets for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own daily budgets"
  on public.daily_budgets for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- Row Level Security: monthly budgets ------------------------------------------
alter table public.monthly_budgets enable row level security;

create policy "Users can view their own monthly budgets"
  on public.monthly_budgets for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can add their own monthly budgets"
  on public.monthly_budgets for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own monthly budgets"
  on public.monthly_budgets for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own monthly budgets"
  on public.monthly_budgets for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- Row Level Security: category budgets -----------------------------------------
alter table public.category_budgets enable row level security;

create policy "Users can view their own category budgets"
  on public.category_budgets for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can add their own category budgets"
  on public.category_budgets for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.categories c
      where c.id = category_id
        and (c.user_id is null or c.user_id = (select auth.uid()))
    )
  );

create policy "Users can update their own category budgets"
  on public.category_budgets for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.categories c
      where c.id = category_id
        and (c.user_id is null or c.user_id = (select auth.uid()))
    )
  );

create policy "Users can delete their own category budgets"
  on public.category_budgets for delete
  to authenticated
  using ((select auth.uid()) = user_id);
