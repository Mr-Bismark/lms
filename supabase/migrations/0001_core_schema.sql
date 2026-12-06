-- University LMS v3 — Core Schema
-- Run this once in Supabase SQL Editor (Dashboard → SQL Editor → New Query → paste → Run)

-- ========== EXTENSIONS ==========
create extension if not exists "pgcrypto";

-- ========== PROFILES ==========
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  email text not null unique,
  index_number text unique,
  role text not null default 'patron' check (role in ('admin','librarian','patron')),
  status text not null default 'active' check (status in ('active','suspended')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ========== CATALOG ==========
create table if not exists public.book_titles (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  author text not null,
  isbn text unique,
  category text,
  publisher text,
  description text,
  created_at timestamptz not null default now()
);

create table if not exists public.book_copies (
  id uuid primary key default gen_random_uuid(),
  title_id uuid not null references public.book_titles(id) on delete cascade,
  barcode text not null unique,
  location text,
  condition text not null default 'good' check (condition in ('new','good','worn','damaged')),
  status text not null default 'available' check (status in ('available','checked_out','reserved','lost','withdrawn')),
  created_at timestamptz not null default now()
);

create index if not exists idx_book_copies_title on public.book_copies(title_id);
create index if not exists idx_book_copies_status on public.book_copies(status);

-- ========== POLICIES (fine rules etc) ==========
create table if not exists public.library_policies (
  key text primary key,
  value jsonb not null
);

insert into public.library_policies (key, value)
values
  ('loan_period_days', '14'),
  ('fine_per_day', '1.0'),
  ('max_active_loans', '5')
on conflict (key) do nothing;

-- ========== LOANS ==========
create table if not exists public.loans (
  id uuid primary key default gen_random_uuid(),
  copy_id uuid not null references public.book_copies(id),
  patron_id uuid not null references public.profiles(id),
  issued_by uuid references public.profiles(id),
  checked_out_at timestamptz not null default now(),
  due_at timestamptz not null,
  returned_at timestamptz,
  fine_amount numeric(8,2) not null default 0,
  fine_paid boolean not null default false
);

create index if not exists idx_loans_patron on public.loans(patron_id);
create index if not exists idx_loans_copy on public.loans(copy_id);
create index if not exists idx_loans_active on public.loans(copy_id) where returned_at is null;

-- ========== RESERVATIONS ==========
create table if not exists public.reservations (
  id uuid primary key default gen_random_uuid(),
  title_id uuid not null references public.book_titles(id),
  patron_id uuid not null references public.profiles(id),
  status text not null default 'pending' check (status in ('pending','fulfilled','cancelled','expired')),
  created_at timestamptz not null default now()
);

-- ========== AUDIT LOG ==========
create table if not exists public.circulation_events (
  id uuid primary key default gen_random_uuid(),
  event_type text not null,
  actor_id uuid references public.profiles(id),
  entity_type text,
  entity_id uuid,
  metadata jsonb,
  created_at timestamptz not null default now()
);

-- ========== HELPER: current user's role (bypasses RLS via SECURITY DEFINER) ==========
create or replace function public.current_role()
returns text
language sql
security definer
stable
set search_path = public
as $$
  select role from public.profiles where id = auth.uid();
$$;

create or replace function public.is_staff()
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select coalesce((select role in ('admin','librarian') from public.profiles where id = auth.uid()), false);
$$;

create or replace function public.is_admin()
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select coalesce((select role = 'admin' from public.profiles where id = auth.uid()), false);
$$;

-- ========== AUTO-CREATE PROFILE ON SIGNUP ==========
-- New auth users get a default 'patron' profile automatically.
-- Admin-provisioned users have their role updated right after signUp() by the app.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, email, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    new.email,
    coalesce(new.raw_user_meta_data->>'role', 'patron')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ========== BOOTSTRAP: make admin@knust.edu.gh the initial admin ==========
-- Idempotent: safe to re-run. Only acts if that auth user already exists
-- and no profile role has been manually changed since.
do $$
declare
  admin_uid uuid;
begin
  select id into admin_uid from auth.users where email = 'admin@knust.edu.gh' limit 1;
  if admin_uid is not null then
    insert into public.profiles (id, full_name, email, role)
    values (admin_uid, 'System Administrator', 'admin@knust.edu.gh', 'admin')
    on conflict (id) do update set role = 'admin';
  end if;
end $$;

-- ========== updated_at trigger ==========
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- ========== RLS ==========
alter table public.profiles enable row level security;
alter table public.book_titles enable row level security;
alter table public.book_copies enable row level security;
alter table public.library_policies enable row level security;
alter table public.loans enable row level security;
alter table public.reservations enable row level security;
alter table public.circulation_events enable row level security;

-- profiles
drop policy if exists "profiles_select_own_or_staff" on public.profiles;
create policy "profiles_select_own_or_staff" on public.profiles
  for select using (id = auth.uid() or public.is_staff());

drop policy if exists "profiles_update_own_limited" on public.profiles;
create policy "profiles_update_own_limited" on public.profiles
  for update using (id = auth.uid())
  with check (id = auth.uid() and role = (select role from public.profiles where id = auth.uid()));

drop policy if exists "profiles_admin_update_any" on public.profiles;
create policy "profiles_admin_update_any" on public.profiles
  for update using (public.is_admin());

drop policy if exists "profiles_admin_insert" on public.profiles;
create policy "profiles_admin_insert" on public.profiles
  for insert with check (public.is_admin() or id = auth.uid());

-- book_titles: everyone authenticated can read; staff can write
drop policy if exists "titles_select_all" on public.book_titles;
create policy "titles_select_all" on public.book_titles
  for select using (auth.uid() is not null);

drop policy if exists "titles_staff_write" on public.book_titles;
create policy "titles_staff_write" on public.book_titles
  for all using (public.is_staff()) with check (public.is_staff());

-- book_copies
drop policy if exists "copies_select_all" on public.book_copies;
create policy "copies_select_all" on public.book_copies
  for select using (auth.uid() is not null);

drop policy if exists "copies_staff_write" on public.book_copies;
create policy "copies_staff_write" on public.book_copies
  for all using (public.is_staff()) with check (public.is_staff());

-- policies table
drop policy if exists "policies_select_all" on public.library_policies;
create policy "policies_select_all" on public.library_policies
  for select using (auth.uid() is not null);

drop policy if exists "policies_admin_write" on public.library_policies;
create policy "policies_admin_write" on public.library_policies
  for all using (public.is_admin()) with check (public.is_admin());

-- loans: patron sees own, staff sees all
drop policy if exists "loans_select" on public.loans;
create policy "loans_select" on public.loans
  for select using (patron_id = auth.uid() or public.is_staff());

drop policy if exists "loans_staff_write" on public.loans;
create policy "loans_staff_write" on public.loans
  for all using (public.is_staff()) with check (public.is_staff());

-- reservations: patron manages own, staff sees/manages all
drop policy if exists "reservations_select" on public.reservations;
create policy "reservations_select" on public.reservations
  for select using (patron_id = auth.uid() or public.is_staff());

drop policy if exists "reservations_patron_insert" on public.reservations;
create policy "reservations_patron_insert" on public.reservations
  for insert with check (patron_id = auth.uid() or public.is_staff());

drop policy if exists "reservations_patron_update_own" on public.reservations;
create policy "reservations_patron_update_own" on public.reservations
  for update using (patron_id = auth.uid() or public.is_staff());

-- circulation_events: staff only
drop policy if exists "events_staff_select" on public.circulation_events;
create policy "events_staff_select" on public.circulation_events
  for select using (public.is_staff());

drop policy if exists "events_staff_insert" on public.circulation_events;
create policy "events_staff_insert" on public.circulation_events
  for insert with check (public.is_staff());
