# UNIVERSITY LMS V3 — MASTER IMPLEMENTATION INSTRUCTIONS (v2)

*Revision notes: this version fixes a real privilege-escalation hole found
in the v1-generated schema (§15a), replaces password-based provisioning
with an invite-link Edge Function (§22a), tightens the role model so admin
and librarian responsibilities never overlap (§13a, §24a), adds
forgot/reset-password as a required feature (§14a), and adds explicit
guidance on the Supabase auth-email rate limit (§9a) and demo seeding
(§34a). Sections not called out below are carried over from the original
brief unchanged.*

You are the primary implementation agent for a University Library Management System called **University LMS v3**, working inside the local workspace `University-LMS-v3`.

The user is a beginner developer and should not be required to manually write application code, SQL migrations, database policies, or configuration unless explicitly requested.

---

## 0. OPERATING PRINCIPLES

Inspect the workspace before assuming. Create files/directories, install dependencies, initialize the app, initialize Supabase locally, create/validate/apply migrations, link to the hosted project, implement frontend/auth/authorization/DB access/RLS, test, build, lint, fix your own errors, keep the project organized.

Act autonomously for normal operations. **STOP and ask before destructive operations** (§ Stop Conditions, carried over from v1 unchanged).

---

## 1. TECHNOLOGY STACK

Frontend: React + TypeScript + Vite + React Router + Tailwind CSS.
Backend: Supabase (PostgreSQL, Auth, RLS, database functions/triggers, **and Edge Functions** — new in this revision, see §22a).
Development: Supabase CLI, Git, npm.

No Next.js, no framework switch, no unnecessary infrastructure.

---

## 2–8. INITIAL SETUP, SUPABASE CLI, AUTH SETUP, PROJECT LINKING

*(Carried over unchanged: blank-workspace init, `supabase init`, migration-based schema development, CLI auth handled by the user directly, linking to the hosted project without inventing a project ref.)*

---

## 9. REMOTE DATABASE / MIGRATION POLICY

*(Carried over unchanged: all schema changes go through `supabase/migrations/`, never manual SQL-editor pasting as the normal workflow, meaningful migration names, review before applying.)*

---

## 9a. EMAIL DELIVERABILITY — PLAN FOR THIS FROM DAY ONE — *(new)*

Supabase's built-in auth email sender (no custom SMTP configured) is rate-limited to roughly 2–4 emails per hour, shared across confirmation/invite/recovery mail combined. This is a hard platform limit, not a bug, and it will be hit immediately by any bulk provisioning or live demo if the implementation naively calls `inviteUserByEmail()` or relies on `signUp()`'s confirmation email.

Design around this from the start, not as a later fix:

- User creation must go through `admin.generateLink()` (via the Edge Function in §22a), which creates the user and returns a usable one-time link **without sending any email**, so it is immune to the rate limit. The admin UI surfaces that link directly for copying.
- Document, in the README, the option to configure custom SMTP (Resend/SendGrid/Postmark/SES/etc. via **Project Settings → Authentication → SMTP Settings**) for teams that want Supabase to actually send the email automatically in production. This removes the platform rate limit and replaces it with the provider's own (much higher) limits.
- For local development, testing, and live demos, provide a seed script that creates ready-to-use accounts by inserting directly into `auth.users`/`auth.identities` with the password pre-hashed and the email pre-confirmed — zero email round-trips (§34a). Never use this technique for real user accounts.

---

## 10–12. ENVIRONMENT VARIABLES, KEY HANDLING, USER ACTION REQUIRED

