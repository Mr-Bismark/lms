# UNIVERSITY LMS — PREMIUM UI/UX TRANSFORMATION (v2)

*Revision notes: this version adds role-separation requirements (§8a),
replaces the password-display provisioning UI with an invite-link flow
(§13a), and requires a distinct, purpose-built dashboard per role (§11a).
Everything else from the original brief still applies — those sections are
carried over unchanged below.*

You are now acting as a **senior product designer, UX designer, and frontend engineer**.

The existing University LMS application has already been implemented. Your job is NOT to rebuild the application from scratch.

Your job is to transform the existing interface into a **stunning, polished, premium-quality university library product** with exceptional usability and visual hierarchy.

The application should feel like a real product designed by a professional product team — not like a generic AI-generated admin dashboard.

## 1. CRITICAL RULE

Preserve the existing application functionality.

Do NOT unnecessarily change:

* Supabase architecture
* database schema
* authentication
* authorization
* RLS
* API calls
* business logic
* routing
* existing working workflows

Do NOT replace the technology stack.

Your primary responsibility in this task is: **UI + UX + visual design + interaction quality + frontend presentation.**

If a visual improvement requires a small frontend structural change, that is acceptable. If a change could affect backend functionality or business logic, inspect it carefully before modifying it.

---

## 2. FIRST: AUDIT THE EXISTING APPLICATION

Before changing anything, inspect the entire project: structure, routes, layouts, components, pages, design system, Tailwind config, typography, colors, spacing, navigation, forms, tables, cards, modals, buttons, badges, loading/error/empty states, responsive behavior, dark mode, authentication screens.

Identify visual inconsistencies and duplicated styling. Do not immediately start rewriting files — build a mental model first, then implement systematically.

---

## 3. DESIGN GOAL

**Modern academic institution + premium SaaS product + excellent information architecture.**

Draw on the design principles of Linear, Stripe, Vercel, Notion, and modern university portals — never copy any product literally. Excellent typography, strong hierarchy, restrained color, precise spacing, subtle borders, precise alignment, clear navigation, purposeful motion, strong empty states, excellent tables, beautiful forms, intuitive interactions. Sophisticated rather than flashy.

---

## 4. AVOID GENERIC AI DASHBOARD DESIGN

No excessive gradients, colorful blobs, glassmorphism, shadows, oversized cards, decorative illustrations, unnecessary animation, excessive rounded corners, rainbow UI, giant headings everywhere, excessive purple, visual noise, fake decorative stats, unnecessary charts, or icon clutter.

Every visual element must have a purpose. Calm, intelligent, professional, trustworthy.

---

## 5. DESIGN SYSTEM

One coherent design language for the whole app: typography scale, spacing scale, border radius, shadows, borders, colors, icon sizing, button heights, input heights, table row heights, card padding, page spacing. Build reusable components — don't style every page in isolation.

---

## 6. TYPOGRAPHY

Clear hierarchy across page title, section heading, card heading, body, supporting text, labels, metadata, table text, nav text. Avoid unnecessarily huge text. Prioritize information density while staying comfortable to read.

---

## 7. COLOR SYSTEM

**Light mode** — Background `#F8FAFC` · Surface `#FFFFFF` · Primary text `#0F172A` · Secondary text `#475569` · Muted text `#64748B` · Primary `#4F46E5` · Success `#059669` · Warning `#D97706` · Danger `#DC2626`

**Dark mode** — Background `#090D16` · Surface `#111827` · Primary text `#F8FAFC` · Secondary `#CBD5E1` · Muted `#94A3B8` · Primary `#6366F1` · Success `#10B981` · Warning `#F59E0B` · Danger `#EF4444`

Most of the interface stays neutral. Reserve strong color for primary actions, status, important indicators, selected states, alerts.

---

## 8. LANDING PAGE

Immediately communicate "this is a professional university library platform." Elegant navigation, strong hero, concise value proposition, clear primary CTA (**Sign In**), subtle academic/library visual identity, trustworthy institutional presentation, polished footer. No sign-up CTA anywhere — this system is invite-only (see §8a and §13a).

---

