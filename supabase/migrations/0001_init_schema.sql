-- AutoReach — core schema: profiles + saved leads, with RLS.
-- Safe to run multiple times (idempotent). Works whether or not the tables
-- already exist: missing tables are created, existing ones get any new columns.

-- ─────────────────────────────────────────────────────────────
-- 1. profiles  (1:1 with auth.users)
-- ─────────────────────────────────────────────────────────────
create table if not exists public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  email       text,
  full_name   text,
  avatar_url  text,
  plan        text not null default 'free',   -- free | starter | pro | agency
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- add columns if an older/minimal profiles table already exists
alter table public.profiles add column if not exists plan text not null default 'free';

-- ─────────────────────────────────────────────────────────────
-- 2. lead pipeline status enum
-- ─────────────────────────────────────────────────────────────
do $$ begin
  create type public.lead_status as enum ('new', 'contacted', 'proposal', 'won', 'lost');
exception when duplicate_object then null;
end $$;

-- ─────────────────────────────────────────────────────────────
-- 3. leads  (a user's saved leads)
-- ─────────────────────────────────────────────────────────────
create table if not exists public.leads (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users(id) on delete cascade,
  place_id      text,
  business_name text not null,
  phone         text,
  phone_intl    text,
  email         text,
  website       text,
  has_website   boolean not null default false,
  address       text,
  rating        numeric(2,1),
  review_count  integer,
  industry      text,
  location      text,
  status        public.lead_status not null default 'new',
  notes         text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- bring an older/minimal leads table up to date
alter table public.leads add column if not exists place_id     text;
alter table public.leads add column if not exists phone_intl   text;
alter table public.leads add column if not exists rating       numeric(2,1);
alter table public.leads add column if not exists review_count integer;
alter table public.leads add column if not exists industry     text;
alter table public.leads add column if not exists location     text;
alter table public.leads add column if not exists notes        text;
alter table public.leads add column if not exists status       public.lead_status not null default 'new';
-- phone may be missing on real leads, so it must be nullable
alter table public.leads alter column phone drop not null;

create index if not exists leads_user_id_idx on public.leads (user_id);
-- one saved row per business per user (only enforced when place_id is present)
create unique index if not exists leads_user_place_uniq
  on public.leads (user_id, place_id) where place_id is not null;

-- ─────────────────────────────────────────────────────────────
-- 4. keep updated_at fresh
-- ─────────────────────────────────────────────────────────────
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end; $$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists leads_set_updated_at on public.leads;
create trigger leads_set_updated_at
  before update on public.leads
  for each row execute function public.set_updated_at();

-- ─────────────────────────────────────────────────────────────
-- 5. auto-create a profile row when a user signs up
-- ─────────────────────────────────────────────────────────────
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url)
  values (
    new.id,
    new.email,
    new.raw_user_meta_data->>'full_name',
    new.raw_user_meta_data->>'avatar_url'
  )
  on conflict (id) do nothing;
  return new;
end; $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ─────────────────────────────────────────────────────────────
-- 6. Row Level Security — every user sees only their own rows
-- ─────────────────────────────────────────────────────────────
alter table public.profiles enable row level security;
alter table public.leads    enable row level security;

-- profiles: a user can read/update/insert only their own profile
drop policy if exists profiles_select_own on public.profiles;
create policy profiles_select_own on public.profiles
  for select using (auth.uid() = id);

drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists profiles_insert_own on public.profiles;
create policy profiles_insert_own on public.profiles
  for insert with check (auth.uid() = id);

-- leads: full CRUD, but only on rows the user owns
drop policy if exists leads_select_own on public.leads;
create policy leads_select_own on public.leads
  for select using (auth.uid() = user_id);

drop policy if exists leads_insert_own on public.leads;
create policy leads_insert_own on public.leads
  for insert with check (auth.uid() = user_id);

drop policy if exists leads_update_own on public.leads;
create policy leads_update_own on public.leads
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists leads_delete_own on public.leads;
create policy leads_delete_own on public.leads
  for delete using (auth.uid() = user_id);
