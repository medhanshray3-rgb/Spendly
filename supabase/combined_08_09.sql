-- Spendly · Combined migrations 08 + 09
-- Run this in the Supabase SQL editor (Dashboard -> SQL Editor -> New query -> paste -> Run).

-- ============================================================
-- Migration 08: optional group purpose and image
-- ============================================================
alter table public.split_groups
  add column if not exists purpose text not null default ''
    check (char_length(purpose) <= 120);

alter table public.split_groups
  add column if not exists image_url text;

-- ============================================================
-- Migration 09: invitation links
-- ============================================================

-- 1. Allow link invitations with no specific email address.
alter table public.group_invitations
  alter column invited_email drop not null;

alter table public.group_invitations
  drop constraint if exists group_invitations_invited_email_check;

alter table public.group_invitations
  add constraint group_invitations_invited_email_check
  check (
    invited_email is null
    or (
      char_length(invited_email) between 3 and 254
      and invited_email = lower(invited_email)
    )
  );

-- Only enforce one open invitation per email when an email is present.
drop index if exists group_invitations_pending_unique;
create unique index group_invitations_pending_unique
  on public.group_invitations (group_id, invited_email)
  where status = 'pending' and invited_email is not null;

-- 2. Update accept_group_invitation to accept link invitations (no email).
create or replace function public.accept_group_invitation(invitation_token uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  invitation public.group_invitations%rowtype;
  current_user_id uuid := auth.uid();
  current_email text := lower(coalesce(auth.jwt() ->> 'email', ''));
begin
  if current_user_id is null then
    raise exception 'You must be signed in.' using errcode = '28000';
  end if;

  select * into invitation
  from public.group_invitations gi
  where gi.token = invitation_token
  for update;

  if not found then
    raise exception 'This invitation does not exist.' using errcode = 'P0002';
  end if;

  if invitation.status <> 'pending' then
    raise exception 'This invitation is no longer pending.' using errcode = '22023';
  end if;

  if invitation.expires_at <= now() then
    update public.group_invitations
    set status = 'expired'
    where id = invitation.id;
    raise exception 'This invitation has expired.' using errcode = '22023';
  end if;

  if invitation.invited_email is not null
     and invitation.invited_email <> current_email
     and invitation.invitee_user_id is distinct from current_user_id then
    raise exception 'This invitation was sent to a different email address.'
      using errcode = '42501';
  end if;

  insert into public.group_members (group_id, user_id, role)
  values (invitation.group_id, current_user_id, 'member')
  on conflict (group_id, user_id) do nothing;

  update public.group_invitations
  set status = 'accepted',
      invitee_user_id = current_user_id,
      responded_at = now()
  where id = invitation.id;

  return invitation.group_id;
end;
$$;

-- 3. Public (anon-safe) lookup of a pending invitation by token.
create or replace function public.get_invitation_details(invitation_token uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  invitation public.group_invitations%rowtype;
  grp public.split_groups%rowtype;
  member_count integer;
  inviter_name text;
begin
  select * into invitation
  from public.group_invitations gi
  where gi.token = invitation_token;

  if not found then
    return jsonb_build_object('found', false);
  end if;

  select * into grp from public.split_groups sg where sg.id = invitation.group_id;

  select count(*)::integer into member_count
  from public.group_members gm
  where gm.group_id = invitation.group_id;

  select coalesce(p.full_name, p.email) into inviter_name
  from public.profiles p
  where p.id = invitation.invited_by;

  return jsonb_build_object(
    'found', true,
    'id', invitation.id,
    'token', invitation.token,
    'group_id', invitation.group_id,
    'group_name', grp.name,
    'group_description', grp.description,
    'group_purpose', grp.purpose,
    'group_image_url', grp.image_url,
    'member_count', member_count,
    'invited_by_name', inviter_name,
    'status', invitation.status,
    'expires_at', invitation.expires_at,
    'expired', invitation.expires_at <= now()
  );
end;
$$;

revoke all on function public.get_invitation_details(uuid) from public;
grant execute on function public.get_invitation_details(uuid) to anon, authenticated;
