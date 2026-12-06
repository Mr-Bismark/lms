-- University LMS — Repair orphaned "checked out" copies
--
-- WHY YOU MIGHT NEED THIS
-- --------------------------------------------------------------------------
-- An earlier version of supabase/seed_demo_books.sql marked some copies
-- 'checked_out' directly, with no matching row in `loans` — no due date, no
-- patron, and no way to return them through the app. That's now fixed in
-- the seed script itself (copies are always seeded 'available'; only
-- seed_demo_users.sql checks anything out, and it always inserts the loan
-- row in the same statement). But fixing the SCRIPT doesn't fix data you
-- already have — if you ran the old version, run this once to repair it.
--
-- WHAT IT DOES
-- Finds every copy marked 'checked_out' that has no active (unreturned)
-- loan behind it, and resets it back to 'available'. Safe to run any
-- number of times — it only ever touches copies that are already broken.
-- --------------------------------------------------------------------------

update public.book_copies bc
set status = 'available'
where bc.status = 'checked_out'
  and not exists (
    select 1 from public.loans l
    where l.copy_id = bc.id and l.returned_at is null
  );

-- Sanity check: should return 0 rows after running the update above.
select bc.id, bc.barcode, bt.title
from public.book_copies bc
join public.book_titles bt on bt.id = bc.title_id
where bc.status = 'checked_out'
  and not exists (
    select 1 from public.loans l
    where l.copy_id = bc.id and l.returned_at is null
  );
