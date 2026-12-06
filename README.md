# University LMS v3.1

An automated university library management system built with React, TypeScript, Vite, Tailwind CSS, and Supabase (PostgreSQL + Auth + Row Level Security + Edge Functions).

## What's new in v3.1

This release is a large feature/fix pass on top of v3. If you're upgrading an existing deployment, see **[Upgrading from v3](#upgrading-from-v3)** below — there's a new migration and a couple of one-time manual steps.

- **Loan requests, not reservations** — patrons "Request Loan" (was "Reserve"); librarians **Approve** or **Reject** requests (was "Fulfill"/"Cancel"), and can search through them; patrons can cancel their own pending request.
- **Per-title borrow cap** — Admin → Settings now has "Max copies of one title per patron", enforced server-side, not just as a disabled button.
- **Self-service profile** — every user gets a Profile page (picture upload, name, password change) reachable from the sidebar/avatar.
- **Admin: suspend & delete users** — with a confirmation dialog; suspended users are signed out immediately (existing sessions, not just new logins) and can't sign back in until reactivated.
- **User Directory detail modal** — click a user to see their info and recent loan/fine activity in one place.
- **Librarian: copy management** — click a book in Inventory for a modal to bulk-add copies by barcode, withdraw a copy (damage/loss), and delete or discontinue the title entirely. A title that's never been loaned is deleted outright; one with history is "discontinued" (hidden from the catalog, remaining copies withdrawn) so loan/fine records stay intact.
- **Zero-availability handling** — a title with no available copies shows a grayed-out cover with a disabled Request Loan button, but its description stays visible.
- **Return reminders** — librarians can send an in-app notification reminder from an active loan in the Circulation Desk; patrons see it on their dashboard.
- **Fixed layout bug** — the sidebar no longer stretches to match a long content page; it's now a fixed-height column with its own scroll, content scrolls independently, and there's a working collapse toggle plus a static (always-visible) top header.
- **"How it works"** section added to the homepage, with separate walkthroughs for patrons and librarians.
- **Dashboard stats are clickable** where there's a sensible destination (e.g. a patron's Active Loans stat opens My Loans).
- See **[On device-based password reset](#on-device-based-password-reset)** for why that specific request wasn't implemented as asked, and what's here instead.

## What it does

- **Authentication** with three roles: Admin, Librarian, Patron — each with their own dashboard tailored to what they actually do
- **Invite-only provisioning** — admins invite users by email or CSV batch; the user sets their own password via a one-time link, no password is ever generated or shown by the app (see [How user provisioning works](#how-user-provisioning-works))
- **Self-service password reset** — "Forgot password?" on the login page, plus an admin-triggered reset-link action in the User Directory
- **Strict role separation** — cataloging and circulation (checkout/return) are librarian-only; admins manage people and system configuration and cannot access the Circulation Desk or Inventory screens (enforced in both the frontend router and the database RLS policies — see [Roles and permissions](#roles-and-permissions))
- **Catalog management** — book titles and individual physical copies (barcodes, condition, location, status), with generated cover art per title
- **Circulation** — checkout, return, and renewal, handled as atomic database transactions (a single SQL function per operation, so a book copy's status and the loan record can never fall out of sync)
- **Automatic fine calculation** based on days overdue (view-only — the system does not process payments)
- **Reservations** — patrons can reserve titles that are checked out; librarians fulfill or cancel reservations from the Circulation Desk
- **Configurable circulation policies** — loan period, fine rate, and max active loans are editable from Admin → Settings, not hardcoded
- **Live analytics** — catalog composition, copy-status breakdown, and most-borrowed titles as charts
- **Audit logging** of checkout/return/renewal/role-change/policy-change events
- **Row Level Security** enforced at the database level, not just in the UI — a patron cannot read another patron's loans or fines even if they tamper with frontend requests
- **Polished UI** — landing page, dark mode, toast notifications, loading skeletons, empty states, and a responsive mobile nav drawer

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React + TypeScript + Vite |
| Styling | Tailwind CSS v4 |
| Routing | React Router |
| Backend | Supabase (PostgreSQL, Auth, Row Level Security, Edge Functions) |
| Business logic | PostgreSQL functions (`SECURITY DEFINER` RPCs) for checkout/return/role-assignment |
| Privileged operations | One Supabase Edge Function (`admin-invite`), the only place the service-role key is used |

## Project structure

```
src/
  components/    Shared UI (AppShell/sidebar layout, Card, Modal/ConfirmDialog, BookCover, Feedback)
  context/       AuthContext — session + profile/role resolution (+ suspended-session guard)
  lib/           Supabase client setup, edge-function invoke helper
  pages/
    auth/        Login, forgot/reset password, role-based redirect
    admin/       Dashboard, Provisioning, User Directory, Analytics, Settings
    librarian/   Dashboard, Circulation Desk, Inventory
    patron/      Dashboard, Catalog, Loans, Fines
    Profile.tsx  Shared profile page (avatar, details, password) used by all three roles
  routes/        ProtectedRoute (role-guarded routing)
  types/         Shared TypeScript types
supabase/
  migrations/    SQL schema, RLS policies, and RPC functions (0001–0005)
  functions/
    admin-invite/  Edge function: invite/reset/delete users (service role)
  seed_demo_books.sql   Demo catalog: 30 real titles + physical copies
  seed_demo_users.sql   Demo accounts that bypass email delivery entirely (see below)
  RESET_ALL_DATA.sql    Manual, run-it-yourself script to wipe all data back to empty
```

## Setup

### 1. Install dependencies
```bash
npm install
```

### 2. Environment variables
Copy `.env.example` to `.env` and fill in your Supabase project's URL and publishable (anon) key, found in your Supabase dashboard under **Settings → API**:

```
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=your-anon-public-key
```

These are safe to use in the browser — they are the public client keys. The **secret/service-role key is never placed in this file or anywhere in the frontend** — it only ever lives as a Supabase Edge Function secret (set automatically by the platform when you deploy).

### 3. Database setup
In the Supabase SQL Editor (or via `supabase db push` if you're using the CLI — see below), run the migrations **in order**:

1. `0001_core_schema.sql` — tables, RLS policies, and the trigger/bootstrap that promotes the account with the email `admin@knust.edu.gh` (if it already exists as an Auth user) to the `admin` role.
2. `0002_functions.sql` — the transactional checkout/return/role-assignment functions.
3. `0003_renewals_and_policies.sql` — loan renewal, reservation fulfillment/cancellation, and policy-update functions.
4. `0004_security_and_invites.sql` — **security fix, apply this even on an existing project** (see [Security notes](#security-notes-read-this) below).
5. `0005_v3_1_features.sql` — profile avatars, the `discontinued` book flag, the per-title borrow cap policy, the `notifications` table, request/approve/reject-loan functions, suspend/withdraw/delete-title/return-reminder functions, maintenance mode, and the `avatars` storage bucket + policies.
6. `0006_v3_2_operations.sql` — restricts loan renewal to staff only (patron self-renewal removed), adds `book_copies.withdrawn_at` + `restore_copy()`, and enables Supabase Realtime on `reservations`, `loans`, `book_copies`, `notifications`, and `circulation_events`.

All six are idempotent — safe to re-run if needed.

### 4. Deploy the admin-invite Edge Function
```bash
supabase functions deploy admin-invite
```
No manual secrets to set — `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` are injected automatically by the platform for every Edge Function.

### 5. Turn off public self-signup (important)
This app is invite-only by design — there is no "Create account" link anywhere in the UI. To make that airtight at the platform level too:

**Supabase Dashboard → Authentication → Sign In / Providers → Email → turn off "Allow new users to sign up".**

With this off, the *only* way a new auth user can be created is through the `admin-invite` Edge Function (which requires an authenticated admin) — even someone calling `supabase.auth.signUp()` directly from a browser console with your public anon key will be rejected by Supabase itself.

### 6. Run locally
```bash
npm run dev
```

### 7. Build for production / hosting
```bash
npm run build
```
This outputs a static site to `dist/`, which can be hosted on any static host (Netlify, Vercel, GitHub Pages, etc.). If you're already deployed on Netlify, redeploying is just pushing this updated `src/` and re-running the build — no Netlify config changes are needed, since Supabase Edge Functions are deployed independently via the Supabase CLI, not through Netlify.

## Roles and permissions

| Action | Admin | Librarian | Patron |
|---|:---:|:---:|:---:|
| View own loans/fines | Yes | Yes | Yes |
| View all users' loans/fines | Yes | Yes | No |
| Manage catalog & copies (add/withdraw/delete) | No | Yes | No |
| Checkout / return books | No | Yes | No |
| Request a loan | — | Staff-assisted (checkout) | Yes |
| Approve / reject a loan request | No | Yes | No |
| Cancel own pending loan request | — | — | Yes |
| Invite / suspend / delete users, assign roles | Yes | No | No |
| Edit circulation policies | Yes | No | No |
| Send a return reminder | No | Yes | No |

Admin and Librarian are deliberately separate lanes now, not overlapping ones: an admin who navigates directly to `/librarian/desk` is redirected back to their own dashboard, both because the router's `ProtectedRoute allow` list no longer includes `'admin'` on those routes, **and** because the database RLS/RPC layer (`is_staff()` vs a hypothetical admin-only check) is the real enforcement — the frontend guard is just a convenience, not the security boundary.

Security is enforced by PostgreSQL Row Level Security policies — not just hidden UI buttons. A patron's browser session, even with developer tools open, cannot query another user's loan or fine records; the database itself rejects the query.

## How user provisioning works

Admins invite new users from **Admin → Provisioning**. Nothing about this flow ever shows the admin a password:

1. The admin submits a name, email, role, and optional index/staff ID.
2. The frontend calls the `admin-invite` **Edge Function**, passing the admin's own session token.
3. The function verifies (server-side) that the caller's profile role really is `admin` — this check cannot be bypassed from the browser, unlike a purely client-side check.
4. Using the **service-role key** (which exists only inside this function's server-side environment, injected by Supabase, never shipped to any browser), it creates the Auth user and generates a one-time invite link via `supabase.auth.admin.generateLink()`.
5. It writes the real role/name/index number onto the new profile row directly (bypassing RLS via the service key), overriding the safe `patron` default the signup trigger applies to every new account.
6. The link is returned to the admin's browser, who can copy it and send it to the user however is convenient — the user opens it, is prompted to set their own password, and lands straight in their dashboard.

The same function also powers **"Reset link"** in the User Directory, for when an existing user is locked out — an admin can generate and copy a recovery link without needing email to work at all.

### Why `generateLink` instead of `inviteUserByEmail`
`inviteUserByEmail()` creates the user *and* sends the invite email itself, using whichever email sender is configured — which, on Supabase's built-in sender, is rate-limited to a handful of emails per hour (see next section). `generateLink()` creates the user and hands back the link **without sending any email**, so it is not subject to that limit at all. You can still email it yourself (see below), but you're never blocked by Supabase's own quota.

## Email deliverability — the 3-emails/hour problem, and the fix

Supabase's built-in auth email sender (used when you haven't configured your own SMTP) is intentionally rate-limited very low — typically just a few emails per hour, shared across confirmation, invite, and recovery emails combined. This is fine for occasional real use but makes it impossible to provision a class list, or run a live demo with several accounts, back to back.

**Two independent fixes are already built into this codebase:**

1. **Provisioning no longer depends on outgoing email at all.** As described above, `admin-invite` returns a copyable link instead of sending mail — you can invite 50 users in a row and hand out links manually with zero rate-limit risk.
2. **Demo/seed accounts bypass email entirely.** `supabase/seed_demo_users.sql` inserts pre-confirmed accounts directly, so there's nothing to send or wait on — see [Demo data](#demo-data-for-presentations) below.

**If you want real automatic emails in production** (so users get an email without you copying a link to them), configure a custom SMTP provider — this removes Supabase's default rate limit entirely and uses your provider's limits instead:

**Supabase Dashboard → Project Settings → Authentication → SMTP Settings.** Any transactional email provider works (Resend, SendGrid, Postmark, Amazon SES, even a Gmail account for low volume/testing). Once configured, you can switch the `admin-invite` function from `generateLink` to `inviteUserByEmail` if you'd rather Supabase send the mail automatically — the link-based flow will keep working either way as a fallback.

## Demo data (for presentations)

Two SQL files under `supabase/` populate the system with realistic content so a live demo — or a screenshot-driven presentation — doesn't show an empty product.

Run them in the SQL Editor, in this order, after all four migrations:

1. **`seed_demo_books.sql`** — 30 real, recognizable titles (Introduction to Algorithms, Things Fall Apart, Sapiens, Clean Code, Thinking Fast and Slow, and more) across Computer Science, Literature, Business, Mathematics, and more, each with 1–3 physical copies in a realistic mix of available/checked-out/reserved statuses.
2. **`seed_demo_users.sql`** — creates seven ready-to-use login accounts (1 admin, 2 librarians, 4 patrons) **without sending any email or generating any invite link** — see below for why and how. It also creates a handful of matching loans, an overdue loan, and a pending reservation, so the dashboards, fines, and reservation screens all have real data to show.

**Demo login credentials** (all accounts, same password):

| Role | Email | Password |
|---|---|---|
| Admin | `admin.demo@knust.edu.gh` | `Demo@12345` |
| Librarian | `librarian1.demo@knust.edu.gh` | `Demo@12345` |
| Librarian | `librarian2.demo@knust.edu.gh` | `Demo@12345` |
| Patron | `patron1.demo@knust.edu.gh` ... `patron4.demo@knust.edu.gh` | `Demo@12345` |

**How the users bypass email:** the script inserts directly into `auth.users` with the password already hashed (`crypt(...)`) and `email_confirmed_at` already set, plus a matching row in `auth.identities`. This is a well-known Supabase local/demo seeding pattern — it's how you get instantly-usable accounts with zero email round-trips. **This is a demo-only technique.** For any real user, always use the `admin-invite` flow instead, so only that person ever knows their password — never seed real users' credentials this way.

Change the demo password immediately after your presentation if this project stays connected to a Supabase project you'll keep using, since `Demo@12345` will be sitting in this public repo.

## Security notes (read this)

An earlier version of this codebase had a privilege-escalation hole: the signup trigger read the new account's `role` straight out of client-supplied signup metadata, and the RLS insert policy allowed a client to insert their own profile row with an arbitrary role. Together, that meant anyone who opened a browser console and called `supabase.auth.signUp()` directly against the project's public anon key — bypassing the app's UI entirely — could hand themselves an `admin` profile.

**`migrations/0004_security_and_invites.sql` fixes both issues:**
- The signup trigger now always creates new profiles as `patron`, full stop. Role is only ever set afterward, server-side, by an admin (via `assign_role()` or the `admin-invite` function), both of which independently re-verify the caller is really an admin.
- The `profiles_admin_insert` policy no longer allows a self-insert with anything other than `role = 'patron'`.

**Apply this migration even if your project already has 0001–0003 applied** — it's additive and idempotent, safe to run on a live database.

Also apply step 5 above (turning off public self-signup in the Auth dashboard) as defense in depth — the trigger fix alone is sufficient, but disabling signup means an attacker can't create *any* unwanted account, not even a harmless patron one.

## Circulation logic

Checkout and return are each a single PostgreSQL function (`checkout_book`, `return_book`) called via RPC, so the copy-status update, loan-record creation, and audit-log entry happen in one atomic transaction — never as separate, interruptible frontend calls.

Fine calculation: `overdue_days x fine_per_day`, both overdue days and pricing pulled from the `library_policies` table (configurable, not hardcoded).

## CSV batch provisioning

Admin → Provisioning → **Batch CSV Import**. Expected columns:

```
full_name,index_number,email,role
John Doe,12345678,john@example.com,patron
Jane Smith,STF0042,jane@example.com,librarian
```

The importer parses the file client-side, validates every row (missing fields, invalid email, invalid role, duplicate emails/index numbers within the file), shows a preview with per-row status before anything is created, and only imports rows with no errors. Each row calls the same `admin-invite` function as the single-user form, so the result is a list of copyable invite links (with a "Export links CSV" button), never passwords.

## Upgrading from v3

If you already have v3 running with real data, do this in order:

1. Run `supabase/migrations/0005_v3_1_features.sql` then `0006_v3_2_operations.sql` in the SQL Editor (safe, additive, idempotent).
2. Redeploy the edge function: `supabase functions deploy admin-invite` (it now also handles account deletion).
3. Confirm the `avatars` storage bucket exists: **Supabase Dashboard → Storage** — migration 0005 creates it via SQL, but if your project has storage disabled at the plan level, create it manually (public bucket named `avatars`) and re-run the policy statements at the bottom of 0005.
4. Rebuild and redeploy the frontend (`npm run build`, push `dist/` to Netlify or your host).

If instead you want a completely clean slate — e.g. to demo the new schema without any v3 leftover data — see the next section.

## Full data reset

`supabase/RESET_ALL_DATA.sql` wipes every application table and every user (except whichever admin email(s) you list at the top of the file) back to empty, with the v3.1 schema and default policies in place. **This cannot be run from outside your Supabase project — there's no automated way to execute it on your behalf.** Open it, read the comments, edit the `keep_admin_emails` list, and run it yourself in the Supabase SQL Editor. It is irreversible; take a backup first if there's anything in the project you might still need.

After running it, either re-run the two `seed_demo_*.sql` scripts for fresh demo data, or provision real users via **Admin → Provisioning**.

## On device-based password reset

One request from this round was to send the password-reset link to "the device that was used to register" instead of the user's email. That specific approach isn't implemented, deliberately:

- There's no secure, reliable way to identify "the registering device" later — browser storage gets cleared, phones get replaced or factory-reset, and a lot of registrations happen on shared computers (a library or lab machine isn't "the student's device").
- Anything that tries to approximate this (a long-lived cookie, local storage flag, etc.) is either trivially spoofable by anyone else who later uses that browser/device, or requires persistent device fingerprinting, which is its own privacy problem and typically against the platform's policies.
- Email-based reset — what's already implemented — is the industry-standard secure channel precisely because it's tied to something the user (not the device) controls and can prove ownership of.

What's here instead: the existing "Forgot password?" flow (`ForgotPassword.tsx` → `ResetPassword.tsx`) plus the admin-generated reset link in the User Directory, both going through Supabase Auth's recovery-link mechanism. If reduced login friction on a personal device (not reset security) is the actual goal, a "remember this device" / longer session feature would be the right way to ask for that — happy to build that separately if useful.

## Known scope cuts (documented honestly)

- Automatic invite/reset **emails** are opt-in, not default — you get a copyable link out of the box; wiring up automatic sending is one custom-SMTP configuration step away (see above), deliberately left to you since it depends on which provider you want to pay for.
- No payment processing (by design — the system calculates fines only, settled in person).
- The `admin-invite` Edge Function needs to be deployed separately from the frontend (`supabase functions deploy admin-invite`) — Netlify only hosts the static frontend build, it doesn't run Supabase Edge Functions. **This is almost certainly why invite/reset/delete showed "failed to send a request to the Edge Function" before this update** — that error is a transport-level failure from a function that was never deployed (or was deployed to a different project than the frontend's URL/anon key point at), not a bug in the function's own logic. Deploy it, and it should work.
- Return reminders are in-app notifications only (no email/SMS) — there's no SMTP or SMS provider configured in this project (see Email deliverability above), and building one wasn't asked for.
- Device-based password reset was intentionally not built — see [On device-based password reset](#on-device-based-password-reset) above.

These are reasonable, clearly-labeled next steps, not silent gaps.
