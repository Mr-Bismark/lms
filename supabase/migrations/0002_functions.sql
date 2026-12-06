-- University LMS v3 — Transactional business logic
-- Run this AFTER 0001_core_schema.sql, in the same SQL Editor.

-- ========== CHECKOUT ==========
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
begin
  if not public.is_staff() then
    raise exception 'Only staff may check out books';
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

-- ========== RETURN ==========
create or replace function public.return_book(p_barcode text)
returns public.loans
language plpgsql
security definer
set search_path = public
as $$
declare
  v_copy public.book_copies;
  v_loan public.loans;
  v_fine_per_day numeric;
  v_overdue_days int;
begin
  if not public.is_staff() then
    raise exception 'Only staff may process returns';
  end if;

  select * into v_copy from public.book_copies where barcode = p_barcode for update;
  if v_copy is null then
    raise exception 'No copy found with barcode %', p_barcode;
  end if;

  select * into v_loan from public.loans
    where copy_id = v_copy.id and returned_at is null
    order by checked_out_at desc limit 1
    for update;

  if v_loan is null then
    raise exception 'No active loan found for copy %', p_barcode;
  end if;

  v_overdue_days := greatest(0, extract(day from (now() - v_loan.due_at))::int);
  select (value #>> '{}')::numeric into v_fine_per_day from public.library_policies where key = 'fine_per_day';
  v_fine_per_day := coalesce(v_fine_per_day, 1.0);

  update public.loans
    set returned_at = now(),
        fine_amount = v_overdue_days * v_fine_per_day
    where id = v_loan.id
    returning * into v_loan;

  update public.book_copies set status = 'available' where id = v_copy.id;

  insert into public.circulation_events (event_type, actor_id, entity_type, entity_id, metadata)
  values ('return', auth.uid(), 'loan', v_loan.id, jsonb_build_object('barcode', p_barcode, 'overdue_days', v_overdue_days, 'fine', v_loan.fine_amount));

  return v_loan;
end;
$$;

-- ========== ROLE ASSIGNMENT (admin only, used right after admin provisions a new user) ==========
create or replace function public.assign_role(p_user_id uuid, p_role text, p_full_name text, p_index_number text)
returns public.profiles
language plpgsql
security definer
set search_path = public
as $$
declare
  v_profile public.profiles;
begin
  if not public.is_admin() then
    raise exception 'Only admins may assign roles';
  end if;
  if p_role not in ('admin','librarian','patron') then
    raise exception 'Invalid role %', p_role;
  end if;

  update public.profiles
    set role = p_role,
        full_name = coalesce(p_full_name, full_name),
        index_number = coalesce(p_index_number, index_number)
    where id = p_user_id
    returning * into v_profile;

  insert into public.circulation_events (event_type, actor_id, entity_type, entity_id, metadata)
  values ('role_assigned', auth.uid(), 'profile', p_user_id, jsonb_build_object('role', p_role));

  return v_profile;
end;
$$;
