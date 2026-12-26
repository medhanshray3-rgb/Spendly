-- Spendly · Migration 10: atomic shared expense creation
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

  if p_amount <= 0 then
    raise exception 'Amount must be greater than zero.' using errcode = '22023';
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
    if not public.is_group_member(p_group_id, (participant ->> 'user_id')::uuid) then
      raise exception 'A participant is not a group member.' using errcode = '42501';
    end if;
    insert into public.expense_participants (expense_id, user_id, amount_owed, share_units)
    values (
      new_expense_id,
      (participant ->> 'user_id')::uuid,
      (participant ->> 'amount_owed')::bigint,
      case when participant ? 'share_units' and participant ->> 'share_units' is not null
           then (participant ->> 'share_units')::numeric
           else null end
    );
  end loop;

  return new_expense_id;
end;
$$;

revoke all on function public.create_shared_expense(uuid, text, text, bigint, text, uuid, public.split_type, date, uuid, jsonb) from public;
grant execute on function public.create_shared_expense(uuid, text, text, bigint, text, uuid, public.split_type, date, uuid, jsonb) to authenticated;
