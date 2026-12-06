-- University LMS v3 — Renewals, reservation fulfillment, policy management
-- Run this AFTER 0001 and 0002, in the same SQL Editor.

-- ========== RENEW LOAN ==========
create or replace function public.renew_loan(p_loan_id uuid, p_days int default null)
returns public.loans
language plpgsql
security definer
set search_path = public
as $$
declare
  v_loan public.loans;
  v_days int;
  v_caller_role text;
begin
  select role into v_caller_role from public.profiles where id = auth.uid();

  select * into v_loan from public.loans where id = p_loan_id for update;
  if v_loan is null then
    raise exception 'Loan not found';
  end if;
  if v_loan.returned_at is not null then
    raise exception 'This loan has already been returned';
  end if;
  if v_caller_role = 'patron' and v_loan.patron_id <> auth.uid() then
    raise exception 'You may only renew your own loans';
  end if;
  if v_caller_role not in ('patron','librarian','admin') then
    raise exception 'Not authorized';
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

-- ========== FULFILL RESERVATION (staff issues the held copy to the reserving patron) ==========
create or replace function public.fulfill_reservation(p_reservation_id uuid, p_barcode text)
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
    raise exception 'Only staff may fulfill reservations';
  end if;

  select * into v_reservation from public.reservations where id = p_reservation_id for update;
  if v_reservation is null or v_reservation.status <> 'pending' then
    raise exception 'Reservation is not pending';
  end if;

  v_loan := public.checkout_book(p_barcode, v_reservation.patron_id, null);

  update public.reservations set status = 'fulfilled' where id = p_reservation_id;

  insert into public.circulation_events (event_type, actor_id, entity_type, entity_id, metadata)
  values ('reservation_fulfilled', auth.uid(), 'reservation', p_reservation_id, jsonb_build_object('barcode', p_barcode));

  return v_loan;
end;
$$;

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
    raise exception 'Reservation not found';
  end if;
  if not public.is_staff() and v_reservation.patron_id <> auth.uid() then
    raise exception 'Not authorized';
  end if;

  update public.reservations set status = 'cancelled' where id = p_reservation_id returning * into v_reservation;
  return v_reservation;
end;
$$;

-- ========== UPDATE LIBRARY POLICY (admin only) ==========
create or replace function public.update_policy(p_key text, p_value jsonb)
returns public.library_policies
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.library_policies;
begin
  if not public.is_admin() then
    raise exception 'Only admins may update library policies';
  end if;

  insert into public.library_policies (key, value) values (p_key, p_value)
  on conflict (key) do update set value = p_value
  returning * into v_row;

  insert into public.circulation_events (event_type, actor_id, entity_type, entity_id, metadata)
  values ('policy_updated', auth.uid(), 'policy', null, jsonb_build_object('key', p_key, 'value', p_value));

  return v_row;
end;
$$;
