# Continuation Notes — University LMS v3.1

If you're a fresh Claude session picking this up: the user is finishing a
university group project against a real Supabase-backed React app and is on
a deadline. Read this file fully before touching code — it tells you what's
already done, what's still pending, and exactly why several non-obvious
decisions were made, so you don't redo work or reintroduce fixed bugs.

**First message to send the user:** ask them to attach/upload this same zip
folder so you can read the current code directly, then read this file plus
`README.md` (has full architecture + deployment instructions) before doing
anything else.

## Stack
React 19 + TypeScript + Vite + Tailwind 4 + Supabase (Postgres + Auth + RLS
+ Edge Functions). No test suite, no `node_modules` bundled (offline
environment) — changes are written by careful manual reading of the schema,
not verified with `tsc`/build, so re-check brace balance and RPC parameter
names against `supabase/migrations/*.sql` when editing.

## Done (this round, on top of an earlier v3.1 feature pass)
- **Dark theme reset bug** — fixed via `src/context/ThemeContext.tsx`,
  mounted once above the router in `App.tsx`. Don't reintroduce local
  `useState` for dark mode inside `AppShell` — it remounts per route.
- **Modal centering bug** — `Modal`/`ConfirmDialog` in `src/components/Modal.tsx`
  now render via `createPortal(..., document.body)`. Root cause: any CSS
  `transform` on an ancestor (AppShell's `animate-fade-in-up` wrapper) makes
  `position: fixed` descendants position relative to that ancestor, not the
  viewport. Any *new* modal-like overlay must also portal to `document.body`
  or this bug comes back.
- **Fine amount color** — green when `0`, red only when `>0`. Fixed in
  `patron/Fines.tsx`, `patron/Dashboard.tsx`, `admin/Users.tsx` detail modal.
- **Active Loans section was silently always empty** — root cause: `loans`
  has TWO foreign keys into `profiles` (`patron_id` and `issued_by`), so an
  unqualified `profiles(full_name)` embed in a `.select()` is ambiguous to
  PostgREST and errors instead of returning data. Fixed with the explicit FK
  hint `profiles!loans_patron_id_fkey(full_name)` in `librarian/Desk.tsx`.
  **Grep for `profiles(` anywhere a query touches the `loans` table before
  adding new features — same ambiguity will silently break it.** `reservations`
  and `circulation_events` each have only one FK to `profiles`, so plain
  `profiles(...)` embeds are safe there.
- Nav indicator dots (small colored dot on a sidebar item when something
  needs attention) — `useNavBadges` hook inside `AppShell.tsx`. Currently:
  librarian→Desk (pending requests), patron→Loans (unread notifications),
  admin→Analytics (system-wide overdue loans).

## Still pending — in priority order for a graded submission
1. ~~Activity feed scoping + expandable detail modals~~ **DONE.** RLS scoping via
   `public.librarian_visible_event_types()` in migration 0005 (admins see all
   `circulation_events`; librarians only see the allow-listed operational
   event types, never user-management events). Expandable modals added to
   both `librarian/Desk.tsx` (Recent Activity + Loan Requests) and
   `admin/Users.tsx` detail modal. Shared label/metadata helpers now live in
   `src/lib/activity.ts` — reuse these for any new activity UI instead of
   redefining `EVENT_LABELS` locally again.
2. ~~Loan Requests → expandable modal with barcode~~ **DONE.** Added
   `reservations.loan_id` (set inside `approve_reservation()`) so the modal
   can join straight through to the issued copy's barcode. Click any request
   row in Desk.tsx to open it.
3. ~~Librarian user-detail modal showing loan activity~~ **DONE.** Now
   branches on `detailUser.role`: patrons see loan history + fines block;
   staff (admin/librarian) see their own `circulation_events` (as actor),
   fines block hidden entirely since it's not applicable to them.
4. ~~Catalog grid/table view toggle~~ **DONE.** `patron/Catalog.tsx` — toggle
   persists to `localStorage`, both views share the same `buttonState()` /
   `RequestButton` logic so they can never drift out of sync.
5. ~~Admin maintenance mode~~ **DONE.** `maintenance_mode` key on
   `library_policies` (0/1, admin-write-only via existing RLS). Toggle UI in
   `admin/Settings.tsx`. Gate in `ProtectedRoute.tsx` via
   `useMaintenanceMode()` / `MaintenanceScreen` in
   `src/components/MaintenanceGate.tsx` — polls every 60s, admins always
   pass through.
6. ~~Dedicated per-role in-app user guide pages~~ **DONE.** New shared
   `src/pages/Guide.tsx` component + `src/pages/guideContent.tsx` (content
   data per role). Routes `/admin/guide`, `/librarian/guide`, `/patron/guide`,
   linked from each nav array. Sticky in-page section jump-nav on desktop.
7. ~~Full visual documentation site~~ **DONE.** `docs/documentation.html` —
   single self-contained file, styled with the exact CSS variables from
   `src/index.css` (verified by rendering it and visually comparing). Covers
   design system, architecture, data model, security/RLS, workflows, a
   condensed per-role feature reference, deployment steps, and design
   decisions. Opens directly in any browser, no build step.

   **One real bug found and fixed while verifying:** the initial version used
   CSS Grid (`display: grid; grid-template-columns: repeat(4, 1fr)`) for the
   multi-column layouts (color swatches, the 2/3-column card rows). The
   headless renderer used to check it (`wkhtmltoimage`, WebKit-based) doesn't
   support CSS Grid and collapsed everything to one column — swapped those
   layouts to flexbox instead (`display: flex; flex-wrap: wrap`), which is
   more universally supported, and re-rendered to confirm the fix visually
   before considering it done. If you ever add more multi-column sections to
   this file, keep using flexbox, not grid, for that reason.

## Everything from this round is now done.
All 13 requested items plus the documentation are complete and verified
(brace-balance swept across every changed file, RPC parameter names checked
against the SQL, and the two visual bugs — modal centering and the CSS Grid
fallback in the docs — were caught by actually rendering things, not just
reading the code). Nothing is a known stub. If a fresh session picks this up
from here, it's for NEW work the user asks for, not finishing anything above.

## Round 3 (post-deployment feedback, live-testing bugs)
- **Sign-out button grey background** — `--danger-soft` in dark mode is a
  12%-opacity red over dark navy, reads as flat grey rather than red.
  Changed Sign Out to a permanent soft-red pill (not hover-only) in
  `AppShell.tsx` so it's unambiguous at rest, not just on hover.
- **"Could not find a relationship between reservations and loans"** — not a
  code bug: the user's DB was on an older copy of migration 0005 from before
  the `reservations.loan_id` column was added. Re-running the current 0005
  (idempotent) fixes it; if the column exists and it still errors, PostgREST's
  schema cache needs a manual reload (`notify pgrst, 'reload schema';`).
- **Orphaned "checked out" copies with no loan record** — real bug, found and
  fixed at the root. `seed_demo_books.sql` used to mark ~1/3 of copies
  `checked_out` directly with zero backing `loans` row; `seed_demo_users.sql`
  only backfilled 8 of them via `LIMIT 8`. On 30 titles that's ~20 broken
  copies, only 8 ever fixed. Fixed by: (1) `seed_demo_books.sql` now always
  seeds copies as `available` — checked-out demo state is created ONLY by
  `seed_demo_users.sql`, which updates status AND inserts the loan row
  together so they can't drift apart again; (2) added
  `supabase/FIX_ORPHANED_CHECKED_OUT_COPIES.sql` — a one-time repair script
  for anyone who already ran the old seed and has broken data sitting in
  their live DB (fixing the script doesn't retroactively fix existing rows).
- **Maintenance toggle rendering as a solid blob, no visible knob** — the
  toggle's inner knob relied on `position: absolute; top-0.5` with NO
  explicit `left`/`right`, depending on the browser's CSS "static position"
  fallback for the horizontal axis, then shifted with `translate-x-*`. That
  fallback is under-specified enough to render inconsistently. Rewrote to
  set `left-0.5` / `left-[22px]` explicitly for on/off instead of relying on
  transform-from-nowhere — deterministic in every browser. `Settings.tsx`.

## Round 4 (feature requests)
- **Dedicated, collapsible Activity/History page** — new `src/pages/Activity.tsx`,
  shared by admin (`/admin/activity`) and librarian (`/librarian/activity`);
  RLS (from Round 2's `librarian_visible_event_types()`) already scopes what
  each role's query returns, so this is the same component/query for both,
  no role-branching needed inside it. Grouped by day, each day collapsible
  (today/yesterday open by default, older days start collapsed), searchable,
  click any row for the same full-detail modal pattern used elsewhere. The
  Circulation Desk's inline "Recent Activity" card was trimmed to the most
  recent 6 with a "View all" link to the new page, rather than removed —
  still useful as a quick glance without leaving the desk.
- **Patron-facing book detail modal** — `patron/Catalog.tsx`: clicking a
  book (grid card or table row — anywhere except the Request Loan button
  itself, which stops propagation) opens a read-only detail modal: larger
  cover, full description, ISBN/category, live availability, and the same
  Request Loan button/state logic embedded at the bottom so they can act
  right from the expanded view. Deliberately a separate, simpler modal from
  the librarian's Inventory management modal — patrons never see barcode/
  copy-management controls, by design (that's staff-only surface area).
- Updated `src/pages/guideContent.tsx` (in-app User Guide) to describe both
  of the above accurately — the guide pages are meant to reflect actual
  current behavior, so they got touched in the same pass as the features
  rather than left stale.

## Round 5 (workflow + realtime + deployment fixes)
- **New migration `0006_v3_2_operations.sql`** (0005 was getting unwieldy —
  this is a clean new file, run it after 0001-0005):
  - `renew_loan()` restricted to staff only (`is_staff()` check) — patron
    self-renewal is discontinued per the user's request; loans are entirely
    librarian-driven now (approve, return). Patrons return and re-request
    instead. The RPC still exists for potential future librarian-side
    renewal, just isn't called from any current UI.
  - `book_copies.withdrawn_at` timestamp added; `withdraw_copy()` sets it,
    new `restore_copy()` clears it — powers the Archive page's "when was
    this withdrawn" column and its restore action.
  - Realtime enabled via `alter publication supabase_realtime add table ...`
    for `reservations`, `loans`, `book_copies`, `notifications`,
    `circulation_events` — wrapped in exception-handling `do` blocks so
    re-running the migration doesn't error if a table's already added.
- **`src/hooks/useRealtimeTable.ts`** — small reusable hook wrapping
  `supabase.channel(...).on('postgres_changes', ...)`. Every page that
  needs live updates just passes its existing load function; no per-page
  channel boilerplate. Wired into: `librarian/Desk.tsx` (reservations,
  loans, circulation_events, book_copies-for-the-open-modal's-copy-list),
  `librarian/Inventory.tsx` (book_copies, book_titles),
  `librarian/Archive.tsx` (book_copies, book_titles), `patron/Catalog.tsx`
  (book_copies, reservations), `patron/Loans.tsx` (loans, reservations),
  `patron/Dashboard.tsx` (loans, notifications). Not wired into
  `Activity.tsx` or `admin/Users.tsx` — deliberately out of scope this
  round, easy to add the same way if asked later.
- **Loan Requests: in-modal barcode picker.** `librarian/Desk.tsx`'s
  reservation detail modal now shows a collapsible "Available copies" list
  (barcode, location, condition) for a pending request's title — click one
  to select it, or type a barcode manually. Approval moved entirely into
  the modal (the old inline per-row barcode-typing UI is gone); Reject
  stays available both inline on the row and inside the modal. Note in the
  guide content: in a real deployment the barcode would usually be read off
  the physical book, so this picker is mainly a testing/demo convenience.
- **Active Loans: Return button per row.** Calls `return_book()` with that
  row's already-known barcode directly — no re-entering it in the generic
  Return card, which still exists for the "book's at the desk, don't know
  which row" case.
- **Withdraw confirmation.** `librarian/Inventory.tsx` — withdrawing a copy
  now goes through `ConfirmDialog` with an explicit warning (irreversible-
  feeling language, though it's actually restorable via Archive) before
  calling `withdraw_copy()`. Availability count and the copy list both
  update immediately after (and live, for other sessions, via realtime).
- **New Archive page** (`librarian/Archive.tsx`, route `/librarian/archive`,
  added to `librarianNav`) — two tabs: Discontinued Titles and Withdrawn
  Copies, each with a Restore action (`restore_title()` / new
  `restore_copy()`). Only ever shows items with real loan history behind
  them, by construction — `delete_or_discontinue_title()` already hard-
  deletes anything with no history instead of archiving it, so there's
  nothing to filter here.
- **`public/_redirects`** added (`/*    /index.html   200`) — required for
  Netlify to serve the SPA correctly on any deep link/refresh (e.g.
  `/admin/dashboard`); without it, Netlify 404s on anything but the root
  path since there's no matching static file for client-side routes.
- **Guest/unauthenticated loan requests** — explicitly deferred by the user
  ("we'll implement that later"), not built. Worth noting for whoever picks
  this up: it's a real architectural change (reservations.patron_id is
  `not null references profiles(id)` throughout every RPC and RLS policy),
  not a small addition — would need either a nullable guest-contact-info
  path on reservations or a lightweight "claim this via a code" flow. Flag
  it for a real scoping conversation before touching it, don't just start
  coding if asked to "add" it later.

Remaining migration note: 0005 was edited again after the first pass (added
section 11 "loan linkage on reservations" and section 12 "role-scoped
activity visibility", both appended before the storage-bucket section).
Anyone running this fresh only needs to run 0005 once — it's the same file,
just fuller. Anyone who already ran an earlier copy of 0005 needs to re-run
it (idempotent, safe) to pick up the `loan_id` column and the new RLS policy.


## Things NOT to redo (already decided, with reasoning, in `README.md`)
- Device-based password reset was intentionally not built (insecure/
  impractical) — email reset + admin-generated copy-link both already work.
- WhatsApp/SMS invite delivery was discussed and intentionally not built
  (real cost + setup burden for a class project) — copy-link flow already
  sidesteps Supabase's email rate limit entirely.
- `delete_or_discontinue_title()` deliberately soft-deletes (discontinues)
  a title instead of hard-deleting when it has any loan history — this is
  correct behavior (preserves fine/loan records), not a bug.

## Where things are
Everything lives under the zip's root (originally `lms-updated/`, likely
renamed on re-zip). Migrations are numbered and idempotent — safe to re-run.
`supabase/RESET_ALL_DATA.sql` is a manual, run-it-yourself script (no
automated DB access exists or ever existed from the assistant side — it
cannot execute SQL against the user's live project, only generate it).

## Round 6 (condition editing verification + full visual refresh)
- **Book condition editing** — turned out to already be fully built earlier
  in this session (migration `0007_copy_condition.sql` +
  `Inventory.tsx`'s per-copy condition dropdown), just verified it end-to-end
  (RPC exists, staff-only, validates the condition value, only logs an
  activity event when it actually changes) rather than rebuilding it.
- **Visual refresh** — found that a large first pass (Carousel component,
  AnimatedCounter component, a fully rewritten Landing.tsx with a mesh
  gradient hero + floating book covers + mockup carousel + "How it works",
  a hash-based colorful BookCover redesign, and a `v3.3` section of new CSS
  utilities in `index.css`: `card-interactive`, `btn-glow`, `animate-float`,
  `animate-scale-in`, `animate-slide-in-left`, `animate-count-in`,
  `gradient-animated`, `mesh-bg`, `dot-indicator`) had already happened
  earlier in this session — but it was scoped ONLY to the landing page;
  none of the internal app had adopted any of it yet. Extended it there:
  - Fixed two small pre-existing issues while reviewing: a duplicated
    `hover:bg-[var(--primary-hover)]` class in Landing.tsx, and
    `React.ReactNode`/`React.CSSProperties` references without an explicit
    import (harmless due to `@types/react`'s global UMD namespace, but
    inconsistent with the rest of the codebase's explicit-import style) —
    fixed in `Landing.tsx` and `BookCover.tsx`.
  - `Card` component (`AppShell.tsx`) gained a `style` prop — needed for
    per-card `animationDelay` staggering; didn't exist before this round.
  - All three dashboards (`admin`, `librarian`, `patron`) now use
    `AnimatedCounter` for KPI numbers, `card-interactive` instead of the
    old ad-hoc `hover:border hover:-translate-y-0.5` per card, and a
    staggered `animate-fade-in-up` (delay = index × 60ms). Hero banners
    got a subtle decorative blurred-glow blob (`gradient-primary` +
    `overflow-hidden` + one absolutely-positioned blurred circle) — admin
    and librarian dashboards didn't have this before, only patron's did;
    now all three match.
  - Patron `Catalog.tsx` grid cards: `card-interactive` + staggered
    fade-in (capped at the first 12 items' worth of delay so a large
    catalog doesn't feel slow to finish animating in).
  - `btn-glow` applied selectively — Login's sign-in button, Catalog's
    Request Loan button (grid/detail-modal variant only, not the compact
    table-row variant), Inventory's "Add New Book Title". Deliberately
    NOT applied to every primary-colored button: `btn-glow`'s shadow color
    is hardcoded to the primary indigo (`rgba(79,70,229,0.5)`), so it was
    intentionally skipped on green `--success`-colored buttons (Approve &
    issue, Save Title) where it would've looked like a mismatched glow.
    Worth remembering if extending `btn-glow` further: check the button's
    base color first, or generalize the utility to accept a color variable
    before applying it broadly.
  - `Feedback.tsx`'s `EmptyState`: icon now gently floats
    (`animate-float`), whole component fades in.
  - `Modal.tsx` / `ConfirmDialog`: entrance changed from
    `animate-fade-in-up` to `animate-scale-in` for both the modal panel
    and the confirm dialog — a "pop" reads better for a modal than a
    vertical slide. Double-checked this doesn't reintroduce the earlier
    modal-centering bug (that was about `position:fixed` breaking inside a
    *transformed ancestor*; this new transform is on the panel itself, not
    an ancestor of anything `position:fixed`, so it's unrelated and safe).
- **Not yet touched with the new utilities**, if picking this up further:
  `librarian/Desk.tsx`, `librarian/Inventory.tsx`'s copy list,
  `librarian/Archive.tsx`, `admin/Users.tsx`, `Activity.tsx`,
  `patron/Loans.tsx`, `patron/Fines.tsx`, `Guide.tsx`, `Profile.tsx`,
  `Settings.tsx`. These are lower-traffic/more utilitarian screens where
  restraint is probably still right per "without making the experience
  overwhelming" — but `card-interactive` in particular would be a safe,
  consistent drop-in for any plain `Card` on those pages if asked to keep
  going, since it's just a nicer hover state, not a structural change.
