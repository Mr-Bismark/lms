import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  BookMarked,
  Undo2,
  Activity,
  Search,
  CalendarClock,
  Check,
  Loader2,
  BellRing,
  Clock,
  BarcodeIcon,
  ArrowRight,
  ChevronDown,
} from 'lucide-react'
import { AppShell, Card, Avatar } from '../../components/AppShell'
import { EmptyState } from '../../components/Feedback'
import { Modal } from '../../components/Modal'
import { supabase } from '../../lib/supabase'
import { useToast } from '../../context/ToastContext'
import { useRealtimeTable } from '../../hooks/useRealtimeTable'
import { librarianNav } from './nav'
import { eventLabel, describeEventMetadata } from '../../lib/activity'
import type { Profile } from '../../types'

interface ReservationRow {
  id: string
  created_at: string
  status: 'pending' | 'fulfilled' | 'cancelled' | 'rejected' | 'expired'
  loan_id: string | null
  title_id: string
  profiles: { full_name: string; email: string } | null
  book_titles: { title: string; author: string } | null
  loans: { due_at: string; checked_out_at: string; book_copies: { barcode: string } | null } | null
}

interface EventRow {
  id: string
  event_type: string
  created_at: string
  metadata: Record<string, unknown>
  actor_id: string | null
  profiles: { full_name: string } | null
}

interface ActiveLoanRow {
  id: string
  due_at: string
  patron_id: string
  profiles: { full_name: string } | null
  book_copies: { barcode: string; book_titles: { title: string } | null } | null
}

interface CopyOption {
  id: string
  barcode: string
  location: string | null
  condition: string
}

type ReqTab = 'pending' | 'fulfilled' | 'rejected' | 'all'