## 8a. ROLE SEPARATION IS A DESIGN REQUIREMENT, NOT JUST A BACKEND RULE — *(new)*

The product has three genuinely different jobs, not one dashboard with permission levels bolted on:

- **Admin** manages *people* and *system-wide configuration*: the user directory, provisioning, circulation policies, and system-wide analytics. Admin does **not** catalog books, does **not** check books in/out, and the admin nav must contain **no link** to the Circulation Desk or Inventory screens. If an admin manually navigates to those URLs, they should be redirected back to their own dashboard — design that redirect state too (a brief, calm "this isn't part of your role" moment, not an error page).
- **Librarian** runs the floor: cataloging, circulation (checkout/return), and now also has their **own operational dashboard** (see §11a) — this did not exist in the first pass and must be designed as a first-class screen, not an afterthought bolted onto the Circulation Desk.
- **Patron** discovers and borrows books. Already specified in §16.

Each role's sidebar nav should only ever list what that role actually does. A shared "everything" nav that just hides items conditionally reads as a permissions afterthought, not a designed experience — design three genuinely distinct navigation sets.

---

## 9. AUTHENTICATION EXPERIENCE

Redesign login, forgot-password, and set/reset-password as one coherent flow, all feeling like the same product:

- **Login** — layout, typography, input styling, focus states, error messages, password visibility toggle, loading/button states, responsive layout. Include a visible, low-emphasis "Forgot password?" link.
- **Forgot password** — a single email field, calm confirmation state that does not reveal whether the email exists ("if an account exists, a link is on its way").
- **Set/reset password** — reached from an invite or recovery link; a focused single-purpose screen (new password + confirm, strength/length hint, clear primary action) that ends by dropping the user straight into their role's dashboard, not back at login.

Avoid unnecessary decorative elements that distract from signing in.

---

## 10. APPLICATION SHELL

Desktop: persistent sidebar, clean nav hierarchy scoped per-role (§8a), clear active route, user/profile area, theme switcher, sign out, responsive collapse behavior. Main content: comfortable margins, consistent width, clear page header, predictable vertical rhythm. The sidebar should feel like a professional SaaS app — not dominate the screen.

---

## 11. ADMIN DASHBOARD

The visual centerpiece for the admin's world specifically — people and configuration, not circulation. Header/welcome → KPI overview (Total Registered Users, Catalog Titles [view-only], Active Loans [view-only], Pending Fine Revenue) → quick actions scoped to admin's own responsibilities (User Directory, Provisioning, Analytics, Circulation Policies — **not** Inventory or Circulation Desk) → recent activity → useful analytics. Compact, informative, visually consistent KPI cards. Subtle borders, restrained elevation. Understandable within seconds.

---

## 11a. LIBRARIAN DASHBOARD — *(new, required)*

Design a dedicated operational home for librarians, distinct from both the admin dashboard and the Circulation Desk workflow screen:

- Welcome header, librarian's name.
- KPIs sized for a working shift, not a monthly report: **Checked Out Today**, **Returned Today**, **Overdue Loans**, **Copies Available**.
- Two prominent quick-action cards: **Circulation Desk** and **Inventory** — this is the librarian's front door to their actual daily tools.
- A compact recent-activity feed (last handful of circulation events), so a librarian starting a shift can see what happened before they arrived.

This should be the landing page after login for the librarian role — not the Circulation Desk directly. The Desk is a task screen you navigate *into*; the Dashboard is home.

---

## 12. USER DIRECTORY

Professional enterprise data-management interface. Search, filtering, table density, column alignment, badges, row hover, pagination, actions, empty/loading states. Include a per-row **password-reset action** (§13a) alongside the existing role-change control — style it as a low-emphasis inline action (icon + label), not a prominent button, since it's an occasional admin task. Exceptionally readable tables; sensible responsive transformation on mobile rather than raw overflow.

---

## 13. USER PROVISIONING — layout only; see §13a for the interaction model change

Separate the experience clearly into **Single User** and **Batch Import**. Clear form sections, helpful labels, inline validation, sensible field grouping, clear primary/secondary actions, preview states, import progress, success feedback, error feedback. CSV import should feel like a polished workflow, not a raw file input.

