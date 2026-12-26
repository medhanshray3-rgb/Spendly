-- Spendly · Migration 13: settlement permissions, expense validation, notification limits
--
-- 1. A pending settlement can only be confirmed, rejected or disputed by the
--    receiving user (to_user). The payer can only cancel their own pending
--    settlement. Group admins can still update pending rows.
-- 2. create_shared_expense checks that participant shares add up to the bill
--    and that input values are valid.
-- 3. create_notification only lets a user notify themselves or another member
--    of a group they share.

drop policy if exists "Members can update settlements" on public.settlements;

create policy "Receiver can confirm, reject or dispute a pending settlement"
  on public.settlements for update
  to authenticated
  using (to_user = (select auth.uid()) and status = 'pending')
  with check (
    to_user = (select auth.uid())
    and status in ('completed', 'rejected', 'disputed')
  );

create policy "Payer can cancel a pending settlement"
  on public.settlements for update
  to authenticated
  using (from_user = (select auth.uid()) and status = 'pending')
  with check (from_user = (select auth.uid()) and status = 'cancelled');

create policy "Group admins can cancel, reject or dispute pending settlements"
  on public.settlements for update
  to authenticated
  using (public.is_group_admin(group_id) and status = 'pending')
  with check (
    public.is_group_member(group_id)
    and public.is_group_member(group_id, from_user)
    and public.is_group_member(group_id, to_user)
    and status in ('cancelled', 'rejected', 'disputed')
  );

create or replace function public.create_shared_expense(
  p_group_id uuid,
  p_title text,
  p_description text,
  p_amount bigint,
  p_currency text,
  p_paid_by uuid,
  p_split_type public.split_type,
  p_expense_date date,
  p_category_id uuid,
  p_participants jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  new_expense_id uuid;
  participant jsonb;
  participant_user uuid;
  owed bigint;
  total_owed bigint := 0;
begin
  if current_user_id is null then
    raise exception 'You must be signed in.' using errcode = '28000';
  end if;

  if not public.is_group_member(p_group_id, current_user_id) then
    raise exception 'You are not a member of this group.' using errcode = '42501';
  end if;

  if not public.is_group_member(p_group_id, p_paid_by) then
    raise exception 'The payer must be a group member.' using errcode = '42501';
  end if;

  if p_amount is null or p_amount <= 0 then
    raise exception 'Amount must be greater than zero.' using errcode = '22023';
  end if;

  if p_title is null or char_length(trim(p_title)) < 1 or char_length(trim(p_title)) > 120 then
    raise exception 'Title must be 1 to 120 characters.' using errcode = '22023';
  end if;

  if p_description is not null and char_length(p_description) > 240 then
    raise exception 'Description must be 240 characters or fewer.' using errcode = '22023';
  end if;

  if p_currency is null or p_currency not in ('INR', 'USD', 'EUR', 'GBP', 'AED', 'SGD', 'AUD', 'CAD') then
    raise exception 'Currency is not supported.' using errcode = '22023';
  end if;

  if p_expense_date is null then
    raise exception 'Expense date is required.' using errcode = '22023';
  end if;

  if p_category_id is not null then
    if not exists (
      select 1 from public.categories c
      where c.id = p_category_id
        and (c.user_id is null or c.user_id = current_user_id)
    ) then
      raise exception 'Invalid category.' using errcode = '22023';
    end if;
  end if;

  if p_participants is null
    or jsonb_typeof(p_participants) <> 'array'
    or jsonb_array_length(p_participants) = 0 then
    raise exception 'Select at least one person to split with.' using errcode = '22023';
  end if;

  insert into public.shared_expenses (
    group_id, created_by, paid_by, title, description, amount, currency,
    split_type, category_id, expense_date
  )
  values (
    p_group_id, current_user_id, p_paid_by, trim(p_title),
    coalesce(p_description, ''), p_amount, p_currency, p_split_type,
    p_category_id, p_expense_date
  )
  returning id into new_expense_id;

  for participant in select * from jsonb_array_elements(p_participants) loop
    participant_user := (participant ->> 'user_id')::uuid;
    if participant_user is null then
      raise exception 'A participant is missing.' using errcode = '22023';
    end if;
    if not public.is_group_member(p_group_id, participant_user) then
      raise exception 'A participant is not a group member.' using errcode = '42501';
    end if;
    owed := coalesce((participant ->> 'amount_owed')::bigint, 0);
    if owed < 0 then
      raise exception 'Participant amounts cannot be negative.' using errcode = '22023';
    end if;
    total_owed := total_owed + owed;

    insert into public.expense_participants (expense_id, user_id, amount_owed, share_units)
    values (
      new_expense_id,
      participant_user,
      owed,
      case when participant ? 'share_units' and participant ->> 'share_units' is not null
           then (participant ->> 'share_units')::numeric
           else null end
    );
  end loop;

  if total_owed <> p_amount then
    raise exception 'Participant amounts must add up to the expense amount.'
      using errcode = '22023';
  end if;

  return new_expense_id;
end;
$$;

revoke all on function public.create_shared_expense(uuid, text, text, bigint, text, uuid, public.split_type, date, uuid, jsonb) from public;
grant execute on function public.create_shared_expense(uuid, text, text, bigint, text, uuid, public.split_type, date, uuid, jsonb) to authenticated;

create or replace function public.create_notification(
  p_user_id uuid,
  p_type public.notification_type,
  p_title text,
  p_body text default '',
  p_data jsonb default '{}'::jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_id uuid;
  actor_id uuid := auth.uid();
begin
  if p_user_id is null then
    raise exception 'user_id required' using errcode = '22023';
  end if;
  if actor_id is null then
    raise exception 'You must be signed in.' using errcode = '28000';
  end if;
  if p_user_id <> actor_id and not public.shares_group_with(p_user_id) then
    raise exception 'You can only notify yourself or members of your groups.'
      using errcode = '42501';
  end if;
  insert into public.notifications (user_id, type, title, body, data)
  values (p_user_id, p_type, trim(p_title), coalesce(p_body, ''), coalesce(p_data, '{}'::jsonb))
  returning id into new_id;
  return new_id;
end;
$$;

revoke all on function public.create_notification(uuid, public.notification_type, text, text, jsonb) from public;
grant execute on function public.create_notification(uuid, public.notification_type, text, text, jsonb) to authenticated;
