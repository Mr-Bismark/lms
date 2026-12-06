-- University LMS v3 — Demo user accounts
-- Run AFTER migrations 0001–0004 AND seed_demo_books.sql.
--
-- WHY THIS FILE EXISTS
-- --------------------------------------------------------------------------
-- Supabase's built-in auth email sender (no custom SMTP configured) is
-- rate-limited to a small handful of emails per hour on every plan —
-- typically around 2–4/hour. That's fine for one real admin invite here
-- and there, but it makes it impossible to provision 10 demo accounts back
-- to back for a presentation.
--
-- This script bypasses email delivery completely by inserting directly
-- into auth.users with the password already hashed and the email already
-- marked confirmed — the accounts are immediately usable, no invite/
-- confirmation link required. This is a standard, well-known Supabase
-- seeding technique for local/demo environments; it is NOT something you
-- would do for real user accounts in production (real users should always
-- go through the admin-invite flow so only they ever know their password).
--
-- Every demo account below shares the password:  Demo@12345
-- --------------------------------------------------------------------------

do $$
declare
  demo_users jsonb := '[
    {"email": "admin.demo@knust.edu.gh",      "full_name": "Ama Boateng",       "role": "admin",     "index_number": "STF0001"},
    {"email": "librarian1.demo@knust.edu.gh", "full_name": "Kwesi Owusu",       "role": "librarian", "index_number": "STF0042"},
    {"email": "librarian2.demo@knust.edu.gh", "full_name": "Efua Mensah",       "role": "librarian", "index_number": "STF0043"},
    {"email": "patron1.demo@knust.edu.gh",    "full_name": "Kojo Asante",       "role": "patron",    "index_number": "20451201"},
    {"email": "patron2.demo@knust.edu.gh",    "full_name": "Abena Yeboah",      "role": "patron",    "index_number": "20451202"},
    {"email": "patron3.demo@knust.edu.gh",    "full_name": "Yaw Darko",         "role": "patron",    "index_number": "20451203"},
    {"email": "patron4.demo@knust.edu.gh",    "full_name": "Akosua Frimpong",   "role": "patron",    "index_number": "20451204"}
  ]'::jsonb;
  u jsonb;
  new_id uuid;
  demo_password text := 'Demo@12345';
begin
  for u in select * from jsonb_array_elements(demo_users) loop
    -- Skip if this demo account already exists (idempotent re-runs).
    if exists (select 1 from auth.users where email = u->>'email') then
      continue;
    end if;

    new_id := gen_random_uuid();

    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password,
      email_confirmed_at, last_sign_in_at,
      raw_app_meta_data, raw_user_meta_data,
      created_at, updated_at,
      confirmation_token, recovery_token, email_change, email_change_token_new
    ) values (
      '00000000-0000-0000-0000-000000000000',
      new_id,
      'authenticated',
      'authenticated',
      u->>'email',
      crypt(demo_password, gen_salt('bf')),
      now(), now(),
      '{"provider":"email","providers":["email"]}',
      jsonb_build_object('full_name', u->>'full_name'),
      now(), now(),
      '', '', '', ''
    );

    insert into auth.identities (
      id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at
    ) values (
      gen_random_uuid(), new_id, new_id::text,
      jsonb_build_object('sub', new_id::text, 'email', u->>'email'),
      'email', now(), now(), now()
    );

    -- The on_auth_user_created trigger just inserted a 'patron' profile row
    -- (by design — see migration 0004). Set the real role/name/index here,
    -- exactly like the admin-invite edge function would for a real invite.
    update public.profiles
      set role = u->>'role',
          full_name = u->>'full_name',
          index_number = u->>'index_number'
      where id = new_id;
  end loop;
end $$;

-- ========== A few realistic active loans, so the dashboards aren't empty ==========
-- Picks copies that are currently 'available' and checks them out to demo
-- patrons — updating book_copies.status and inserting the matching `loans`
-- row together, in the same block, so the two can never disagree. (An
-- earlier version of this script instead went looking for copies that
-- seed_demo_books.sql had already marked 'checked_out' — but that seed no
-- longer marks any copy checked_out on its own, on purpose: this is now
-- the only place that happens, which is what keeps it consistent.)
do $$
declare
  librarian_id uuid;
  patron_ids uuid[];
  copy_row record;
  i int := 1;
begin
  select id into librarian_id from public.profiles where email = 'librarian1.demo@knust.edu.gh';
  select array_agg(id) into patron_ids from public.profiles where email like 'patron%.demo@knust.edu.gh';

  if librarian_id is null or patron_ids is null then
    return; -- demo users weren't created (already existed) — skip silently
  end if;

  for copy_row in
    select id from public.book_copies where status = 'available' order by barcode limit 8
  loop
    update public.book_copies set status = 'checked_out' where id = copy_row.id;
    insert into public.loans (copy_id, patron_id, issued_by, checked_out_at, due_at)
    values (
      copy_row.id,
      patron_ids[1 + (i % array_length(patron_ids,1))],
      librarian_id,
      now() - ((3 + i) || ' days')::interval,
      now() - ((3 + i) || ' days')::interval + interval '14 days'
    );
    i := i + 1;
  end loop;
end $$;

-- One overdue loan and one pending reservation, so fine/reservation states
-- are visible in the demo too.
do $$
declare
  librarian_id uuid;
  patron_id uuid;
  copy_row record;
  title_row record;
begin
  select id into librarian_id from public.profiles where email = 'librarian1.demo@knust.edu.gh';
  select id into patron_id from public.profiles where email = 'patron1.demo@knust.edu.gh';
  if librarian_id is null or patron_id is null then return; end if;

  select id, title_id into copy_row from public.book_copies where status = 'available' limit 1;
  if copy_row.id is not null then
    update public.book_copies set status = 'checked_out' where id = copy_row.id;
    insert into public.loans (copy_id, patron_id, issued_by, checked_out_at, due_at)
    values (copy_row.id, patron_id, librarian_id, now() - interval '20 days', now() - interval '6 days');
  end if;

  select id into title_row from public.book_titles order by title limit 1 offset 5;
  if title_row.id is not null then
    insert into public.reservations (title_id, patron_id, status)
    values (title_row.id, patron_id, 'pending');
  end if;
end $$;
