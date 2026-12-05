-- Run in Supabase: SQL Editor → New query → Run.
-- Safe to run again: every statement checks for or replaces what already exists.

-- Tables -------------------------------------------------------------------

create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  type text not null check (type in ('income', 'expense')),
  amount numeric(12, 2) not null check (amount > 0),
  category text not null,
  transaction_date date not null default current_date,
  description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 40),
  created_at timestamptz not null default now(),
  unique (user_id, name)
);

-- Trips: group expenses together and see what a trip cost in total.
create table if not exists public.trips (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 60),
  start_date date,
  end_date date,
  created_at timestamptz not null default now(),
  check (end_date is null or start_date is null or end_date >= start_date)
);

alter table public.transactions
  add column if not exists trip_id uuid references public.trips(id) on delete set null;

-- Spread: count one payment evenly across a range of days (a ski pass over the season).
-- Both dates are set, or neither.
alter table public.transactions
  add column if not exists spread_start date,
  add column if not exists spread_end date;

alter table public.transactions drop constraint if exists transactions_spread_check;
alter table public.transactions add constraint transactions_spread_check check (
  (spread_start is null and spread_end is null)
  or (spread_start is not null and spread_end is not null and spread_end >= spread_start)
);

-- Needs and wants: mark a category as a need or a want (null means not set).
alter table public.categories
  add column if not exists kind text;

alter table public.categories drop constraint if exists categories_kind_check;
alter table public.categories add constraint categories_kind_check check (kind is null or kind in ('need', 'want'));

-- Indexes ------------------------------------------------------------------

create index if not exists transactions_user_date_idx
  on public.transactions (user_id, transaction_date desc);

create index if not exists transactions_trip_idx
  on public.transactions (trip_id);

-- Keep updated_at current ---------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists transactions_set_updated_at on public.transactions;
create trigger transactions_set_updated_at
  before update on public.transactions
  for each row execute function public.set_updated_at();

-- Row level security: each person sees only their own rows ------------------

alter table public.transactions enable row level security;
alter table public.categories enable row level security;
alter table public.trips enable row level security;

drop policy if exists "Users can view their own transactions" on public.transactions;
create policy "Users can view their own transactions"
  on public.transactions for select
  using (auth.uid() = user_id);

-- A transaction may only be attached to a trip owned by the same person.
drop policy if exists "Users can add their own transactions" on public.transactions;
create policy "Users can add their own transactions"
  on public.transactions for insert
  with check (
    auth.uid() = user_id
    and (trip_id is null or exists (select 1 from public.trips where trips.id = trip_id and trips.user_id = auth.uid()))
  );

drop policy if exists "Users can update their own transactions" on public.transactions;
create policy "Users can update their own transactions"
  on public.transactions for update
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and (trip_id is null or exists (select 1 from public.trips where trips.id = trip_id and trips.user_id = auth.uid()))
  );

drop policy if exists "Users can delete their own transactions" on public.transactions;
create policy "Users can delete their own transactions"
  on public.transactions for delete
  using (auth.uid() = user_id);

drop policy if exists "Users can manage their own categories" on public.categories;
create policy "Users can manage their own categories"
  on public.categories for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can manage their own trips" on public.trips;
create policy "Users can manage their own trips"
  on public.trips for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
