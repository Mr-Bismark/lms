-- University LMS v3.1 — Feature update migration
-- Run this AFTER 0001, 0002, 0003, 0004, in the same SQL Editor.
--
-- WHAT THIS ADDS
-- --------------------------------------------------------------------------
-- 1. profiles.avatar_url            — self-service profile picture
-- 2. book_titles.discontinued       — soft-delete flag for "delete a book"
-- 3. library_policies.max_copies_per_title — per-title borrow cap
-- 4. notifications table            — in-app return reminders
-- 5. reservations.status 'rejected' — distinct from patron-initiated 'cancelled'
-- 6. request_loan()                 — patron-side "Request Loan" (replaces
--                                      the client inserting into reservations
--                                      directly), enforces availability +
--                                      per-title cap server-side
-- 7. approve_reservation() / reject_reservation() — librarian verbs
--    (cancel_reservation() is now patron-only and pending-only)
-- 8. checkout_book() updated to also enforce the per-title cap when a
--    librarian issues a book directly at the circulation desk
-- 9. suspend_user(), withdraw_copy(), delete_or_discontinue_title(),
--    restore_title(), send_return_reminder(), mark_notification_read()
-- --------------------------------------------------------------------------

-- ========== 1. PROFILES: avatar ==========
alter table public.profiles
  add column if not exists avatar_url text;

-- ========== 2. BOOK TITLES: soft delete ==========
alter table public.book_titles
  add column if not exists discontinued boolean not null default false;

-- ========== 3. NEW POLICY: per-title borrow cap ==========
insert into public.library_policies (key, value)
values ('max_copies_per_title', '1')
on conflict (key) do nothing;

-- ========== 4. NOTIFICATIONS ==========
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  sender_id uuid references public.profiles(id),
  type text not null default 'return_reminder' check (type in ('return_reminder','general')),
  title text not null,
  body text not null,
  loan_id uuid references public.loans(id) on delete set null,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_notifications_recipient on public.notifications(recipient_id, read_at);

alter table public.notifications enable row level security;

drop policy if exists "notifications_select_own" on public.notifications;
create policy "notifications_select_own" on public.notifications
  for select using (recipient_id = auth.uid() or public.is_staff());

drop policy if exists "notifications_staff_insert" on public.notifications;
create policy "notifications_staff_insert" on public.notifications
  for insert with check (public.is_staff());

drop policy if exists "notifications_recipient_update" on public.notifications;
create policy "notifications_recipient_update" on public.notifications
  for update using (recipient_id = auth.uid())
  with check (recipient_id = auth.uid());

-- ========== 5. RESERVATIONS: add 'rejected' status ==========
alter table public.reservations drop constraint if exists reservations_status_check;
alter table public.reservations
  add constraint reservations_status_check
  check (status in ('pending','fulfilled','cancelled','rejected','expired'));

-- ========== 6. REQUEST LOAN (patron "Request Loan" button) ==========
-- Replaces the client inserting into `reservations` directly so the
-- per-title cap and availability are enforced server-side, not just by
-- disabling a button in the UI.
create or replace function public.request_loan(p_title_id uuid)
returns public.reservations
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text;
  v_status text;
  v_available int;
  v_max_per_title int;
  v_held int;
  v_reservation public.reservations;
