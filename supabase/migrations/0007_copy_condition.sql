-- University LMS v3.3 — Copy condition updates
-- Run this AFTER 0001-0006, in the same SQL Editor.

create or replace function public.update_copy_condition(p_copy_id uuid, p_condition text)
returns public.book_copies
language plpgsql
security definer
set search_path = public
as $$
declare
  v_copy public.book_copies;
  v_old text;
begin
  if not public.is_staff() then
    raise exception 'Only staff may update a copy''s condition';
  end if;
  if p_condition not in ('new','good','worn','damaged') then
    raise exception 'Invalid condition: %', p_condition;
  end if;

  select condition into v_old from public.book_copies where id = p_copy_id;
  if v_old is null then
    raise exception 'Copy not found';
  end if;

  update public.book_copies set condition = p_condition where id = p_copy_id returning * into v_copy;

  if v_old <> p_condition then
    insert into public.circulation_events (event_type, actor_id, entity_type, entity_id, metadata)
    values ('copy_condition_updated', auth.uid(), 'book_copy', p_copy_id,
      jsonb_build_object('barcode', v_copy.barcode, 'from', v_old, 'to', p_condition));
  end if;

  return v_copy;
end;
$$;

-- Extend the librarian activity allow-list (from 0005) to include condition
-- updates — same function, just redefined with the fuller list.
create or replace function public.librarian_visible_event_types()
returns text[]
language sql
immutable
as $$
  select array[
    'checkout','return',
    'loan_requested','loan_request_cancelled','loan_request_approved','loan_request_rejected',
    'copy_withdrawn','copy_restored','copy_condition_updated','title_deleted','title_discontinued',
    'return_reminder_sent'
  ];
$$;
