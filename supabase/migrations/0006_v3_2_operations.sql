-- University LMS v3.2 — Circulation workflow refinements
-- Run this AFTER 0001-0005, in the same SQL Editor.
--
-- WHAT THIS ADDS
-- --------------------------------------------------------------------------
-- 1. renew_loan() restricted to staff only — this system doesn't handle
--    payments (fines are settled with the university finance department),
--    so self-service renewal by patrons is removed; a loan's lifecycle is
--    now entirely librarian-driven (approve, return). Patrons can still
--    return and re-request.
-- 2. book_copies.withdrawn_at — timestamp for the Archive page, plus
--    restore_copy() so a withdrawn copy can be brought back.
-- 3. Realtime enabled on the tables the UI now subscribes to live:
--    reservations, loans, book_copies, notifications, circulation_events.
-- --------------------------------------------------------------------------

-- ========== 1. RENEWAL: STAFF ONLY ==========
create or replace function public.renew_loan(p_loan_id uuid, p_days int default null)
returns public.loans
language plpgsql
security definer
set search_path = public
as $$
declare
  v_loan public.loans;
  v_days int;
begin
  if not public.is_staff() then
    raise exception 'Only library staff can renew a loan. Patrons should return the book and, if still needed, request it again.';
  end if;

  select * into v_loan from public.loans where id = p_loan_id for update;
  if v_loan is null then
    raise exception 'Loan not found';
  end if;
  if v_loan.returned_at is not null then
    raise exception 'This loan has already been returned';
  end if;

  select coalesce(p_days, (value #>> '{}')::int) into v_days from public.library_policies where key = 'loan_period_days';
  v_days := coalesce(v_days, 14);

  update public.loans
    set due_at = greatest(due_at, now()) + (v_days || ' days')::interval
    where id = p_loan_id
    returning * into v_loan;

  insert into public.circulation_events (event_type, actor_id, entity_type, entity_id, metadata)
  values ('renewal', auth.uid(), 'loan', v_loan.id, jsonb_build_object('new_due_at', v_loan.due_at));

  return v_loan;
end;
$$;

-- ========== 2. WITHDRAWN COPY: TIMESTAMP + RESTORE ==========
alter table public.book_copies
  add column if not exists withdrawn_at timestamptz;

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

  update public.book_copies set status = 'withdrawn', withdrawn_at = now() where id = p_copy_id returning * into v_copy;

  insert into public.circulation_events (event_type, actor_id, entity_type, entity_id, metadata)
  values ('copy_withdrawn', auth.uid(), 'book_copy', p_copy_id, jsonb_build_object('barcode', v_copy.barcode));

  return v_copy;
end;
$$;

create or replace function public.restore_copy(p_copy_id uuid)
returns public.book_copies
language plpgsql
security definer
set search_path = public
as $$
declare
  v_copy public.book_copies;
begin
  if not public.is_staff() then
    raise exception 'Only staff may restore copies';
  end if;

  select * into v_copy from public.book_copies where id = p_copy_id for update;
  if v_copy is null then
    raise exception 'Copy not found';
  end if;
  if v_copy.status <> 'withdrawn' then
    raise exception 'Copy is not withdrawn';
  end if;

  update public.book_copies set status = 'available', withdrawn_at = null where id = p_copy_id returning * into v_copy;

  insert into public.circulation_events (event_type, actor_id, entity_type, entity_id, metadata)
  values ('copy_restored', auth.uid(), 'book_copy', p_copy_id, jsonb_build_object('barcode', v_copy.barcode));

  return v_copy;
end;
$$;

-- ========== 3. REALTIME ==========
-- Supabase's `supabase_realtime` publication exists by default but starts
-- empty — a table only streams changes to subscribed clients once it's
-- added here. Wrapped so re-running this migration doesn't error if a
-- table's already been added.
do $$
begin
  begin
    alter publication supabase_realtime add table public.reservations;
  exception when duplicate_object then null;
  end;
  begin
    alter publication supabase_realtime add table public.loans;
  exception when duplicate_object then null;
  end;
  begin
    alter publication supabase_realtime add table public.book_copies;
  exception when duplicate_object then null;
  end;
  begin
    alter publication supabase_realtime add table public.notifications;
  exception when duplicate_object then null;
  end;
  begin
    alter publication supabase_realtime add table public.circulation_events;
  exception when duplicate_object then null;
  end;
end $$;