export default function Desk() {
  const { push } = useToast()
  const [patronQuery, setPatronQuery] = useState('')
  const [patronResults, setPatronResults] = useState<Profile[]>([])
  const [selectedPatron, setSelectedPatron] = useState<Profile | null>(null)
  const [checkoutBarcode, setCheckoutBarcode] = useState('')
  const [returnBarcode, setReturnBarcode] = useState('')
  const [checkingOut, setCheckingOut] = useState(false)
  const [returning, setReturning] = useState(false)
  const [returningLoanId, setReturningLoanId] = useState<string | null>(null)
  const [events, setEvents] = useState<EventRow[]>([])
  const [activeEvent, setActiveEvent] = useState<EventRow | null>(null)

  const [reservations, setReservations] = useState<ReservationRow[]>([])
  const [reqSearch, setReqSearch] = useState('')
  const [reqTab, setReqTab] = useState<ReqTab>('pending')
  const [actingId, setActingId] = useState<string | null>(null)
  const [activeReservation, setActiveReservation] = useState<ReservationRow | null>(null)

  const [availableCopies, setAvailableCopies] = useState<CopyOption[]>([])
  const [copiesLoading, setCopiesLoading] = useState(false)
  const [copiesCollapsed, setCopiesCollapsed] = useState(false)
  const [selectedBarcode, setSelectedBarcode] = useState('')

  const [activeLoans, setActiveLoans] = useState<ActiveLoanRow[]>([])
  const [loanSearch, setLoanSearch] = useState('')
  const [remindingId, setRemindingId] = useState<string | null>(null)

  const loadEvents = async () => {
    const { data, error } = await supabase
      .from('circulation_events')
      .select('id, event_type, created_at, metadata, actor_id, profiles(full_name)')
      .order('created_at', { ascending: false })
      .limit(6)
    if (error) {
      push('error', `Could not load recent activity: ${error.message}`)
      return
    }
    setEvents((data as unknown as EventRow[]) ?? [])
  }

  const loadReservations = async () => {
    const { data, error } = await supabase
      .from('reservations')
      .select(
        'id, created_at, status, loan_id, title_id, profiles(full_name, email), book_titles(title, author), loans(due_at, checked_out_at, book_copies(barcode))'
      )
      .order('created_at', { ascending: false })
      .limit(200)
    if (error) {
      push('error', `Could not load loan requests: ${error.message}`)
      return
    }
    setReservations((data as unknown as ReservationRow[]) ?? [])
  }

  const loadActiveLoans = async () => {
    // `loans` has two foreign keys into `profiles` (patron_id and
    // issued_by), so a bare `profiles(full_name)` embed is ambiguous to
    // PostgREST — it errors instead of returning data, which silently
    // emptied this whole section. Naming the FK explicitly resolves it.
    const { data, error } = await supabase
      .from('loans')
      .select('id, due_at, patron_id, profiles!loans_patron_id_fkey(full_name), book_copies(barcode, book_titles(title))')
      .is('returned_at', null)
      .order('due_at', { ascending: true })
      .limit(100)
    if (error) {
      push('error', `Could not load active loans: ${error.message}`)
      return
    }
    setActiveLoans((data as unknown as ActiveLoanRow[]) ?? [])
  }

  useEffect(() => {
    loadEvents()
    loadReservations()
    loadActiveLoans()
  }, [])

  // Live updates: any librarian/patron action anywhere (another librarian's
  // tab, a patron requesting/cancelling, a return elsewhere) refreshes this
  // page automatically instead of needing a manual reload.
  useRealtimeTable('reservations', loadReservations)
  useRealtimeTable('loans', loadActiveLoans)
  useRealtimeTable('circulation_events', loadEvents)
  useRealtimeTable('book_copies', () => {
    if (activeReservation?.status === 'pending') loadAvailableCopies(activeReservation.title_id)
  })

  const loadAvailableCopies = async (titleId: string) => {
    setCopiesLoading(true)
    const { data, error } = await supabase
      .from('book_copies')
      .select('id, barcode, location, condition')
      .eq('title_id', titleId)
      .eq('status', 'available')
      .order('barcode')
    setCopiesLoading(false)
    if (error) {
      push('error', `Could not load available copies: ${error.message}`)
      return
    }
    setAvailableCopies((data as CopyOption[]) ?? [])
  }

  const openReservation = (r: ReservationRow) => {
    setActiveReservation(r)
    setSelectedBarcode('')
    setCopiesCollapsed(false)
    if (r.status === 'pending') loadAvailableCopies(r.title_id)
    else setAvailableCopies([])
  }

  const approve = async (reservationId: string) => {
    if (!selectedBarcode) {
      push('error', 'Choose an available copy first')
      return
    }
    setActingId(reservationId)
    const { error } = await supabase.rpc('approve_reservation', { p_reservation_id: reservationId, p_barcode: selectedBarcode })
    setActingId(null)
    if (error) push('error', error.message)
    else {
      push('success', 'Loan request approved and issued')
      setActiveReservation(null)
      loadReservations()
      loadEvents()
      loadActiveLoans()
    }
  }

  const reject = async (reservationId: string) => {
    setActingId(reservationId)
    const { error } = await supabase.rpc('reject_reservation', { p_reservation_id: reservationId, p_reason: null })
    setActingId(null)
    if (error) push('error', error.message)
    else {
      push('info', 'Loan request rejected')
      setActiveReservation(null)
      loadReservations()
      loadEvents()
    }
  }

  useEffect(() => {
    if (!patronQuery) {
      setPatronResults([])
      return
    }
    const t = setTimeout(async () => {
      const { data } = await supabase
        .from('profiles')
        .select('*')
        .eq('role', 'patron')
        .or(`full_name.ilike.%${patronQuery}%,email.ilike.%${patronQuery}%,index_number.ilike.%${patronQuery}%`)
        .limit(5)
      setPatronResults((data as Profile[]) ?? [])
    }, 300)
    return () => clearTimeout(t)
  }, [patronQuery])

  const handleCheckout = async () => {
    if (!selectedPatron) {
      push('error', 'Select a patron first')
      return
    }
    if (!checkoutBarcode) {
      push('error', 'Enter a book barcode')
      return
    }
    setCheckingOut(true)
    const { error } = await supabase.rpc('checkout_book', {
      p_barcode: checkoutBarcode,
      p_patron_id: selectedPatron.id,
      p_days: null,
    })
    setCheckingOut(false)
    if (error) push('error', error.message)
    else {
      push('success', `Checked out ${checkoutBarcode} to ${selectedPatron.full_name}`)
      setCheckoutBarcode('')
      setSelectedPatron(null)
      loadEvents()
      loadActiveLoans()
    }
  }

  const handleReturn = async () => {
    if (!returnBarcode) {
      push('error', 'Enter a book barcode')
      return
    }
    setReturning(true)
    const { data, error } = await supabase.rpc('return_book', { p_barcode: returnBarcode })
    setReturning(false)
    if (error) push('error', error.message)
    else {
      const fine = data?.fine_amount ?? 0
      push('success', fine > 0 ? `Returned. Fine due: GHS ${fine}` : 'Returned. No fine due.')
      setReturnBarcode('')
      loadEvents()
      loadActiveLoans()
    }
  }

  // Return directly from an Active Loans row — the loan already knows its
  // own copy's barcode, so there's no need to re-type it into the Return
  // card above (that card is still there for the "book just walked up to
  // the desk and I don't know which row it is" case).
  const handleReturnFromRow = async (loan: ActiveLoanRow) => {
    const barcode = loan.book_copies?.barcode
    if (!barcode) return
    setReturningLoanId(loan.id)
    const { data, error } = await supabase.rpc('return_book', { p_barcode: barcode })
    setReturningLoanId(null)
    if (error) push('error', error.message)
    else {
      const fine = data?.fine_amount ?? 0
      push('success', fine > 0 ? `Returned. Fine due: GHS ${fine}` : 'Returned. No fine due.')
      loadEvents()
      loadActiveLoans()
    }
  }

  const sendReminder = async (loanId: string) => {
    setRemindingId(loanId)
    const { error } = await supabase.rpc('send_return_reminder', { p_loan_id: loanId })
    setRemindingId(null)
    if (error) push('error', error.message)
    else {
      push('success', 'Return reminder sent')
      loadEvents()
    }
  }

  const eventIcon = (type: string) => (type === 'checkout' ? BookMarked : type === 'return' ? Undo2 : Activity)
  const eventColor = (type: string) =>
    type === 'checkout' ? 'text-[var(--primary)] bg-[var(--primary-soft)]' : type === 'return' ? 'text-[var(--success)] bg-[var(--success-soft)]' : 'text-[var(--text-muted)] bg-[var(--surface-2)]'

  const filteredReservations = reservations
    .filter((r) => reqTab === 'all' || r.status === reqTab)
    .filter(
      (r) =>
        !reqSearch ||
        r.book_titles?.title?.toLowerCase().includes(reqSearch.toLowerCase()) ||
        r.profiles?.full_name?.toLowerCase().includes(reqSearch.toLowerCase())
    )

  const filteredLoans = activeLoans.filter(
    (l) =>
      !loanSearch ||
      l.book_copies?.book_titles?.title?.toLowerCase().includes(loanSearch.toLowerCase()) ||
      l.profiles?.full_name?.toLowerCase().includes(loanSearch.toLowerCase()) ||
      l.book_copies?.barcode?.toLowerCase().includes(loanSearch.toLowerCase())
  )

  const reqStatusStyle: Record<string, string> = {
    pending: 'bg-[var(--warning-soft)] text-[var(--warning)]',
    fulfilled: 'bg-[var(--success-soft)] text-[var(--success)]',
    rejected: 'bg-[var(--danger-soft)] text-[var(--danger)]',
    cancelled: 'bg-[var(--surface-2)] text-[var(--text-muted)]',
    expired: 'bg-[var(--surface-2)] text-[var(--text-muted)]',
  }

  return (
    <AppShell nav={librarianNav} title="Librarian">
      <h1 className="text-2xl font-semibold font-display">Circulation Desk</h1>
      <p className="text-sm text-[var(--text-muted)] mt-1">Check books in and out, and manage loan requests.</p>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-6">
        <Card>
          <div className="flex items-center gap-2 font-medium mb-3">
            <BookMarked size={16} className="text-[var(--primary)]" /> Checkout
          </div>
          <div className="space-y-3">
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                placeholder="Search patron by name, email, or ID..."
                value={selectedPatron ? selectedPatron.full_name : patronQuery}
                onChange={(e) => {
                  setSelectedPatron(null)
                  setPatronQuery(e.target.value)
                }}
                className="w-full rounded-lg border border-[var(--border)] bg-transparent pl-9 pr-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[var(--primary)]"
              />
              {patronResults.length > 0 && !selectedPatron && (
                <div className="absolute z-10 w-full mt-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] shadow-lg overflow-hidden">
                  {patronResults.map((p) => (
                    <button
                      key={p.id}
                      onClick={() => {
                        setSelectedPatron(p)
                        setPatronResults([])
                      }}
                      className="w-full text-left px-3 py-2 text-sm hover:bg-[var(--surface-2)]"
                    >
                      {p.full_name} · {p.email}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <input
              placeholder="Book barcode..."
              value={checkoutBarcode}
              onChange={(e) => setCheckoutBarcode(e.target.value)}
              className="w-full rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[var(--primary)]"
            />
            <button
              onClick={handleCheckout}
              disabled={checkingOut}
              className="btn-glow inline-flex items-center gap-1.5 rounded-lg bg-[var(--primary)] text-white text-sm font-medium px-4 py-2 hover:bg-[var(--primary-hover)] transition-colors disabled:opacity-60"
            >
              {checkingOut && <Loader2 size={14} className="animate-spin" />}
              {checkingOut ? 'Issuing...' : 'Issue Book'}
            </button>
          </div>
        </Card>

        <Card>
          <div className="flex items-center gap-2 font-medium mb-3">
            <Undo2 size={16} className="text-[var(--success)]" /> Return
          </div>
          <div className="space-y-3">
            <input
              placeholder="Book barcode..."
              value={returnBarcode}
              onChange={(e) => setReturnBarcode(e.target.value)}
              className="w-full rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[var(--primary)]"
            />
            <button
              onClick={handleReturn}
              disabled={returning}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--success)] text-white text-sm font-medium px-4 py-2 hover:opacity-90 transition-opacity disabled:opacity-60"
            >
              {returning && <Loader2 size={14} className="animate-spin" />}
              {returning ? 'Processing...' : 'Process Return'}
            </button>
            <p className="text-xs text-[var(--text-muted)]">Or return directly from a row in Active Loans below — no barcode typing needed there.</p>
          </div>
        </Card>
      </div>

      <Card className="mt-4">
        <div className="flex items-center justify-between flex-wrap gap-3 mb-3">
          <div className="flex items-center gap-2 font-medium">
            <CalendarClock size={16} className="text-[var(--warning)]" /> Loan Requests
          </div>
          <div className="relative">
            <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              placeholder="Search title or patron..."
              value={reqSearch}
              onChange={(e) => setReqSearch(e.target.value)}
              className="w-56 rounded-lg border border-[var(--border)] bg-transparent pl-8 pr-3 py-1.5 text-xs outline-none focus:ring-2 focus:ring-[var(--primary)]"
            />
          </div>
        </div>

        <div className="flex gap-1 mb-3">
          {(['pending', 'fulfilled', 'rejected', 'all'] as ReqTab[]).map((t) => (
            <button
              key={t}
              onClick={() => setReqTab(t)}
              className={`text-xs px-2.5 py-1 rounded-full font-medium capitalize transition-colors ${
                reqTab === t ? 'bg-[var(--primary)] text-white' : 'bg-[var(--surface-2)] text-[var(--text-muted)] hover:text-[var(--text)]'
              }`}
            >
              {t === 'fulfilled' ? 'approved' : t}
            </button>
          ))}
        </div>

        {filteredReservations.length === 0 ? (
          <div className="text-sm text-[var(--text-muted)] py-4 text-center">No requests match.</div>
        ) : (
          <div className="space-y-2 max-h-96 overflow-y-auto">
            {filteredReservations.map((r) => (
              <div key={r.id} className="flex items-center justify-between gap-3 border-b border-[var(--border)] pb-2 last:border-0">
                <button onClick={() => openReservation(r)} className="text-sm min-w-0 text-left hover:underline flex-1">
                  <div className="font-medium truncate">{r.book_titles?.title}</div>
                  <div className="text-xs text-[var(--text-muted)] truncate">
                    for {r.profiles?.full_name} · {new Date(r.created_at).toLocaleDateString()}
                  </div>
                </button>
                {r.status !== 'pending' ? (
                  <span className={`shrink-0 text-xs px-2 py-1 rounded-full capitalize ${reqStatusStyle[r.status]}`}>
                    {r.status === 'fulfilled' ? 'approved' : r.status}
                  </span>
                ) : (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => openReservation(r)}
                      className="text-xs rounded-lg bg-[var(--primary-soft)] text-[var(--primary)] px-2.5 py-1.5 hover:opacity-80 transition-opacity"
                    >
                      Approve
                    </button>
                    <button
                      onClick={() => reject(r.id)}
                      disabled={actingId === r.id}
                      className="text-xs rounded-lg bg-[var(--danger-soft)] text-[var(--danger)] px-2.5 py-1.5 hover:opacity-80 transition-opacity disabled:opacity-60"
                    >
                      {actingId === r.id ? <Loader2 size={12} className="animate-spin" /> : 'Reject'}
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card className="mt-4">
        <div className="flex items-center justify-between flex-wrap gap-3 mb-3">
          <div className="flex items-center gap-2 font-medium">
            <Clock size={16} className="text-[var(--primary)]" /> Active Loans
          </div>
          <div className="relative">
            <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              placeholder="Search title, patron, or barcode..."
              value={loanSearch}
              onChange={(e) => setLoanSearch(e.target.value)}
              className="w-56 rounded-lg border border-[var(--border)] bg-transparent pl-8 pr-3 py-1.5 text-xs outline-none focus:ring-2 focus:ring-[var(--primary)]"
            />
          </div>
        </div>
        {filteredLoans.length === 0 ? (
          <div className="text-sm text-[var(--text-muted)] py-4 text-center">No active loans match.</div>
        ) : (
          <div className="space-y-2 max-h-72 overflow-y-auto">
            {filteredLoans.map((l) => {
              const overdue = new Date(l.due_at) < new Date()
              return (
                <div key={l.id} className="flex items-center justify-between gap-3 border-b border-[var(--border)] pb-2 last:border-0">
                  <div className="text-sm min-w-0">
                    <div className="font-medium truncate">{l.book_copies?.book_titles?.title}</div>
                    <div className="text-xs text-[var(--text-muted)] truncate">
                      {l.profiles?.full_name} · {l.book_copies?.barcode} · due {new Date(l.due_at).toLocaleDateString()}
                      {overdue && <span className="text-[var(--danger)] font-medium"> · overdue</span>}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => handleReturnFromRow(l)}
                      disabled={returningLoanId === l.id}
                      className="inline-flex items-center gap-1 text-xs rounded-lg bg-[var(--success-soft)] text-[var(--success)] px-2.5 py-1.5 hover:opacity-80 transition-opacity disabled:opacity-60"
                    >
                      {returningLoanId === l.id ? <Loader2 size={12} className="animate-spin" /> : <Undo2 size={12} />}
                      Return
                    </button>
                    <button
                      onClick={() => sendReminder(l.id)}
                      disabled={remindingId === l.id}
                      className="inline-flex items-center gap-1 text-xs rounded-lg bg-[var(--warning-soft)] text-[var(--warning)] px-2.5 py-1.5 hover:opacity-80 transition-opacity disabled:opacity-60"
                    >
                      {remindingId === l.id ? <Loader2 size={12} className="animate-spin" /> : <BellRing size={12} />}
                      Remind
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </Card>

      <Card className="mt-4">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2 font-medium">
            <Activity size={16} /> Recent Activity
          </div>
          <Link to="/librarian/activity" className="inline-flex items-center gap-1 text-xs text-[var(--primary)] hover:underline">
            View all <ArrowRight size={12} />
          </Link>
        </div>
        {events.length === 0 ? (
          <EmptyState icon={Activity} title="No activity yet" description="Checkouts and returns will appear here in real time." />
        ) : (
          <div className="space-y-1">
            {events.slice(0, 6).map((ev) => {
              const Icon = eventIcon(ev.event_type)
              return (
                <button
                  key={ev.id}
                  onClick={() => setActiveEvent(ev)}
                  className="w-full text-sm flex items-center justify-between py-2 border-b border-[var(--border)] last:border-0 hover:bg-[var(--surface-2)] rounded-lg px-1.5 -mx-1.5 transition-colors text-left"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className={`rounded-full p-1.5 shrink-0 ${eventColor(ev.event_type)}`}>
                      <Icon size={13} />
                    </div>
                    <span className="truncate">
                      {eventLabel(ev.event_type)}
                      {ev.profiles?.full_name && <span className="text-[var(--text-muted)]"> · {ev.profiles.full_name}</span>}
                    </span>
                  </div>
                  <span className="text-[var(--text-muted)] text-xs shrink-0 ml-2">{new Date(ev.created_at).toLocaleTimeString()}</span>
                </button>
              )
            })}
          </div>
        )}
      </Card>

      <Modal open={!!activeReservation} onClose={() => setActiveReservation(null)} title="Loan request details" width="max-w-md">
        {activeReservation && (
          <div className="space-y-4">
            <div>
              <div className="text-xs text-[var(--text-muted)]">Title</div>
              <div className="font-medium">{activeReservation.book_titles?.title}</div>
              <div className="text-sm text-[var(--text-muted)]">{activeReservation.book_titles?.author}</div>
            </div>
            <div className="flex items-center gap-2.5">
              <Avatar name={activeReservation.profiles?.full_name} size={32} />
              <div>
                <div className="text-sm font-medium">{activeReservation.profiles?.full_name}</div>
                <div className="text-xs text-[var(--text-muted)]">{activeReservation.profiles?.email}</div>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-lg bg-[var(--surface-2)] p-3">
                <div className="text-xs text-[var(--text-muted)]">Status</div>
                <span className={`inline-block mt-1 text-xs px-2 py-0.5 rounded-full capitalize ${reqStatusStyle[activeReservation.status]}`}>
                  {activeReservation.status === 'fulfilled' ? 'approved' : activeReservation.status}
                </span>
              </div>
              <div className="rounded-lg bg-[var(--surface-2)] p-3">
                <div className="text-xs text-[var(--text-muted)]">Requested</div>
                <div className="font-medium mt-0.5">{new Date(activeReservation.created_at).toLocaleString()}</div>
              </div>
            </div>

            {activeReservation.loans && (
              <div className="rounded-lg border border-[var(--border)] p-3">
                <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] mb-2">
                  <BarcodeIcon size={13} /> Issued copy — for return processing
                </div>
                <div className="font-mono text-sm">{activeReservation.loans.book_copies?.barcode ?? '—'}</div>
                <div className="text-xs text-[var(--text-muted)] mt-1">
                  Issued {new Date(activeReservation.loans.checked_out_at).toLocaleDateString()} · due{' '}
                  {new Date(activeReservation.loans.due_at).toLocaleDateString()}
                </div>
              </div>
            )}

            {activeReservation.status === 'pending' && (
              <div className="rounded-lg border border-[var(--border)] overflow-hidden">
                <button
                  onClick={() => setCopiesCollapsed((c) => !c)}
                  className="w-full flex items-center justify-between px-3 py-2.5 bg-[var(--surface-2)] hover:opacity-80 transition-opacity"
                >
                  <span className="text-xs font-medium flex items-center gap-1.5">
                    <BarcodeIcon size={13} /> Available copies ({availableCopies.length})
                  </span>
                  <ChevronDown size={14} className={`transition-transform ${copiesCollapsed ? '' : 'rotate-180'}`} />
                </button>
                {!copiesCollapsed && (
                  <div className="p-3">
                    {copiesLoading ? (
                      <div className="space-y-1.5">
                        {Array.from({ length: 2 }).map((_, i) => (
                          <div key={i} className="skeleton h-8 rounded-lg" />
                        ))}
                      </div>
                    ) : availableCopies.length === 0 ? (
                      <p className="text-xs text-[var(--text-muted)]">
                        No available copies right now — every copy of this title is checked out, reserved, or withdrawn. You can still
                        type a barcode manually below if you know one is available.
                      </p>
                    ) : (
                      <div className="space-y-1 max-h-32 overflow-y-auto">
                        {availableCopies.map((c) => (
                          <button
                            key={c.id}
                            onClick={() => setSelectedBarcode(c.barcode)}
                            className={`w-full flex items-center justify-between text-left text-xs rounded-lg px-2.5 py-2 transition-colors ${
                              selectedBarcode === c.barcode
                                ? 'bg-[var(--primary)] text-white'
                                : 'hover:bg-[var(--surface-2)]'
                            }`}
                          >
                            <span className="font-mono">{c.barcode}</span>
                            <span className={selectedBarcode === c.barcode ? 'text-white/80' : 'text-[var(--text-muted)]'}>
                              {c.location ?? '—'} · {c.condition}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                    <input
                      placeholder="Or type a barcode manually..."
                      value={selectedBarcode}
                      onChange={(e) => setSelectedBarcode(e.target.value)}
                      className="w-full mt-2.5 rounded-lg border border-[var(--border)] bg-transparent px-2.5 py-1.5 text-xs font-mono"
                    />
                  </div>
                )}
              </div>
            )}

            {activeReservation.status === 'pending' && (
              <div className="flex gap-2">
                <button
                  onClick={() => approve(activeReservation.id)}
                  disabled={actingId === activeReservation.id || !selectedBarcode}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[var(--success)] text-white text-sm font-medium px-4 py-2 hover:opacity-90 transition-opacity disabled:opacity-50"
                >
                  {actingId === activeReservation.id ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
                  Approve &amp; issue
                </button>
                <button
                  onClick={() => reject(activeReservation.id)}
                  disabled={actingId === activeReservation.id}
                  className="rounded-lg bg-[var(--danger-soft)] text-[var(--danger)] text-sm font-medium px-4 py-2 hover:opacity-80 transition-opacity disabled:opacity-50"
                >
                  Reject
                </button>
              </div>
            )}
          </div>
        )}
      </Modal>

      <Modal open={!!activeEvent} onClose={() => setActiveEvent(null)} title="Activity details" width="max-w-md">
        {activeEvent && (
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className={`rounded-full p-2.5 ${eventColor(activeEvent.event_type)}`}>
                {(() => {
                  const Icon = eventIcon(activeEvent.event_type)
                  return <Icon size={16} />
                })()}
              </div>
              <div>
                <div className="font-medium">{eventLabel(activeEvent.event_type)}</div>
                <div className="text-xs text-[var(--text-muted)]">{new Date(activeEvent.created_at).toLocaleString()}</div>
              </div>
            </div>
            <div className="rounded-lg bg-[var(--surface-2)] p-3 text-sm">
              <div className="text-xs text-[var(--text-muted)]">Performed by</div>
              <div className="font-medium mt-0.5">{activeEvent.profiles?.full_name ?? 'System'}</div>
            </div>
            {describeEventMetadata(activeEvent.metadata) && (
              <div className="rounded-lg bg-[var(--surface-2)] p-3 text-sm">
                <div className="text-xs text-[var(--text-muted)] mb-1">Details</div>
                <div>{describeEventMetadata(activeEvent.metadata)}</div>
              </div>
            )}
          </div>
        )}
      </Modal>
    </AppShell>
  )
}
