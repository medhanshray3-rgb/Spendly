-- Spendly · Migration 14: group notification delivery
--
-- 1. notify_group_members() sends one notification to every other member of a
--    group, in one call. Each member's "Shared activity" switch is checked, so
--    a user who turned it off gets no alert. The caller must be a group member.
-- 2. Adds the notifications table to the Supabase realtime publication, so the
--    browser can refresh the bell at once when a new alert arrives.
--    (Polling stays as a fallback when realtime is off.)

create or replace function public.notify_group_members(
  p_group_id uuid,
  p_type public.notification_type,
  p_title text,
  p_body text default '',
  p_data jsonb default '{}'::jsonb
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid := auth.uid();
  sent integer := 0;
begin
  if actor_id is null then
    raise exception 'You must be signed in.' using errcode = '28000';
  end if;

  if p_group_id is null or not public.is_group_member(p_group_id, actor_id) then
    raise exception 'You are not a member of this group.' using errcode = '42501';
  end if;

  if p_title is null or char_length(trim(p_title)) < 1 or char_length(trim(p_title)) > 120 then
    raise exception 'Title must be 1 to 120 characters.' using errcode = '22023';
  end if;

  if char_length(coalesce(p_body, '')) > 500 then
    raise exception 'Body must be 500 characters or fewer.' using errcode = '22023';
  end if;

  insert into public.notifications (user_id, type, title, body, data)
  select
    gm.user_id,
    p_type,
    trim(p_title),
    coalesce(p_body, ''),
    coalesce(p_data, '{}'::jsonb) || jsonb_build_object('group_id', p_group_id)
  from public.group_members gm
  left join public.user_preferences up on up.user_id = gm.user_id
  where gm.group_id = p_group_id
    and gm.user_id <> actor_id
    and coalesce(up.notify_group_activity, true);

  get diagnostics sent = row_count;
  return sent;
end;
$$;

revoke all on function public.notify_group_members(uuid, public.notification_type, text, text, jsonb) from public;
grant execute on function public.notify_group_members(uuid, public.notification_type, text, text, jsonb) to authenticated;

-- Notification table privileges: the browser reads, marks as read and deletes
-- only its own rows (Row Level Security). It cannot insert directly.
revoke all on table public.notifications from anon;
grant select, update, delete on table public.notifications to authenticated;

-- Realtime for live bell updates (skipped when the publication is absent).
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'notifications'
    ) then
      execute 'alter publication supabase_realtime add table public.notifications';
    end if;
  end if;
end $$;
