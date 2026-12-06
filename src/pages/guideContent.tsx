import type { LucideIcon } from 'lucide-react'
import {
  LayoutDashboard, UserPlus, Users, BarChart3, Settings, UserCircle,
  BookMarked, Library, Activity, BookOpen, Receipt,
} from 'lucide-react'

export interface GuideStep {
  step: string
  detail: string
}

export interface GuideSection {
  icon: LucideIcon
  title: string
  intro: string
  steps?: GuideStep[]
  notes?: string[]
}

export const adminGuide: GuideSection[] = [
  {
    icon: LayoutDashboard,
    title: 'Dashboard',
    intro: 'Your landing page after signing in — a system-wide snapshot.',
    notes: [
      'Total Registered Users, Catalog Titles, Active Loans, and Pending Fine Revenue are all clickable — each opens the page where you can act on that number (e.g. clicking Users opens the User Directory).',
      'These figures are live counts from the database, not cached — refresh the page any time for the current state.',
    ],
  },
  {
    icon: UserPlus,
    title: 'Provisioning Center — creating accounts',
    intro: 'This is the only way accounts get created — there is no public sign-up page, by design.',
    steps: [
      { step: 'Create a single user', detail: 'Fill in Full Name, Email, Role (Admin/Librarian/Patron), and Index/Staff ID, then submit. This calls the admin-invite edge function using the service role — it never asks the person for a password. Instead you get back a one-time link.' },
      { step: 'Copy and share the link', detail: 'After creation, a "copy link" button appears. Send that link to the person however you like (WhatsApp, email, in person) — opening it lets them set their own password and signs them straight in. No email is sent by the system itself, so there\'s no Supabase email-rate-limit to worry about.' },
      { step: 'Batch import via CSV', detail: 'Upload a CSV with columns full_name, index_number, email, role. Each row is validated before creation — duplicate emails or duplicate index numbers within the file (or against existing accounts) are flagged and skipped, everything else is created. You get a per-row summary (created vs. failed, with the reason) and a downloadable link list at the end.' },
    ],
    notes: ['If account creation fails with "failed to send a request to the Edge Function", the admin-invite function itself likely hasn\'t been deployed to this Supabase project yet (a one-time server setup step) — it isn\'t something wrong with what you typed.'],
  },
  {
    icon: Users,
    title: 'User Directory',
    intro: 'Every account in the system, searchable, with full management controls.',
    steps: [
      { step: 'Search & filter', detail: 'Search matches name or email; the role dropdown filters to just Admins, Librarians, or Patrons.' },
      { step: 'Click a name or the eye icon', detail: 'Opens a detail modal. For patrons, it shows their outstanding fines and their 8 most recent loans with return status. For librarians and admins, it instead shows their own recent staff activity (approvals, rejections, checkouts, catalog changes) — they don\'t borrow books, so a loan history wouldn\'t make sense for them.' },
      { step: 'Change a role', detail: 'The role dropdown in the table updates it immediately — no confirmation step, so double-check before selecting. You cannot change your own role from here (it\'s disabled on your own row) to prevent accidentally locking yourself out of admin access.' },
      { step: '"Reset" link', detail: 'Generates a one-time password-reset link for that person and copies it to your clipboard, the same way the invite link works — nothing is emailed, so paste it to them however is convenient.' },
      { step: 'Suspend / Reactivate', detail: 'The ban icon suspends a user after a confirmation dialog — they are signed out immediately, even mid-session, and cannot sign back in until reactivated (the checkmark icon, also with confirmation). You cannot suspend your own account.' },
      { step: 'Delete', detail: 'The trash icon permanently deletes the login and profile after a confirmation dialog. Their historical loan and fine records are kept for the library\'s records (deletion never touches those tables) — only their account access is removed. This cannot be undone.' },
    ],
  },
  {
    icon: BarChart3,
    title: 'Analytics',
    intro: 'Charts on circulation trends, catalog composition, and fine activity — read-only, for monitoring the health of the library at a glance.',
  },
  {
    icon: Activity,
    title: 'Activity',
    intro: 'The full system-wide action log — you\'re the only role that sees everything, including user provisioning, suspensions, and deletions, on top of the day-to-day library events librarians see.',
    steps: [
      { step: 'Grouped by day', detail: 'Each day is its own collapsible section — click the header to expand or collapse it. Today\'s and yesterday\'s activity start expanded, older days start collapsed.' },
      { step: 'Search', detail: 'Filters by the action type or the person\'s name.' },
      { step: 'Full detail', detail: 'Click any entry for who did it, exactly when, and any extra detail (like a barcode or a reason).' },
    ],
  },
  {
    icon: Settings,
    title: 'Settings',
    intro: 'Library-wide rules, in effect for every checkout and every loan request the moment you save them.',
    steps: [
      { step: 'Maintenance mode', detail: 'The toggle at the top. When on, every librarian and patron sees a plain "under maintenance" screen instead of the app — you (as admin) are never locked out, so you can always turn it back off. Useful while you\'re making bulk changes you don\'t want people interacting with mid-way.' },
      { step: 'Loan period (days)', detail: 'How many days a patron keeps a book before it\'s counted overdue. Applies to every new checkout/approval from the moment you save it — doesn\'t retroactively change loans already in progress.' },
      { step: 'Max active loans per patron', detail: 'The total number of books (any titles combined) a patron may have checked out at once.' },
      { step: 'Max copies of one title per patron', detail: 'How many copies of the SAME book one patron can hold or have requested at once — this is what disables the Request Loan / Issue Book button once someone hits their limit on a specific title.' },
      { step: 'Fine per day overdue', detail: 'The amount (GHS) added to a loan\'s fine for each day it\'s returned late, calculated automatically when the book is checked back in.' },
    ],
    notes: ['Each field has its own Save button — changing a number doesn\'t take effect until you click save on that row.'],
  },
  {
    icon: UserCircle,
    title: 'Your Profile',
    intro: 'Click your avatar or name (sidebar, or the small avatar in the top-right of the header) to reach your own profile.',
    steps: [
      { step: 'Profile picture', detail: 'Click "Change picture", pick a JPG or PNG under 3MB. It uploads immediately and updates everywhere your avatar shows (sidebar, User Directory, header).' },
      { step: 'Account details', detail: 'Full name is editable; email and Staff ID are fixed (shown greyed-out) since they\'re tied to your login.' },
      { step: 'Change password', detail: 'Requires your current password first (re-verified before the change goes through, so an unlocked/open session alone can\'t be used to lock out the real account owner) plus the new password twice.' },
    ],
  },
]

