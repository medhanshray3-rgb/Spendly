-- Spendly · Migration 12: notification helpers
alter type public.notification_type add value if not exists 'budget_daily';
alter type public.notification_type add value if not exists 'budget_monthly';
alter type public.notification_type add value if not exists 'budget_category';
alter type public.notification_type add value if not exists 'group_member_joined';
alter type public.notification_type add value if not exists 'settlement_request';
alter type public.notification_type add value if not exists 'settlement_confirmed';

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
begin
  if p_user_id is null then
    raise exception 'user_id required' using errcode = '22023';
  end if;
  insert into public.notifications (user_id, type, title, body, data)
  values (p_user_id, p_type, trim(p_title), coalesce(p_body, ''), coalesce(p_data, '{}'::jsonb))
  returning id into new_id;
  return new_id;
end;
$$;

revoke all on function public.create_notification(uuid, public.notification_type, text, text, jsonb) from public;
grant execute on function public.create_notification(uuid, public.notification_type, text, text, jsonb) to authenticated;
