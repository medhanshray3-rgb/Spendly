-- Spendly · Migration 11: settlement audit trail and statuses
alter type public.settlement_status add value if not exists 'rejected';
alter type public.settlement_status add value if not exists 'disputed';

alter table public.settlements
  add column if not exists confirmed_at timestamptz,
  add column if not exists confirmed_by uuid references public.profiles (id) on delete set null,
  add column if not exists rejected_at timestamptz,
  add column if not exists disputed_at timestamptz;

create table if not exists public.settlement_events (
  id uuid primary key default gen_random_uuid(),
  settlement_id uuid not null references public.settlements (id) on delete cascade,
  group_id uuid not null references public.split_groups (id) on delete cascade,
  actor_id uuid not null references public.profiles (id) on delete cascade,
  action text not null check (action in ('created', 'marked_paid', 'confirmed', 'rejected', 'disputed', 'cancelled', 'note_updated')),
  note text not null default '' check (char_length(note) <= 240),
  created_at timestamptz not null default now()
);

create index if not exists settlement_events_settlement_idx on public.settlement_events (settlement_id, created_at desc);
create index if not exists settlement_events_group_idx on public.settlement_events (group_id, created_at desc);

alter table public.settlement_events enable row level security;

create policy "Members can view settlement events"
  on public.settlement_events for select
  to authenticated
  using (public.is_group_member(group_id));

create policy "Members can insert settlement events"
  on public.settlement_events for insert
  to authenticated
  with check (
    actor_id = (select auth.uid())
    and public.is_group_member(group_id)
  );

drop policy if exists "Creators and group admins can update settlements" on public.settlements;
create policy "Members can update settlements"
  on public.settlements for update
  to authenticated
  using (
    created_by = (select auth.uid())
    or public.is_group_admin(group_id)
    or from_user = (select auth.uid())
    or to_user = (select auth.uid())
  )
  with check (
    public.is_group_member(group_id)
    and public.is_group_member(group_id, from_user)
    and public.is_group_member(group_id, to_user)
  );