begin
  select role, status into v_role, v_status from public.profiles where id = auth.uid();
  if v_role <> 'patron' then
    raise exception 'Only patrons may request loans';
  end if;
  if v_status = 'suspended' then
    raise exception 'Your account is suspended. Contact the library for help.';
  end if;

  select count(*) into v_available
    from public.book_copies
    where title_id = p_title_id and status = 'available';
  if v_available < 1 then
    raise exception 'No copies of this title are currently available';
  end if;

  select (value #>> '{}')::int into v_max_per_title
    from public.library_policies where key = 'max_copies_per_title';
  v_max_per_title := coalesce(v_max_per_title, 1);

  select
    (select count(*) from public.loans l
       join public.book_copies bc on bc.id = l.copy_id
       where bc.title_id = p_title_id and l.patron_id = auth.uid() and l.returned_at is null)
    +
    (select count(*) from public.reservations r
       where r.title_id = p_title_id and r.patron_id = auth.uid() and r.status = 'pending')
  into v_held;

  if v_held >= v_max_per_title then
    raise exception 'You already have the maximum number of copies of this title (%) on loan or requested', v_max_per_title;
  end if;

  insert into public.reservations (title_id, patron_id, status)
  values (p_title_id, auth.uid(), 'pending')
  returning * into v_reservation;

  insert into public.circulation_events (event_type, actor_id, entity_type, entity_id, metadata)
  values ('loan_requested', auth.uid(), 'reservation', v_reservation.id, jsonb_build_object('title_id', p_title_id));

  return v_reservation;
end;
$$;

-- ========== 7a. CANCEL (patron, own, pending only) ==========
create or replace function public.cancel_reservation(p_reservation_id uuid)
returns public.reservations
language plpgsql
security definer
set search_path = public
as $$
declare
  v_reservation public.reservations;
begin
  select * into v_reservation from public.reservations where id = p_reservation_id for update;
  if v_reservation is null then
    raise exception 'Request not found';
  end if;
  if v_reservation.patron_id <> auth.uid() and not public.is_admin() then
    raise exception 'You may only cancel your own requests';
  end if;
  if v_reservation.status <> 'pending' then
    raise exception 'Only pending requests can be cancelled';
  end if;

  update public.reservations set status = 'cancelled' where id = p_reservation_id returning * into v_reservation;

  insert into public.circulation_events (event_type, actor_id, entity_type, entity_id, metadata)
  values ('loan_request_cancelled', auth.uid(), 'reservation', p_reservation_id, '{}'::jsonb);

  return v_reservation;
end;
$$;

-- ========== 7b. APPROVE (librarian/admin, issues the copy) ==========
create or replace function public.approve_reservation(p_reservation_id uuid, p_barcode text)
returns public.loans
language plpgsql
security definer
set search_path = public
as $$
declare
  v_reservation public.reservations;
  v_loan public.loans;
begin
  if not public.is_staff() then
    raise exception 'Only staff may approve loan requests';
  end if;

  select * into v_reservation from public.reservations where id = p_reservation_id for update;
  if v_reservation is null or v_reservation.status <> 'pending' then
    raise exception 'Request is not pending';
  end if;

  v_loan := public.checkout_book(p_barcode, v_reservation.patron_id, null);

  update public.reservations set status = 'fulfilled' where id = p_reservation_id;

  insert into public.circulation_events (event_type, actor_id, entity_type, entity_id, metadata)
  values ('loan_request_approved', auth.uid(), 'reservation', p_reservation_id, jsonb_build_object('barcode', p_barcode));

  return v_loan;
end;
$$;

-- ========== 7c. REJECT (librarian/admin, no copy issued) ==========
create or replace function public.reject_reservation(p_reservation_id uuid, p_reason text default null)
returns public.reservations
language plpgsql
security definer
set search_path = public
as $$
declare
  v_reservation public.reservations;
begin
  if not public.is_staff() then
    raise exception 'Only staff may reject loan requests';
  end if;

  select * into v_reservation from public.reservations where id = p_reservation_id for update;
  if v_reservation is null or v_reservation.status <> 'pending' then
    raise exception 'Request is not pending';
  end if;

  update public.reservations set status = 'rejected' where id = p_reservation_id returning * into v_reservation;

  insert into public.circulation_events (event_type, actor_id, entity_type, entity_id, metadata)
  values ('loan_request_rejected', auth.uid(), 'reservation', p_reservation_id, jsonb_build_object('reason', p_reason));

  return v_reservation;
end;
$$;

-- Old name kept as a thin wrapper so nothing that still references it breaks.
create or replace function public.fulfill_reservation(p_reservation_id uuid, p_barcode text)
returns public.loans
language sql
security definer
set search_path = public
as $$
  select public.approve_reservation(p_reservation_id, p_barcode);
$$;

-- ========== 8. CHECKOUT: enforce per-title cap on direct desk checkout too ==========
create or replace function public.checkout_book(p_barcode text, p_patron_id uuid, p_days int default null)
returns public.loans
language plpgsql
security definer
set search_path = public
as $$
declare
  v_copy public.book_copies;
  v_loan public.loans;
  v_days int;
  v_max_loans int;
  v_active_count int;
  v_max_per_title int;
  v_held_for_title int;
  v_patron_status text;
begin
  if not public.is_staff() then
    raise exception 'Only staff may check out books';
  end if;

  select status into v_patron_status from public.profiles where id = p_patron_id;
  if v_patron_status = 'suspended' then
    raise exception 'This patron''s account is suspended';
  end if;

  select * into v_copy from public.book_copies where barcode = p_barcode for update;
  if v_copy is null then
    raise exception 'No copy found with barcode %', p_barcode;
  end if;
  if v_copy.status <> 'available' then
    raise exception 'Copy % is not available (status: %)', p_barcode, v_copy.status;
  end if;

  select (value #>> '{}')::int into v_max_loans from public.library_policies where key = 'max_active_loans';
  select count(*) into v_active_count from public.loans where patron_id = p_patron_id and returned_at is null;
  if v_active_count >= coalesce(v_max_loans, 5) then
    raise exception 'Patron has reached the maximum number of active loans (%)', v_max_loans;
  end if;

  select (value #>> '{}')::int into v_max_per_title from public.library_policies where key = 'max_copies_per_title';
  v_max_per_title := coalesce(v_max_per_title, 1);
  select count(*) into v_held_for_title
    from public.loans l
    where l.copy_id in (select id from public.book_copies where title_id = v_copy.title_id)
      and l.patron_id = p_patron_id and l.returned_at is null;
  if v_held_for_title >= v_max_per_title then
    raise exception 'Patron already has the maximum number of copies of this title (%) on loan', v_max_per_title;
  end if;

  select coalesce(p_days, (value #>> '{}')::int) into v_days from public.library_policies where key = 'loan_period_days';
  v_days := coalesce(v_days, 14);

  insert into public.loans (copy_id, patron_id, issued_by, due_at)
  values (v_copy.id, p_patron_id, auth.uid(), now() + (v_days || ' days')::interval)
  returning * into v_loan;

  update public.book_copies set status = 'checked_out' where id = v_copy.id;

  insert into public.circulation_events (event_type, actor_id, entity_type, entity_id, metadata)
  values ('checkout', auth.uid(), 'loan', v_loan.id, jsonb_build_object('barcode', p_barcode, 'patron_id', p_patron_id));

  return v_loan;
end;
$$;

-- ========== 9a. SUSPEND / REACTIVATE USER (admin only) ==========
create or replace function public.suspend_user(p_user_id uuid, p_suspend boolean)
returns public.profiles
language plpgsql
security definer
set search_path = public
as $$
declare
  v_profile public.profiles;
begin
  if not public.is_admin() then
    raise exception 'Only admins may suspend or reactivate users';
  end if;
  if p_user_id = auth.uid() then
    raise exception 'You cannot suspend your own account';
  end if;

  update public.profiles
    set status = case when p_suspend then 'suspended' else 'active' end
    where id = p_user_id
    returning * into v_profile;

  if v_profile is null then
    raise exception 'User not found';
  end if;

  insert into public.circulation_events (event_type, actor_id, entity_type, entity_id, metadata)
  values (case when p_suspend then 'user_suspended' else 'user_reactivated' end, auth.uid(), 'profile', p_user_id, '{}'::jsonb);

  return v_profile;
end;
$$;

-- ========== 9b. WITHDRAW A SINGLE COPY (damage / discontinuation) ==========
create or replace function public.withdraw_copy(p_copy_id uuid)
returns public.book_copies
language plpgsql
security definer
set search_path = public
as $$
declare
  v_copy public.book_copies;
begin
  if not public.is_staff() then
    raise exception 'Only staff may withdraw copies';
  end if;

  select * into v_copy from public.book_copies where id = p_copy_id for update;
  if v_copy is null then
    raise exception 'Copy not found';
  end if;
  if v_copy.status in ('checked_out','reserved') then
    raise exception 'Copy is currently % — it must be returned before it can be withdrawn', v_copy.status;
  end if;
  if v_copy.status = 'withdrawn' then
    raise exception 'Copy is already withdrawn';
  end if;

  update public.book_copies set status = 'withdrawn' where id = p_copy_id returning * into v_copy;

  insert into public.circulation_events (event_type, actor_id, entity_type, entity_id, metadata)
  values ('copy_withdrawn', auth.uid(), 'book_copy', p_copy_id, jsonb_build_object('barcode', v_copy.barcode));

  return v_copy;
end;
$$;

-- ========== 9c. DELETE OR DISCONTINUE A TITLE ==========
-- Hard-deletes the title (and its copies) only if none of its copies has
-- ever appeared in a loan — that preserves historical loan/fine records.
-- Otherwise it's "discontinued": hidden from the patron catalog and all
-- remaining available copies are withdrawn, but history stays intact.
create or replace function public.delete_or_discontinue_title(p_title_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_has_history boolean;
  v_active_loans int;
begin
  if not public.is_staff() then
    raise exception 'Only staff may remove books';
  end if;

  select count(*) into v_active_loans
    from public.loans l
    join public.book_copies bc on bc.id = l.copy_id
    where bc.title_id = p_title_id and l.returned_at is null;
  if v_active_loans > 0 then
    raise exception 'This title has % active loan(s) — they must be returned first', v_active_loans;
  end if;

  select exists(
    select 1 from public.loans l
    join public.book_copies bc on bc.id = l.copy_id
    where bc.title_id = p_title_id
  ) into v_has_history;

  if v_has_history then
    update public.book_copies set status = 'withdrawn'
      where title_id = p_title_id and status = 'available';
    update public.reservations set status = 'rejected'
      where title_id = p_title_id and status = 'pending';
    update public.book_titles set discontinued = true where id = p_title_id;

    insert into public.circulation_events (event_type, actor_id, entity_type, entity_id, metadata)
    values ('title_discontinued', auth.uid(), 'book_title', p_title_id, '{}'::jsonb);

    return jsonb_build_object('mode', 'discontinued');
  else
    delete from public.reservations where title_id = p_title_id;
    delete from public.book_copies where title_id = p_title_id;
    delete from public.book_titles where id = p_title_id;

    insert into public.circulation_events (event_type, actor_id, entity_type, entity_id, metadata)
    values ('title_deleted', auth.uid(), 'book_title', p_title_id, '{}'::jsonb);

    return jsonb_build_object('mode', 'deleted');
  end if;
end;
$$;

create or replace function public.restore_title(p_title_id uuid)
returns public.book_titles
language plpgsql
security definer
set search_path = public
as $$
declare
  v_title public.book_titles;
begin
  if not public.is_staff() then
    raise exception 'Only staff may restore books';
  end if;
  update public.book_titles set discontinued = false where id = p_title_id returning * into v_title;
  if v_title is null then
    raise exception 'Title not found';
  end if;
  return v_title;
end;
$$;

-- ========== 9d. RETURN REMINDER NOTIFICATION ==========
create or replace function public.send_return_reminder(p_loan_id uuid)
returns public.notifications
language plpgsql
security definer
set search_path = public
as $$
declare
  v_loan public.loans;
  v_title text;
  v_notification public.notifications;
begin
  if not public.is_staff() then
    raise exception 'Only staff may send return reminders';
  end if;

  select * into v_loan from public.loans where id = p_loan_id;
  if v_loan is null then
    raise exception 'Loan not found';
  end if;
  if v_loan.returned_at is not null then
    raise exception 'This book has already been returned';
  end if;

  select bt.title into v_title
    from public.book_copies bc join public.book_titles bt on bt.id = bc.title_id
    where bc.id = v_loan.copy_id;

  insert into public.notifications (recipient_id, sender_id, type, title, body, loan_id)
  values (
    v_loan.patron_id,
    auth.uid(),
    'return_reminder',
    'Return reminder',
    format('"%s" is due back %s. Please return or renew it soon.', coalesce(v_title, 'your borrowed book'),
      to_char(v_loan.due_at, 'FMDD Mon YYYY')),
    p_loan_id
  )
  returning * into v_notification;

  insert into public.circulation_events (event_type, actor_id, entity_type, entity_id, metadata)
  values ('return_reminder_sent', auth.uid(), 'loan', p_loan_id, '{}'::jsonb);

  return v_notification;
end;
$$;

create or replace function public.mark_notification_read(p_notification_id uuid)
returns public.notifications
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.notifications;
begin
  update public.notifications set read_at = now()
    where id = p_notification_id and recipient_id = auth.uid()
    returning * into v_row;
  return v_row;
end;
$$;

-- ========== 11. LOAN LINKAGE ON RESERVATIONS (for the librarian's loan-
-- request detail modal to show the issued copy's barcode directly) ==========
alter table public.reservations
  add column if not exists loan_id uuid references public.loans(id) on delete set null;

create or replace function public.approve_reservation(p_reservation_id uuid, p_barcode text)
returns public.loans
language plpgsql
security definer
set search_path = public
as $$
declare
  v_reservation public.reservations;
  v_loan public.loans;
begin
  if not public.is_staff() then
    raise exception 'Only staff may approve loan requests';
  end if;

  select * into v_reservation from public.reservations where id = p_reservation_id for update;
  if v_reservation is null or v_reservation.status <> 'pending' then
    raise exception 'Request is not pending';
  end if;

  v_loan := public.checkout_book(p_barcode, v_reservation.patron_id, null);

  update public.reservations set status = 'fulfilled', loan_id = v_loan.id where id = p_reservation_id;

  insert into public.circulation_events (event_type, actor_id, entity_type, entity_id, metadata)
  values ('loan_request_approved', auth.uid(), 'reservation', p_reservation_id, jsonb_build_object('barcode', p_barcode));

  return v_loan;
end;
$$;

-- ========== 12. ROLE-SCOPED ACTIVITY VISIBILITY ==========
-- Admins see every circulation_events row (system-wide). Librarians should
-- NOT see user-management events (invites, role changes, suspend/reactivate,
-- account deletion) — only day-to-day library operations. This allow-list
-- is enforced in the RLS policy itself (not just hidden in the UI), because
-- "librarians shouldn't be able to see X" is a security requirement, not a
-- cosmetic one.
create or replace function public.librarian_visible_event_types()
returns text[]
language sql
immutable
as $$
  select array[
    'checkout','return',
    'loan_requested','loan_request_cancelled','loan_request_approved','loan_request_rejected',
    'copy_withdrawn','title_deleted','title_discontinued',
    'return_reminder_sent'
  ];
$$;

drop policy if exists "events_staff_select" on public.circulation_events;
drop policy if exists "events_select" on public.circulation_events;
create policy "events_select_scoped" on public.circulation_events
  for select using (
    public.is_admin()
    or (public.is_staff() and event_type = any(public.librarian_visible_event_types()))
  );

insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true)
on conflict (id) do nothing;

drop policy if exists "avatar_public_read" on storage.objects;
create policy "avatar_public_read" on storage.objects
  for select using (bucket_id = 'avatars');

drop policy if exists "avatar_owner_write" on storage.objects;
create policy "avatar_owner_write" on storage.objects
  for insert with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "avatar_owner_update" on storage.objects;
create policy "avatar_owner_update" on storage.objects
  for update using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "avatar_owner_delete" on storage.objects;
create policy "avatar_owner_delete" on storage.objects
  for delete using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

-- ========== 13. MAINTENANCE MODE ==========
insert into public.library_policies (key, value)
values ('maintenance_mode', '0')
on conflict (key) do nothing;

-- Readable by anyone signed in (patrons/librarians need to know to show the
-- gate) — library_policies is already selectable by any authenticated user
-- from migration 0001, and already admin-only to write from migration 0003.
-- `maintenance_mode` just rides on that existing table/policy pair, no new
-- policy needed.
