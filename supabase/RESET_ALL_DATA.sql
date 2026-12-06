-- University LMS — FULL DATA RESET
--
-- WHAT THIS DOES
-- --------------------------------------------------------------------------
-- Wipes every row from every application table (loans, reservations,
-- notifications, circulation_events, book_copies, book_titles,
-- library_policies) AND deletes every auth user except the ones you list
-- in `keep_admin_emails` below — so you get a completely clean database
-- with the UPDATED columns from migration 0005 in place, ready for fresh
-- seed data.
--
-- THIS CANNOT BE RUN AUTOMATICALLY FROM HERE
-- --------------------------------------------------------------------------
-- Claude/this tool has no network access to your Supabase project and no
-- credentials for it — there is no way to execute this for you. Run it
-- yourself:
--   Supabase Dashboard → your project → SQL Editor → New query → paste
--   everything below → Run.
--
-- ORDER OF OPERATIONS
-- --------------------------------------------------------------------------
--   1. Run migrations 0001 → 0005 first (if you haven't already), so the
--      updated columns/tables/functions exist.
--   2. Run this script.
--   3. Re-run supabase/seed_demo_books.sql and supabase/seed_demo_users.sql
--      if you want fresh demo data, OR provision real users via the admin
--      Provisioning Center.
--
-- THIS IS IRREVERSIBLE. There is no undo. Take a Supabase backup first if
-- this project has any data you might still need.
-- --------------------------------------------------------------------------

-- Edit this list before running: any auth user with one of these emails is
-- KEPT (so you always have at least one working admin login afterwards).
-- Leave it empty ( '{}' ) to wipe every single user with no exceptions.
do $$
declare
  keep_admin_emails text[] := array['admin@knust.edu.gh'];
begin
  -- ---------- 1. Clear all application tables (order matters: children first) ----------
  delete from public.notifications;
  delete from public.circulation_events;
  delete from public.loans;
  delete from public.reservations;
  delete from public.book_copies;
  delete from public.book_titles;

  -- Reset policies back to defaults rather than deleting the rows (the app
  -- expects these keys to always exist).
  update public.library_policies set value = '14'  where key = 'loan_period_days';
  update public.library_policies set value = '1.0' where key = 'fine_per_day';
  update public.library_policies set value = '5'   where key = 'max_active_loans';
  update public.library_policies set value = '1'   where key = 'max_copies_per_title';

  -- ---------- 2. Delete every profile / auth user except the keep-list ----------
  -- Deleting from auth.users cascades to public.profiles automatically
  -- (profiles.id references auth.users(id) on delete cascade).
  delete from auth.users where email <> all(keep_admin_emails);
end $$;

-- ---------- 3. Sanity check: row counts after reset ----------
select 'profiles' as table_name, count(*) from public.profiles
union all select 'book_titles', count(*) from public.book_titles
union all select 'book_copies', count(*) from public.book_copies
union all select 'loans', count(*) from public.loans
union all select 'reservations', count(*) from public.reservations
union all select 'notifications', count(*) from public.notifications
union all select 'circulation_events', count(*) from public.circulation_events
union all select 'library_policies', count(*) from public.library_policies;
