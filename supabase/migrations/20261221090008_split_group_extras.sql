-- Spendly · Migration 08: optional group purpose and image
alter table public.split_groups
  add column if not exists purpose text not null default ''
    check (char_length(purpose) <= 120);

alter table public.split_groups
  add column if not exists image_url text;