export const librarianGuide: GuideSection[] = [
  {
    icon: LayoutDashboard,
    title: 'Dashboard',
    intro: 'Today\'s circulation activity at a glance.',
    notes: [
      'Checked Out Today, Returned Today, and Overdue Loans all link to the Circulation Desk. Copies Available links to Inventory.',
    ],
  },
  {
    icon: BookMarked,
    title: 'Circulation Desk — Checkout & Return',
    intro: 'Where you process a physical book leaving or coming back to the library.',
    steps: [
      { step: 'Checkout', detail: 'Search for the patron by name, email, or index number (results appear as you type), select them, then type or scan the book\'s copy barcode and click Issue Book. This fails with a clear message if the patron has hit their active-loan limit, already holds the maximum copies of that specific title, or the barcode isn\'t marked available.' },
      { step: 'Return', detail: 'Type or scan the barcode and click Process Return. If the book is overdue, a fine is calculated automatically (days late × the fine-per-day setting) and shown to you immediately, and the copy becomes available again for the next patron.' },
    ],
  },
  {
    icon: Activity,
    title: 'Circulation Desk — Loan Requests',
    intro: 'When a patron clicks "Request Loan" in the catalog, it lands here as a pending request — nothing is issued automatically.',
    steps: [
      { step: 'Review a request', detail: 'Click anywhere on a request row (or its Approve button) to open its full detail: patron name, email, the title requested, and when. Use the Pending / Approved / Rejected / All tabs, or the search box, to find a specific one.' },
      { step: 'Choose a copy', detail: 'For a pending request, the modal shows a collapsible "Available copies" list — every currently-available physical copy of that title, with barcode, shelf location, and condition. Click one to select it (you can also type a barcode manually below the list if you know one that isn\'t showing, e.g. it was just returned). In a real deployment the barcode is usually printed on the book itself, so you\'d normally scan or read it directly off the copy in hand — this list is here mainly for testing/demo convenience, where you don\'t have physical books to check.' },
      { step: 'Approve & issue', detail: 'With a copy selected, click "Approve & issue." This is the moment the copy actually gets assigned and the loan is created — the request becomes an active loan with that copy\'s due date.' },
      { step: 'Reject', detail: 'Click Reject (from the row, or inside the modal) — no copy is touched, the request just closes as rejected. Use this when you can\'t or won\'t fulfill it (e.g. no copies actually available despite the catalog count, policy reasons, etc).' },
      { step: 'After approval', detail: 'Reopen an approved request\'s detail view any time — it now also shows the barcode of the copy that was issued and its due date, so you can quickly find it again when the patron returns it.' },
    ],
    notes: ['Patrons can cancel their own pending request from their side — if one disappears from your Pending tab before you acted on it, that\'s why; check the Rejected/All tabs, cancelled ones show under All.'],
  },
  {
    icon: BookMarked,
    title: 'Circulation Desk — Active Loans & Reminders',
    intro: 'Every currently-unreturned loan in the system (from checkouts and from approved requests alike), sorted by soonest due date.',
    steps: [
      { step: 'Find a loan', detail: 'Search by title, patron name, or barcode.' },
      { step: 'Return', detail: 'Click Return right on that row to process the return immediately — since a loan is always linked to exactly one physical copy, its barcode is already known, so you don\'t need to re-type it into the Return card above. That card is still there for when a book arrives at the desk and you don\'t know (or don\'t want to look up) which row it belongs to — just scan or type its barcode directly.' },
      { step: 'Send a reminder', detail: 'Click Remind on any row to send the patron an in-app notification about that loan\'s due date — they\'ll see it on their dashboard next time they sign in. Useful for anything overdue or due soon (rows past their due date are marked "overdue" in red).' },
    ],
  },
  {
    icon: Activity,
    title: 'Circulation Desk — Recent Activity, and the full Activity page',
    intro: 'The Circulation Desk shows your 6 most recent actions inline. Click "View all" (or the Activity item in the sidebar) for the full history.',
    steps: [
      { step: 'See full detail', detail: 'Click any entry to open a modal showing exactly who performed it and when, plus any extra detail (like which barcode was involved).' },
      { step: 'The dedicated Activity page', detail: 'Grouped by day (Today, Yesterday, then by date), with each day collapsible — click a day\'s header to expand or collapse it. Search by action or person\'s name. You only see activity relevant to day-to-day library work — checkouts, returns, approvals/rejections, copy and title changes, reminders sent. Account-management events (inviting, suspending, or deleting a user) are admin-only and won\'t appear here, even on this page.' },
    ],
  },
  {
    icon: Library,
    title: 'Inventory — Adding a title',
    intro: 'Click "Add New Book Title" to open the form.',
    steps: [
      { step: 'Title & Author', detail: 'Required. These are what patrons search by.' },
      { step: 'ISBN & Category', detail: 'Optional but recommended — Category is what groups titles in Analytics and helps patrons browse.' },
      { step: 'Description', detail: 'Optional, but worth filling in: it stays visible to patrons even when a title has zero available copies (see below), so it\'s often the only thing they can judge the book by while waiting.' },
      { step: 'Save Title', detail: 'Creates the catalog entry — but with zero physical copies. You still need to add at least one copy (next section) before anyone can borrow it.' },
    ],
  },
  {
    icon: Library,
    title: 'Inventory — Managing copies of a title',
    intro: 'Click anywhere on a book\'s card to open its detail modal — this is where physical copies are managed.',
    steps: [
      { step: 'Add copies', detail: 'Type one barcode per line in the text box (or paste several at once) for bulk restocking, optionally set a shelf/location and condition, then click Add. Every barcode must be unique.' },
      { step: 'Update a copy\'s condition', detail: 'Click the condition label next to any copy (New / Good / Worn / Damaged) to change it from a dropdown — useful for logging wear over time without needing to withdraw the copy. Color-coded: green for new, amber for worn, red for damaged.' },
      { step: 'Withdraw a copy', detail: 'Each copy in the list shows its barcode, location, condition, and status. Click the ban icon next to any Available copy to withdraw it (for damage, loss, etc.) — this is disabled for copies that are currently checked out or reserved; they must be returned first. You\'ll be asked to confirm, since it takes effect immediately: the copy count drops right away and it disappears from the available-copies picker librarians see when approving requests.' },
      { step: 'Delete or discontinue the whole title', detail: 'At the bottom of the modal. If this title has never been loaned, it\'s deleted permanently. If it has any loan history, it\'s "discontinued" instead — hidden from the patron catalog with its remaining copies withdrawn, but every past loan and fine record tied to it is kept intact. You\'ll see which one happened in the confirmation message.' },
      { step: 'Restore', detail: 'A discontinued title can be brought back any time from the same modal (toggle "Show discontinued" in the Inventory filters to find it again first), or from the Archive page.' },
    ],
    notes: ['A book with zero available copies shows a greyed-out cover in both Inventory and the patron Catalog — its description and details are still visible, only borrowing is blocked until a copy is available again.'],
  },
  {
    icon: Library,
    title: 'Archive',
    intro: 'Discontinued titles and withdrawn copies live here — anything shown has real loan history behind it, which is exactly why it was discontinued/withdrawn instead of deleted outright (items with no history at all are removed completely, not archived).',
    steps: [
      { step: 'Discontinued Titles tab', detail: 'Every title you\'ve discontinued, with a Restore button to bring it back to the active catalog.' },
      { step: 'Withdrawn Copies tab', detail: 'Every individual copy you\'ve withdrawn, with its barcode, condition, and when it was withdrawn — also restorable back to available.' },
    ],
  },
  {
    icon: UserCircle,
    title: 'Your Profile',
    intro: 'Same as every role — picture, name, and password, reachable from your avatar in the sidebar or header.',
  },
]

