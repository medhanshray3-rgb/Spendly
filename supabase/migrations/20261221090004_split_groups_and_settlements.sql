-- Spendly · Migration 04: split groups, shared expenses and settlements
--
-- Access rule: a user can see a group's data only when they are a member of
-- that group. Helper functions below run as the table owner (security definer)
-- so RLS policies can check membership without recursive policy loops.
-- Membership changes go through the security definer functions:
--   create_split_group(group_name, group_description)
--   accept_group_invitation(invitation_token)
--   decline_group_invitation(invitation_token)

-- Split groups -----------------------------------------------------------------
create table if not exists public.split_groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  description text not null default '' check (char_length(description) <= 240),
  created_by uuid not null default auth.uid()
    references public.profiles (id) on delete cascade,
  invite_code text not null unique
    default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists split_groups_created_by_idx on public.split_groups (created_by);

create trigger split_groups_set_updated_at
  before update on public.split_groups
  for each row execute function public.set_updated_at();

-- Group members ----------------------------------------------------------------
create table if not exists public.group_members (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.split_groups (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role public.group_member_role not null default 'member',
  joined_at timestamptz not null default now(),
  unique (group_id, user_id)
);

create index if not exists group_members_user_id_idx on public.group_members (user_id);

-- The owner row cannot be removed or demoted while the group exists.
-- (When the whole group is deleted, the cascade removes the row.)
create or replace function public.protect_group_owner()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    if old.role = 'owner'
      and exists (select 1 from public.split_groups sg where sg.id = old.group_id) then
      raise exception 'The group owner cannot be removed.' using errcode = '42501';
    end if;
    return old;
  end if;

  if old.role = 'owner'
    and (new.role <> 'owner' or new.user_id <> old.user_id or new.group_id <> old.group_id) then
    raise exception 'The group owner role cannot be changed.' using errcode = '42501';
  end if;

  return new;
end;
$$;

revoke all on function public.protect_group_owner() from public;

create trigger group_members_protect_owner
  before update or delete on public.group_members
  for each row execute function public.protect_group_owner();

-- Group invitations ------------------------------------------------------------
create table if not exists public.group_invitations (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.split_groups (id) on delete cascade,
  invited_by uuid not null default auth.uid()
    references public.profiles (id) on delete cascade,
  -- Always stored in lower case. The compare check keeps lookups exact.
  invited_email text not null
    check (char_length(invited_email) between 3 and 254 and invited_email = lower(invited_email)),
  -- Set when the invited user accepts.
  invitee_user_id uuid references public.profiles (id) on delete set null,
  status public.invitation_status not null default 'pending',
  token uuid not null unique default gen_random_uuid(),
  expires_at timestamptz not null default now() + interval '7 days',
  created_at timestamptz not null default now(),
  responded_at timestamptz
);

-- Only one open invitation per email in a group.
create unique index group_invitations_pending_unique
  on public.group_invitations (group_id, invited_email)
  where status = 'pending';

create index if not exists group_invitations_group_id_idx on public.group_invitations (group_id);
create index if not exists group_invitations_invited_email_idx on public.group_invitations (invited_email);
create index if not exists group_invitations_invitee_user_idx on public.group_invitations (invitee_user_id);
create index if not exists group_invitations_invited_by_idx on public.group_invitations (invited_by);

-- Shared expenses --------------------------------------------------------------
create table if not exists public.shared_expenses (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.split_groups (id) on delete cascade,
  created_by uuid not null default auth.uid()
    references public.profiles (id) on delete cascade,
  -- The member who paid the bill. Restricted so a member with payment history
  -- cannot be removed by accident.
  paid_by uuid not null references public.profiles (id) on delete restrict,
  title text not null check (char_length(title) between 1 and 120),
  description text not null default '' check (char_length(description) <= 240),
  amount bigint not null check (amount > 0),
  currency text not null default 'INR'
    check (currency in ('INR', 'USD', 'EUR', 'GBP', 'AED', 'SGD', 'AUD', 'CAD')),
  split_type public.split_type not null default 'equal',
  category_id uuid references public.categories (id) on delete set null,
  expense_date date not null default current_date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists shared_expenses_group_date_idx
  on public.shared_expenses (group_id, expense_date desc, created_at desc);
create index if not exists shared_expenses_paid_by_idx on public.shared_expenses (paid_by);
create index if not exists shared_expenses_created_by_idx on public.shared_expenses (created_by);
create index if not exists shared_expenses_category_id_idx on public.shared_expenses (category_id);

create trigger shared_expenses_set_updated_at
  before update on public.shared_expenses
  for each row execute function public.set_updated_at();

-- Expense participants ---------------------------------------------------------
create table if not exists public.expense_participants (
  id uuid primary key default gen_random_uuid(),
  expense_id uuid not null references public.shared_expenses (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  -- Share of the bill this member owes, in minor units.
  amount_owed bigint not null check (amount_owed >= 0),
  -- Optional units for percentage or share splits.
  share_units numeric(12, 2) check (share_units is null or share_units >= 0),
  created_at timestamptz not null default now(),
  unique (expense_id, user_id)
);

create index if not exists expense_participants_user_id_idx
  on public.expense_participants (user_id);

-- Settlements ------------------------------------------------------------------
create table if not exists public.settlements (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.split_groups (id) on delete cascade,
  created_by uuid not null default auth.uid()
    references public.profiles (id) on delete cascade,
  from_user uuid not null references public.profiles (id) on delete restrict,
  to_user uuid not null references public.profiles (id) on delete restrict,
  amount bigint not null check (amount > 0),
  note text not null default '' check (char_length(note) <= 240),
  status public.settlement_status not null default 'completed',
  settled_at timestamptz default now(),
  created_at timestamptz not null default now(),
  check (from_user <> to_user)
);

create index if not exists settlements_group_created_idx
  on public.settlements (group_id, created_at desc);
create index if not exists settlements_from_user_idx on public.settlements (from_user);
create index if not exists settlements_to_user_idx on public.settlements (to_user);
create index if not exists settlements_created_by_idx on public.settlements (created_by);

-- Helper functions (run as table owner; never trust arguments alone) -----------
create or replace function public.is_group_member(
  target_group_id uuid,
  target_user_id uuid default auth.uid()
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.group_members gm
    where gm.group_id = target_group_id
      and gm.user_id = coalesce(target_user_id, auth.uid())
  );
$$;

create or replace function public.is_group_admin(
  target_group_id uuid,
  target_user_id uuid default auth.uid()
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.group_members gm
    where gm.group_id = target_group_id
      and gm.user_id = coalesce(target_user_id, auth.uid())
      and gm.role in ('owner', 'admin')
  );
$$;

create or replace function public.is_group_owner(
  target_group_id uuid,
  target_user_id uuid default auth.uid()
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.group_members gm
    where gm.group_id = target_group_id
      and gm.user_id = coalesce(target_user_id, auth.uid())
      and gm.role = 'owner'
  );
$$;

-- True when the signed-in user shares at least one group with other_user_id.
create or replace function public.shares_group_with(other_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.group_members mine
    join public.group_members theirs on theirs.group_id = mine.group_id
    where mine.user_id = auth.uid()
      and theirs.user_id = other_user_id
      and mine.user_id <> theirs.user_id
  );
$$;

-- True when the signed-in user is a member of the group that owns the expense.
create or replace function public.is_expense_group_member(target_expense_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.shared_expenses se
    join public.group_members gm on gm.group_id = se.group_id
    where se.id = target_expense_id
      and gm.user_id = auth.uid()
  );
$$;

-- True when target_user_id belongs to the group that owns the expense.
create or replace function public.is_user_in_expense_group(
  target_expense_id uuid,
  target_user_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.shared_expenses se
    join public.group_members gm on gm.group_id = se.group_id
    where se.id = target_expense_id
      and gm.user_id = target_user_id
  );
$$;

-- True when the signed-in user may change an expense: its creator or a group admin.
create or replace function public.can_edit_expense(target_expense_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.shared_expenses se
    where se.id = target_expense_id
      and (se.created_by = auth.uid() or public.is_group_admin(se.group_id))
  );
$$;

revoke all on function public.is_group_member(uuid, uuid) from public;
revoke all on function public.is_group_admin(uuid, uuid) from public;
revoke all on function public.is_group_owner(uuid, uuid) from public;
revoke all on function public.shares_group_with(uuid) from public;
revoke all on function public.is_expense_group_member(uuid) from public;
revoke all on function public.is_user_in_expense_group(uuid, uuid) from public;
revoke all on function public.can_edit_expense(uuid) from public;

grant execute on function public.is_group_member(uuid, uuid) to authenticated;
grant execute on function public.is_group_admin(uuid, uuid) to authenticated;
grant execute on function public.is_group_owner(uuid, uuid) to authenticated;
grant execute on function public.shares_group_with(uuid) to authenticated;
grant execute on function public.is_expense_group_member(uuid) to authenticated;
grant execute on function public.is_user_in_expense_group(uuid, uuid) to authenticated;
grant execute on function public.can_edit_expense(uuid) to authenticated;

-- Create a group and its owner membership in one step --------------------------
create or replace function public.create_split_group(
  group_name text,
  group_description text default ''
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_group_id uuid;
  current_user_id uuid := auth.uid();
begin
  if current_user_id is null then
    raise exception 'You must be signed in.' using errcode = '28000';
  end if;

  insert into public.split_groups (name, description, created_by)
  values (trim(group_name), coalesce(trim(group_description), ''), current_user_id)
  returning id into new_group_id;

  insert into public.group_members (group_id, user_id, role)
  values (new_group_id, current_user_id, 'owner');

  return new_group_id;
end;
$$;

-- Accept an invitation (creates the membership and marks the invite) -----------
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

  if not (
    invitation.invited_email = current_email
    or invitation.invitee_user_id = current_user_id
  ) then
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

-- Decline an invitation --------------------------------------------------------
create or replace function public.decline_group_invitation(invitation_token uuid)
returns void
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

  if not (
    invitation.invited_email = current_email
    or invitation.invitee_user_id = current_user_id
  ) then
    raise exception 'This invitation was sent to a different email address.'
      using errcode = '42501';
  end if;

  update public.group_invitations
  set status = 'declined',
      invitee_user_id = current_user_id,
      responded_at = now()
  where id = invitation.id;
end;
$$;

revoke all on function public.create_split_group(text, text) from public;
revoke all on function public.accept_group_invitation(uuid) from public;
revoke all on function public.decline_group_invitation(uuid) from public;

grant execute on function public.create_split_group(text, text) to authenticated;
grant execute on function public.accept_group_invitation(uuid) to authenticated;
grant execute on function public.decline_group_invitation(uuid) to authenticated;

-- Group co-members can read each other's profiles -------------------------------
-- (Profiles table and its owner policy are in migration 02.)
create policy "Group co-members can view each other's profiles"
  on public.profiles for select
  to authenticated
  using (public.shares_group_with(id));

-- Row Level Security: split_groups ---------------------------------------------
alter table public.split_groups enable row level security;

create policy "Members can view their groups"
  on public.split_groups for select
  to authenticated
  using (public.is_group_member(id));

-- Creating a group directly is allowed for the creator; the create_split_group
-- function also adds the owner membership.
create policy "Signed-in users can create groups"
  on public.split_groups for insert
  to authenticated
  with check (created_by = (select auth.uid()));

create policy "Group admins can update their group"
  on public.split_groups for update
  to authenticated
  using (public.is_group_admin(id))
  with check (public.is_group_admin(id));

create policy "Only the group owner can delete a group"
  on public.split_groups for delete
  to authenticated
  using (public.is_group_owner(id));

-- Row Level Security: group_members --------------------------------------------
-- Inserts happen through the security definer functions above.
alter table public.group_members enable row level security;

create policy "Members can view the member list of their groups"
  on public.group_members for select
  to authenticated
  using (public.is_group_member(group_id));

create policy "Group admins can update members"
  on public.group_members for update
  to authenticated
  using (public.is_group_admin(group_id))
  with check (public.is_group_admin(group_id));

create policy "Members can leave and admins can remove members"
  on public.group_members for delete
  to authenticated
  using (user_id = (select auth.uid()) or public.is_group_admin(group_id));

-- Row Level Security: group_invitations ----------------------------------------
alter table public.group_invitations enable row level security;

create policy "Invites are visible to the group admins, the inviter and the invitee"
  on public.group_invitations for select
  to authenticated
  using (
    invited_by = (select auth.uid())
    or invitee_user_id = (select auth.uid())
    or invited_email = lower(coalesce(auth.jwt() ->> 'email', ''))
    or public.is_group_admin(group_id)
  );

create policy "Group admins can send invitations"
  on public.group_invitations for insert
  to authenticated
  with check (
    invited_by = (select auth.uid())
    and public.is_group_admin(group_id)
  );

create policy "Group admins and the invitee can update an invitation"
  on public.group_invitations for update
  to authenticated
  using (
    public.is_group_admin(group_id)
    or invitee_user_id = (select auth.uid())
    or invited_email = lower(coalesce(auth.jwt() ->> 'email', ''))
  )
  with check (
    public.is_group_admin(group_id)
    or invitee_user_id = (select auth.uid())
    or invited_email = lower(coalesce(auth.jwt() ->> 'email', ''))
  );

create policy "Group admins can remove invitations"
  on public.group_invitations for delete
  to authenticated
  using (public.is_group_admin(group_id));

-- Row Level Security: shared_expenses ------------------------------------------
alter table public.shared_expenses enable row level security;

create policy "Members can view their group expenses"
  on public.shared_expenses for select
  to authenticated
  using (public.is_group_member(group_id));

create policy "Members can add group expenses"
  on public.shared_expenses for insert
  to authenticated
  with check (
    created_by = (select auth.uid())
    and public.is_group_member(group_id)
    and public.is_group_member(group_id, paid_by)
    and (
      category_id is null
      or exists (
        select 1 from public.categories c
        where c.id = category_id
          and (c.user_id is null or c.user_id = (select auth.uid()))
      )
    )
  );

create policy "Creators and group admins can update an expense"
  on public.shared_expenses for update
  to authenticated
  using (public.can_edit_expense(id))
  with check (
    public.can_edit_expense(id)
    and public.is_group_member(group_id)
    and public.is_group_member(group_id, paid_by)
    and (
      category_id is null
      or exists (
        select 1 from public.categories c
        where c.id = category_id
          and (c.user_id is null or c.user_id = (select auth.uid()))
      )
    )
  );

create policy "Creators and group admins can delete an expense"
  on public.shared_expenses for delete
  to authenticated
  using (public.can_edit_expense(id));

-- Row Level Security: expense_participants -------------------------------------
alter table public.expense_participants enable row level security;

create policy "Members can view who shares their group expenses"
  on public.expense_participants for select
  to authenticated
  using (public.is_expense_group_member(expense_id));

create policy "Expense editors can add participants"
  on public.expense_participants for insert
  to authenticated
  with check (
    public.can_edit_expense(expense_id)
    and public.is_user_in_expense_group(expense_id, user_id)
  );

create policy "Expense editors can update participants"
  on public.expense_participants for update
  to authenticated
  using (public.can_edit_expense(expense_id))
  with check (
    public.can_edit_expense(expense_id)
    and public.is_user_in_expense_group(expense_id, user_id)
  );

create policy "Expense editors can remove participants"
  on public.expense_participants for delete
  to authenticated
  using (public.can_edit_expense(expense_id));

-- Row Level Security: settlements ----------------------------------------------
alter table public.settlements enable row level security;

create policy "Members can view their group settlements"
  on public.settlements for select
  to authenticated
  using (public.is_group_member(group_id));

create policy "Members can record settlements"
  on public.settlements for insert
  to authenticated
  with check (
    created_by = (select auth.uid())
    and public.is_group_member(group_id)
    and public.is_group_member(group_id, from_user)
    and public.is_group_member(group_id, to_user)
    and (from_user = (select auth.uid()) or public.is_group_admin(group_id))
  );

create policy "Creators and group admins can update settlements"
  on public.settlements for update
  to authenticated
  using (created_by = (select auth.uid()) or public.is_group_admin(group_id))
  with check (
    public.is_group_member(group_id)
    and public.is_group_member(group_id, from_user)
    and public.is_group_member(group_id, to_user)
  );

create policy "Creators and group admins can delete settlements"
  on public.settlements for delete
  to authenticated
  using (created_by = (select auth.uid()) or public.is_group_admin(group_id));
