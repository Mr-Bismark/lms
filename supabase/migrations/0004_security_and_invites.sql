-- University LMS v3 — Security hardening + invite-only provisioning
-- Run this AFTER 0001, 0002, 0003.
--
-- WHY THIS MIGRATION EXISTS
-- --------------------------------------------------------------------------
-- 1) handle_new_user() previously trusted `raw_user_meta_data->>'role'`,
--    which is supplied by whoever calls auth.signUp() — including a
--    non-admin visitor calling it directly against the public anon key
--    from a browser console. That let anyone mint themselves an admin
--    profile. New accounts must always start as 'patron'; a user's role
--    is now ONLY ever changed by an admin, via assign_role() or the
--    admin-invite edge function (both SECURITY DEFINER / service-role).
--
-- 2) profiles_admin_insert previously allowed `id = auth.uid()` to insert
--    ANY role for themselves (not just the trigger's default row) if no
--    row existed yet. Tightened so a self-insert can only ever be 'patron'.
--
-- 3) Adds a `pending_invite` flag so the UI can distinguish an invited-but-
--    not-yet-accepted account from an active one.
-- --------------------------------------------------------------------------

-- ========== profiles: track invite state ==========
alter table public.profiles
  add column if not exists invited_at timestamptz;

-- ========== FIX: new accounts always start as patron ==========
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
    'patron' -- never trust client-supplied role at signup time
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

-- ========== FIX: self-insert can never set an elevated role ==========
drop policy if exists "profiles_admin_insert" on public.profiles;
create policy "profiles_admin_insert" on public.profiles
  for insert with check (
    public.is_admin() or (id = auth.uid() and role = 'patron')
  );

-- ========== Admin-only: mark/clear invite bookkeeping ==========
-- Called by the admin-invite edge function (service role) right after it
-- creates + role-assigns an invited user. Kept as a normal function (not
-- exposed to clients) since the edge function uses the service key, which
-- bypasses RLS entirely — this file is just documentation of that flow.

comment on column public.profiles.invited_at is
  'Set when an admin invites this user; cleared implicitly once they sign in (session activity is visible via auth.users.last_sign_in_at).';