export const patronGuide: GuideSection[] = [
  {
    icon: LayoutDashboard,
    title: 'Dashboard',
    intro: 'Your loans and fines at a glance the moment you sign in.',
    steps: [
      { step: 'Active Loans stat', detail: 'Click it to jump straight to My Loans.' },
      { step: 'Outstanding Fines stat', detail: 'Green when you owe nothing, red when you do — click it to open the Fines page. Shows red only once a real overdue fine exists, never just because you have an active loan.' },
      { step: 'Notifications', detail: 'Return reminders a librarian sends you show up here as dismissable cards. Dismissing one just marks it read — it doesn\'t affect your actual loan.' },
    ],
  },
  {
    icon: BookOpen,
    title: 'Catalog',
    intro: 'Browse every title the library has that isn\'t discontinued.',
    steps: [
      { step: 'Search', detail: 'Matches title or author as you type.' },
      { step: 'Grid / Table view', detail: 'Toggle in the top-right — grid shows covers, table is denser for scanning many titles at once. Your choice is remembered next time you visit.' },
      { step: 'View full details', detail: 'Click anywhere on a book (its cover, title, or row) to open a larger detail view — full description, ISBN, category, and current availability. You can also Request Loan directly from there.' },
      { step: 'Request Loan', detail: 'Click it on any title with available copies (from the catalog card, table row, or the detail view). It briefly shows a spinner while the request is sent, then a green "Requested!" confirmation — the request goes to library staff for approval, nothing is issued to you automatically.' },
      { step: 'When the button is disabled', detail: 'Either the title has zero available copies right now ("Unavailable" — its cover also greys out, but you can still read its description), or you\'ve already reached the maximum number of copies of that specific title you\'re allowed to hold/request at once ("Limit reached" — hover the button to see your exact limit).' },
    ],
  },
  {
    icon: BookMarked,
    title: 'My Loans',
    intro: 'Three tabs covering the full lifecycle of a request.',
    steps: [
      { step: 'Pending Requests', detail: 'Requests awaiting a librarian\'s decision. You can Cancel any of these yourself at any time before it\'s decided — useful if you requested by mistake or changed your mind.' },
      { step: 'Active Loans', detail: 'Books currently checked out to you, with due dates and any fine already accrued shown inline. There\'s no self-service renewal — loans are managed entirely by library staff, since this system doesn\'t handle fine payments. Return the book at the desk, then request it again from the Catalog if you still need it.' },
      { step: 'History', detail: 'Everything closed out — returned loans, and requests that were approved, rejected, cancelled, or expired — newest first.' },
    ],
  },
  {
    icon: Receipt,
    title: 'Fines',
    intro: 'A running total and a line-by-line breakdown of every fine on your account, paid and unpaid. The total is green when you owe nothing and only turns red once you actually have an unpaid balance.',
  },
  {
    icon: UserCircle,
    title: 'Your Profile',
    intro: 'Picture, name, and password — reachable from your avatar in the sidebar or the header.',
  },
]
