-- University LMS — Clean Catalog State
--
-- WHAT THIS DOES
-- --------------------------------------------------------------------------
-- Resets every physical copy back to a fresh, available, undamaged state,
-- and clears the circulation records that would otherwise contradict that
-- (an "available" copy that still has an open loan pointing at it, or a
-- fulfilled/pending reservation with nothing real behind it anymore).
--
-- Unlike RESET_ALL_DATA.sql, this does NOT touch:
--   - book_titles (your catalog of titles stays exactly as-is)
--   - profiles / auth.users (nobody's account is affected)
--   - library_policies (your settings stay as-is)
--
-- It DOES clear:
--   - every loan (so nothing points at a copy this script is about to mark
--     available again)
--   - every reservation (pending/fulfilled/rejected ones would otherwise
--     reference loans that no longer exist)
--   - every notification (return reminders tied to loans that no longer exist)
--   - every book_copies row: status -> 'available', condition -> 'good'
--
-- circulation_events (the Activity log) is left alone by default — it's a
-- historical record, not "state," so old entries don't contradict anything.
-- If you want that cleared too for a fully blank demo, uncomment the DELETE
-- for it near the bottom.
--
-- THIS CANNOT BE RUN AUTOMATICALLY FROM HERE — run it yourself in the
-- Supabase SQL Editor. It's irreversible for the rows it touches.
-- --------------------------------------------------------------------------

delete from public.notifications;
delete from public.reservations;
delete from public.loans;

update public.book_copies
set status = 'available',
    condition = 'good';

-- Uncomment to also wipe the Activity/History log:
-- delete from public.circulation_events;

-- ---------- Sanity check: should show 0 checked_out/withdrawn/damaged, 0 loans/reservations ----------
select
  (select count(*) from public.book_copies where status <> 'available') as copies_not_available,
  (select count(*) from public.book_copies where condition not in ('new','good')) as copies_not_clean_condition,
  (select count(*) from public.loans) as loan_rows,
  (select count(*) from public.reservations) as reservation_rows,
  (select count(*) from public.notifications) as notification_rows;