---

## 13a. NO PASSWORDS ARE EVER GENERATED, SHOWN, OR TYPED BY AN ADMIN — *(revised)*

The original brief's success state showed a generated temporary password for the admin to relay. **Redesign this interaction entirely:**

- On successful single-user invite, the success card shows: a confirmation that an invitation was created, and a **copyable one-time invite link** (monospace, truncated with a copy icon) — never a password field. Microcopy should make clear the *user* sets their own password when they open the link, and that the link works even if outgoing email is slow or unavailable (it does not depend on email delivery — see the engineering brief for why).
- On batch CSV import, the per-row result list shows a "copy link" action per successful row instead of a password, plus a bulk "Export links CSV" action for handing a whole cohort's links to campus IT or printing them for orientation day.
- Design a friendly error state for "this email is already registered" (409) distinct from a generic failure — it's a common, non-alarming case (re-inviting someone, a CSV with a duplicate), not a system error.
- The User Directory's per-user **"Reset link"** action (§12) follows the identical copy-a-link pattern — no password ever appears in the admin's UI, full stop.

---

## 14. LIBRARIAN CIRCULATION DESK

Operational screen, prioritize speed for a librarian using it repeatedly through the day. CHECKOUT and RETURN should be immediately obvious and strongly visually separated. Prominent search/input areas, clear status, due-date info, patron info, book info, fine info, confirmation feedback, recent activity. Minimize clicks. This screen is reached *from* the librarian dashboard (§11a), not the landing spot itself.

---

## 15. BOOK INVENTORY

Search, filter, add/edit books, manage copies, view availability. Grid/table switching where appropriate. Polished, information-rich book cards without becoming oversized: title, author, ISBN, copy count, availability, status. Strong metadata hierarchy. Librarian-only (§8a) — do not surface this in the admin nav.

---

## 16. PATRON EXPERIENCE

NOT a reduced admin dashboard — a distinct experience built around the student. Prioritize discovering books, searching, availability, reservations, current loans, due dates, fines, history, profile. Visually engaging catalog; pleasant discovery. Book detail pages clearly communicate title, author, description, availability, copies, reservation action, metadata. Primary actions always obvious.

---

## 17–33. FORMS, BUTTONS, MODALS, MICROINTERACTIONS, LOADING/EMPTY/ERROR STATES, DARK MODE, RESPONSIVE, ACCESSIBILITY, ICONS, DATA VIZ, CONSISTENCY AUDIT, DO-NOT-BREAK-FUNCTIONALITY

*(Carried over unchanged from the original brief — consistent input/button/modal styling with full state coverage, subtle purposeful motion, skeleton loaders, three-part empty states (what/why/what-next), human-friendly error messages that never leak raw Supabase/SQL errors, intentionally-designed dark mode rather than an inversion, mobile-first responsive adaptation, full accessibility pass, one consistent icon system, restrained purposeful charts, and a final global consistency audit. Re-apply all of these to the newly-added Librarian Dashboard, the invite-link provisioning states, and the forgot/reset password screens, since those are new surfaces this revision introduces.)*

---

## 34. WORK IN PHASES

PHASE 1 Design system + global styles → PHASE 2 Application shell + **per-role navigation** (§8a) → PHASE 3 Landing page + full auth flow including forgot/reset password (§9) → PHASE 4 Admin experience (people + config only, §11) → PHASE 5 Librarian experience (**including the new dashboard**, §11a, §14, §15) → PHASE 6 Patron experience → PHASE 7 Responsive → PHASE 8 Dark mode → PHASE 9 Loading/empty/error states → PHASE 10 Microinteractions and final polish.

After each phase: inspect, run checks, fix regressions, continue.

---

## 35. FINAL QUALITY BAR

Ask: would a university administration team believe this was professionally designed? Would a student immediately understand the patron interface? Would a librarian using the Circulation Desk repeatedly through a shift find it efficient? Does every screen belong to the same product? Is the admin dashboard genuinely free of anything a librarian would do, and vice versa? Does the invite-link provisioning flow feel more trustworthy than a shown password would have — not just different?

Push until the answer to all of these is yes.