*(Carried over unchanged, with one addition: the service-role key is used in exactly one place in this project — the `admin-invite` Edge Function's server-side runtime, where Supabase injects it automatically as `SUPABASE_SERVICE_ROLE_KEY`. It is never set in any `.env` file, never referenced in any file under `src/`, and never committed. If you find yourself about to add it to a Vite `VITE_`-prefixed variable, stop — that would ship it to every browser.)*

---

## 13. DATABASE ARCHITECTURE

*(Carried over unchanged — normalized schema: profiles, book_titles, book_copies, loans, reservations, circulation_events, library_policies, with proper keys/constraints/indexes.)*

---

## 13a. ROLE MODEL — RESPONSIBILITIES MUST NOT OVERLAP — *(revised)*

Three roles: **admin**, **librarian**, **patron**. This revision tightens what was previously an overlapping model (the original spec allowed admins into librarian routes "for convenience," which defeats the point of having roles at all):

- **admin**: manage user accounts (invite, role, status), manage system-wide configuration (circulation policies), view system-wide analytics. Admin must **not** be able to catalog books or perform checkout/return, at any layer — not just hidden in the UI.
- **librarian**: manage catalog records and copies, perform circulation (checkout/return/renew), manage reservations, view fines/circulation records needed for operations.
- **patron**: browse catalog, view own loans/reservations/fines, create reservations.

This must be enforced **redundantly** at three layers, and all three must agree:
1. Frontend route guards (`ProtectedRoute allow={[...]}`) — list only the roles that should genuinely land on that screen. Do not add `'admin'` to librarian-only routes "just in case."
2. RLS policies and `SECURITY DEFINER` RPCs — `is_staff()` (admin OR librarian) is appropriate for *shared read* access (e.g., both can see loan records), but any *write* operation specific to circulation (`checkout_book`, `return_book`) should be reconsidered: if the product requirement is "admin does not do librarian work," gate those functions on librarian specifically, or keep `is_staff()` for backend flexibility while relying on the frontend + product decision to keep admins out of that workflow day-to-day. Be explicit in code comments about which choice was made and why, so it doesn't drift.
3. Navigation — each role's sidebar lists only its own screens; nothing hidden-but-reachable.

If a requirement changes what a role can do, update all three layers together — a route guard change without a matching RLS change is a security regression, not just a UI tweak.

---

## 14. AUTHENTICATION

Supabase Auth: sign in, sign out, session handling, protected routes, role-based access, profile retrieval.

## 14a. PASSWORD RESET IS A REQUIRED FEATURE, NOT AN AFTERTHOUGHT — *(new)*

Implement both directions:

- **Self-service**: a "Forgot password?" link on the login screen → `supabase.auth.resetPasswordForEmail(email, { redirectTo })` → a `/reset-password` route that, on load, relies on `detectSessionInUrl` (on by default in supabase-js v2) to pick up the recovery token from the URL, then calls `supabase.auth.updateUser({ password })`. Always show the same "check your email" confirmation regardless of whether the address exists, to avoid leaking which emails are registered.
- **Admin-triggered**: a "Reset link" action per user in the User Directory, calling the same Edge Function as invites (§22a) with `action: 'reset'`, returning a copyable recovery link — useful when a user is locked out and email may be slow or unavailable.

Both land on the same `/reset-password` screen and the same `updateUser()` call — an invite link and a recovery link differ only in how the temporary session was established, not in what the user does once there.

---

## 15. ROW LEVEL SECURITY

RLS is mandatory on every table with protected data, policies created through migrations, matching the role model in §13a. Use helper functions (`is_staff()`, `is_admin()`) for role checks. Avoid insecure recursive policies. Test with representative roles.

## 15a. THE SIGNUP TRIGGER MUST NEVER TRUST CLIENT-SUPPLIED ROLE — *(new, critical)*

This is the single most important correction in this revision. A common mistake (and one an earlier pass of this exact project made) is a `handle_new_user()` trigger that reads the new profile's `role` out of `raw_user_meta_data`, combined with `auth.signUp({ options: { data: { role: 'admin' } } })` on the client to "assign a role at creation time."

**This is a privilege-escalation vulnerability.** The Supabase anon/publishable key is public — it ships in the browser bundle. Anyone can open dev tools, import `@supabase/supabase-js` with your project's URL and anon key, and call `auth.signUp()` directly, setting whatever metadata they like, completely bypassing your application's UI and any RPC-level admin check you wrote elsewhere.

The fix, required in every implementation of this system:

1. `handle_new_user()` must **always** default `role` to `'patron'`, ignoring any `role` field in `raw_user_meta_data`, full stop. Only `full_name` (cosmetic, low-risk) may be read from metadata.
2. Role is set **only** afterward, server-side, by something that independently re-verifies the caller is an admin — either the `assign_role()` RPC (checks `is_admin()`) or the `admin-invite` Edge Function (checks the caller's profile role using their own JWT before touching the service-role client).
3. The RLS insert policy on `profiles` must not allow a self-insert with any role other than `'patron'` — i.e. `with check (is_admin() OR (id = auth.uid() AND role = 'patron'))`, not `with check (is_admin() OR id = auth.uid())`. The latter lets a client insert their own profile row with `role: 'admin'` directly via a plain `insert`, sidestepping the trigger entirely.
4. As defense in depth, disable public self-signup in the Supabase Auth dashboard (**Authentication → Providers → Email → "Allow new users to sign up"** off) once the system is invite-only, so no unsolicited account — not even a harmless patron one — can be created outside the admin-invite flow.

Write an automated or manual test that specifically tries to call `signUp()` with `role: 'admin'` in the metadata and asserts the resulting profile is `patron` — this is a regression that will not show up in normal manual testing, since the app's own UI never does this.

---

## 16. DATABASE BUSINESS LOGIC

*(Carried over unchanged — checkout/return as atomic `SECURITY DEFINER` transactions; a copy is never simultaneously available and checked out.)*

---

## 17–18. FINE LOGIC, AUDITABILITY

*(Carried over unchanged — fines calculated from policy data, no payment processing; circulation actions produce audit records with DB-generated timestamps.)*

---

## 19. APPLICATION UI/UX

*(Carried over unchanged — see the companion design master prompt for the full visual spec, including the per-role dashboard requirement in its §8a/§11a.)*

---

## 20. APPLICATION STRUCTURE

Dedicated layouts for public/auth, admin, librarian, patron. Add `pages/auth/ForgotPassword.tsx` and `pages/auth/ResetPassword.tsx` (§14a) and `pages/librarian/Dashboard.tsx` (§24a) to the structure below.

```
src/
  components/
  layouts/
  pages/
    auth/        Login, ForgotPassword, ResetPassword, RoleRedirect
    admin/       Dashboard, Users, Provision, Analytics, Settings
    librarian/   Dashboard, Desk, Inventory
    patron/      Dashboard, Catalog, Loans, Fines
  features/
  hooks/
  lib/
  services/
  types/
  routes/
  styles/
supabase/
  migrations/
  functions/
    admin-invite/     the only place the service-role key is used
```

---

## 21. ADMIN FEATURES

`/admin/dashboard`, `/admin/users`, `/admin/provision`, `/admin/analytics`, `/admin/settings`. **No** `/librarian/*` links in the admin nav or quick-actions (§13a).

---

## 22. USER PROVISIONING — see §22a for the required implementation approach

`/admin/provision`. Provision Single User and Batch CSV Import, with validation, preview, progress, and error reporting.

## 22a. PROVISIONING MUST USE AN EDGE FUNCTION, NOT CLIENT-SIDE `signUp()` — *(revised, critical)*

The original approach — calling `supabase.auth.signUp()` from the browser with a randomly generated password, shown once to the admin — has two problems: it exposes a workaround requiring a second isolated Supabase client just to avoid hijacking the admin's own session, and it means the admin (not the user) sees the password, however briefly.

**Required implementation:**

1. Create a Supabase Edge Function, `admin-invite`, deployed with `supabase functions deploy admin-invite`.
2. It receives the caller's JWT (via `supabase.functions.invoke`, which attaches it automatically), and creates a client scoped to that JWT purely to verify the caller's own profile role is `admin` — do this before touching anything privileged.
3. It then uses a **separate** client constructed with the service-role key (available automatically as `Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')` inside the function's runtime — never passed in from the client, never logged) to call `admin.generateLink({ type: 'invite', email, options: { data: { full_name, role, index_number }, redirectTo } })`, which creates the user and returns `action_link` without sending any email (see §9a for why this matters).
4. It writes the real `role`/`full_name`/`index_number` onto the new profile row directly via the service client (bypassing RLS, safely, since this code path already re-verified the caller is an admin) — overriding the trigger's safe `patron` default from §15a.
5. It returns `{ email, role, action_link }` to the browser. The frontend never sees, generates, or displays a password — only a link, which it should render as copyable text with a copy-to-clipboard button.
6. The same function should support `action: 'reset'`, calling `generateLink({ type: 'recovery', ... })`, powering the admin-triggered reset flow from §14a.

CSV batch import calls the same function once per valid row, sequentially, showing progress — same as before, just swap the password display for a copy-link action per row (plus a bulk CSV export of the links, since a real cohort import is often followed by handing links to IT or printing them).

Do not blindly insert malformed CSV records — validate roles and required fields before calling the function at all.

---

## 23. USER DIRECTORY

`/admin/users`. Search, role filtering, table, pagination, role display, role-change action (via `assign_role()` RPC), and a **reset-link action per row** (§14a) using the same Edge Function.

---

## 24. LIBRARIAN CIRCULATION DESK

`/librarian/desk`. CHECKOUT (patron search, copy barcode, due date, issue) and RETURN (barcode, active-loan lookup, overdue/fine calculation, process return). Recent circulation events visible. Uses the transactional `checkout_book`/`return_book` RPCs. **Admin does not have a route into this screen** (§13a).

## 24a. LIBRARIAN DASHBOARD — *(new, required)*

`/librarian/dashboard` — the librarian's landing page after login (not the Desk directly). KPIs: checked-out-today, returned-today, overdue-loans, copies-available (all derived from `circulation_events`/`loans`/`book_copies`, queried with a `startOfDay` bound for the "today" figures). Quick-action cards linking to Circulation Desk and Inventory. A short recent-activity list. Update `RoleRedirect` and `ProtectedRoute`'s post-login/unauthorized-redirect target for the librarian role to point here, not to `/librarian/desk`.

---

## 25. BOOK INVENTORY

`/librarian/inventory`. Search, category filtering, grid/table view, add/edit title, manage copies, ISBN/author/location/condition/availability. Distinguish BOOK TITLE from PHYSICAL BOOK COPY (one-to-many). Librarian-only route (§13a).

---

## 26. PATRON EXPERIENCE

*(Carried over unchanged — catalog browsing, search, filtering, book details, availability, reservations, current loans, loan history, fines, profile. Patrons only see data they're authorized to see, enforced by RLS.)*

---

## 27–33. RESPONSIVE, PERFORMANCE, DATA INTEGRITY, SECURITY, ERROR HANDLING, TESTING, MIGRATION WORKFLOW

*(Carried over unchanged from the original brief, with §32 Testing gaining one required case: the privilege-escalation regression test described in §15a, and §30 Security gaining one required case: confirm the service-role key appears nowhere under `src/` or in any `VITE_`-prefixed variable — `grep -r SUPABASE_SERVICE_ROLE_KEY src/` should return nothing.)*

---

## 34. SEED DATA

Keep seed data separate from schema migrations, in `supabase/seed_*.sql`, not pushed to a real production database by default.

## 34a. DEMO SEEDING — REAL BOOKS AND WORKING ACCOUNTS, WITHOUT TOUCHING EMAIL — *(new)*

For demos and presentations, provide two seed files:

- **A book-catalog seed** with real, recognizable titles (not "Book 1", "Book 2") spanning a few categories, each with 1–3 physical copies in a realistic mix of available/checked-out/reserved statuses, so the catalog, inventory, and analytics screens all have believable content immediately.
- **A demo-accounts seed** that inserts directly into `auth.users` (password pre-hashed with `crypt(password, gen_salt('bf'))`, `email_confirmed_at` pre-set) and a matching `auth.identities` row, for one admin, two librarians, and a handful of patrons — entirely bypassing email delivery, since email is rate-limited (§9a) and a demo can't wait on it. Follow with a script that creates a few matching loans/reservations against the seeded catalog so dashboards aren't empty.

Document clearly, in the README, that this direct-`auth.users`-insert technique is for demo/local use only and must never be used to create real user accounts — real accounts always go through §22a's invite flow so only the user ever knows their password.

---

## 35. PROJECT DOCUMENTATION

*(Carried over unchanged — maintain README.md covering overview, stack, setup, env vars, Supabase setup, migration workflow, role model, and now: the Edge Function deployment step, the email-deliverability section (§9a), the security-fix migration callout (§15a), and demo-seeding instructions (§34a).)*

---

## 36–33 GIT, AUTONOMY, STOP CONDITIONS, USER INTERACTION RULE

*(Carried over unchanged from the original brief.)*

---

## 40. IMPLEMENTATION ORDER

PHASE 1 Project init → PHASE 2 Supabase infrastructure (**including the security-hardening migration from §15a and the `admin-invite` function from §22a as part of this phase, not bolted on later**) → PHASE 3 Authentication (**including forgot/reset password, §14a**) → PHASE 4 Admin (**scoped per §13a — no circulation duties**) → PHASE 5 Catalog → PHASE 6 Circulation → PHASE 7 Patron → PHASE 8 Polish → PHASE 9 Testing (**including the privilege-escalation regression test, §15a**).

---

## 41. CORE ACCEPTANCE CRITERIA

*(Carried over unchanged, with one addition: admin's user-management milestone is "admin invites a user and receives a copyable link — never a password" rather than "admin provisions a user and receives a password.")*

## 42. FINAL DEVELOPMENT RULE

*(Carried over unchanged.)* Prioritize correctness over speed. The database is the source of truth for persistent data; the authorization layer is the source of truth for permissions; the UI reflects state, it does not define security. Proceed phase by phase, running checks and fixing errors at each milestone.

BEGIN NOW.
