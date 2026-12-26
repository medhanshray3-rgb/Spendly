-- Spendly · Migration 01: enums and shared functions
--
-- Apply the files in supabase/migrations in number order:
--   Supabase CLI:  npx supabase db push
--   Or paste each file in the Supabase SQL Editor and run it.
--
-- gen_random_uuid() is built into PostgreSQL 13+ and needs no extension.
-- All amounts are stored in minor units (paise for INR), never as floats.

-- Transaction direction --------------------------------------------------------
do $$ begin create type public.transaction_type as enum ('expense', 'income'); exception when duplicate_object then null; end $$;

-- Payment methods (labels are mapped in the frontend) --------------------------
do $$ begin create type public.payment_method as enum (
  'upi',
  'credit_card',
  'debit_card',
  'cash',
  'bank_transfer',
  'wallet'
); exception when duplicate_object then null; end $$;

-- Split groups -----------------------------------------------------------------
do $$ begin create type public.group_member_role as enum ('owner', 'admin', 'member'); exception when duplicate_object then null; end $$;

do $$ begin create type public.invitation_status as enum (
  'pending',
  'accepted',
  'declined',
  'revoked',
  'expired'
); exception when duplicate_object then null; end $$;

do $$ begin create type public.split_type as enum ('equal', 'exact', 'percentage', 'shares'); exception when duplicate_object then null; end $$;

do $$ begin create type public.settlement_status as enum ('pending', 'completed', 'cancelled'); exception when duplicate_object then null; end $$;

-- Notifications ----------------------------------------------------------------
do $$ begin create type public.notification_type as enum (
  'budget_warning',
  'group_invitation',
  'expense_added',
  'settlement',
  'system'
); exception when duplicate_object then null; end $$;

-- Keep updated_at current ------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
