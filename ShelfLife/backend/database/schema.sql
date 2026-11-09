-- Run this in the Supabase SQL editor (Dashboard -> SQL Editor -> New query).
create table if not exists inventory_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid,                       -- TODO: link to auth.users when you add login
  name text not null,
  category text not null default 'other',
  quantity numeric not null default 1,
  unit text not null default 'item',
  storage text not null default 'fridge' check (storage in ('fridge','freezer','pantry')),
  purchased_on date default current_date,
  expires_on date,
  priority boolean not null default false,
  status text not null default 'active' check (status in ('active','consumed','discarded')),
  image_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists inventory_items_active_idx
  on inventory_items (status, expires_on);

-- Also create a Storage bucket named "grocery-images" (Dashboard -> Storage).
