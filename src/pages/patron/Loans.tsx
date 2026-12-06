import { useEffect, useState } from 'react'
import { BookMarked, XCircle, Clock, History as HistoryIcon, Loader2 } from 'lucide-react'
import { AppShell, Card } from '../../components/AppShell'
import { EmptyState, CardSkeleton } from '../../components/Feedback'
import { BookCover } from '../../components/BookCover'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { useRealtimeTable } from '../../hooks/useRealtimeTable'
import { patronNav } from './nav'

interface LoanRow {
  id: string
  checked_out_at: string
  due_at: string
  returned_at: string | null
  fine_amount: number
  book_copies: { barcode: string; book_titles: { title: string; author: string } }
}

interface ReservationRow {
  id: string
  status: 'pending' | 'fulfilled' | 'cancelled' | 'rejected' | 'expired'
  created_at: string
  book_titles: { title: string; author: string } | null
}

type Tab = 'pending' | 'active' | 'history'

export default function Loans() {
  const { profile } = useAuth()
  const { push } = useToast()
  const [loans, setLoans] = useState<LoanRow[]>([])
  const [reservations, setReservations] = useState<ReservationRow[]>([])
  const [loading, setLoading] = useState(true)
  const [cancelling, setCancelling] = useState<string | null>(null)
  const [tab, setTab] = useState<Tab>('active')

  const load = async () => {
    if (!profile) return
    setLoading(true)
    const [{ data: loanData }, { data: resData }] = await Promise.all([
      supabase
        .from('loans')
        .select('id, checked_out_at, due_at, returned_at, fine_amount, book_copies(barcode, book_titles(title, author))')
        .eq('patron_id', profile.id)
        .order('checked_out_at', { ascending: false }),
      supabase
        .from('reservations')
        .select('id, status, created_at, book_titles(title, author)')
        .eq('patron_id', profile.id)
        .order('created_at', { ascending: false }),
    ])
    setLoans((loanData as unknown as LoanRow[]) ?? [])
    setReservations((resData as unknown as ReservationRow[]) ?? [])
    setLoading(false)
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile])

  // Live updates — a librarian approving/rejecting your request, or
  // processing your return, shows up here immediately without a refresh.
  useRealtimeTable('loans', load, !!profile)
  useRealtimeTable('reservations', load, !!profile)

  const cancelRequest = async (id: string) => {
    setCancelling(id)
    const { error } = await supabase.rpc('cancel_reservation', { p_reservation_id: id })
    setCancelling(null)
    if (error) push('error', error.message)
    else {
      push('success', 'Request cancelled')
      load()
    }
  }

  const pending = reservations.filter((r) => r.status === 'pending')
  const active = loans.filter((l) => !l.returned_at)
  const history = [
    ...loans.filter((l) => l.returned_at),
    ...reservations.filter((r) => r.status !== 'pending'),
  ].sort((a, b) => {
    const dateA = 'returned_at' in a ? a.returned_at! : (a as ReservationRow).created_at
    const dateB = 'returned_at' in b ? b.returned_at! : (b as ReservationRow).created_at
    return new Date(dateB).getTime() - new Date(dateA).getTime()
  })

  const tabs: { key: Tab; label: string; count: number; icon: typeof Clock }[] = [
    { key: 'pending', label: 'Pending Requests', count: pending.length, icon: Clock },
    { key: 'active', label: 'Active Loans', count: active.length, icon: BookMarked },
    { key: 'history', label: 'History', count: history.length, icon: HistoryIcon },
  ]

  const statusStyle: Record<string, string> = {
    fulfilled: 'bg-[var(--success-soft)] text-[var(--success)]',
    cancelled: 'bg-[var(--surface-2)] text-[var(--text-muted)]',
    rejected: 'bg-[var(--danger-soft)] text-[var(--danger)]',
    expired: 'bg-[var(--surface-2)] text-[var(--text-muted)]',
  }

  return (
    <AppShell nav={patronNav} title="Patron">
      <h1 className="text-2xl font-semibold font-display">My Loans</h1>
      <p className="text-sm text-[var(--text-muted)] mt-1">Pending requests, active loans, and your borrowing history.</p>

      <div className="flex gap-1.5 mt-5 border-b border-[var(--border)]">
        {tabs.map((t) => {
          const Icon = t.icon
          return (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`flex items-center gap-1.5 px-3.5 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors ${
                tab === t.key
                  ? 'border-[var(--primary)] text-[var(--primary)]'
                  : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text)]'
              }`}
            >
              <Icon size={14} /> {t.label}
              {t.count > 0 && (
                <span className={`text-xs rounded-full px-1.5 ${tab === t.key ? 'bg-[var(--primary-soft)] text-[var(--primary)]' : 'bg-[var(--surface-2)] text-[var(--text-muted)]'}`}>
                  {t.count}
                </span>
              )}
            </button>
          )
        })}
      </div>

      <div className="space-y-3 mt-5">
        {loading && Array.from({ length: 3 }).map((_, i) => <CardSkeleton key={i} />)}

        {!loading && tab === 'pending' &&
          (pending.length === 0 ? (
            <EmptyState icon={Clock} title="No pending requests" description="Books you request from the catalog will show up here while a librarian reviews them." />
          ) : (
            pending.map((r) => (
              <Card key={r.id} className="flex gap-4 items-center">
                <BookCover title={r.book_titles?.title ?? '—'} className="w-14 h-20 shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="flex justify-between items-start gap-2">
                    <div className="min-w-0">
                      <div className="font-medium font-display truncate">{r.book_titles?.title}</div>
                      <div className="text-xs text-[var(--text-muted)] truncate">{r.book_titles?.author}</div>
                    </div>
                    <span className="shrink-0 text-xs px-2 py-1 rounded-full bg-[var(--warning-soft)] text-[var(--warning)]">Awaiting approval</span>
                  </div>
                  <div className="flex items-center justify-between mt-2">
                    <div className="text-xs text-[var(--text-muted)]">Requested {new Date(r.created_at).toLocaleDateString()}</div>
                    <button
                      onClick={() => cancelRequest(r.id)}
                      disabled={cancelling === r.id}
                      className="inline-flex items-center gap-1 text-xs text-[var(--danger)] hover:underline disabled:opacity-60"
                    >
                      {cancelling === r.id ? <Loader2 size={11} className="animate-spin" /> : <XCircle size={11} />}
                      Cancel
                    </button>
                  </div>
                </div>
              </Card>
            ))
          ))}

        {!loading && tab === 'active' &&
          (active.length === 0 ? (
            <EmptyState icon={BookMarked} title="No active loans" description="Books currently checked out to you will show up here." />
          ) : (
            <>
              <p className="text-xs text-[var(--text-muted)] -mt-1 mb-1">
                Loans are managed by library staff — return a book at the desk, then request it again from the Catalog if you still need it.
              </p>
              {active.map((l) => (
              <Card key={l.id} className="flex gap-4 items-center">
                <BookCover title={l.book_copies?.book_titles?.title ?? '—'} className="w-14 h-20 shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="flex justify-between items-start gap-2">
                    <div className="min-w-0">
                      <div className="font-medium font-display truncate">{l.book_copies?.book_titles?.title}</div>
                      <div className="text-xs text-[var(--text-muted)] truncate">
                        {l.book_copies?.book_titles?.author} · {l.book_copies?.barcode}
                      </div>
                    </div>
                    <span className="shrink-0 text-xs px-2 py-1 rounded-full bg-[var(--warning-soft)] text-[var(--warning)]">Active</span>
                  </div>
                  <div className="mt-2">
                    <div className="text-xs text-[var(--text-muted)]">
                      Due {new Date(l.due_at).toLocaleDateString()} {l.fine_amount > 0 && `· Fine: GHS ${l.fine_amount}`}
                    </div>
                  </div>
                </div>
              </Card>
              ))}
            </>
          ))}

        {!loading && tab === 'history' &&
          (history.length === 0 ? (
            <EmptyState icon={HistoryIcon} title="No history yet" description="Returned loans and closed requests will show up here." />
          ) : (
            history.map((item) => {
              const isLoan = 'returned_at' in item
              const loan = item as LoanRow
              const res = item as ReservationRow
              return (
                <Card key={`${isLoan ? 'loan' : 'res'}-${item.id}`} className="flex gap-4 items-center opacity-90">
                  <BookCover
                    title={(isLoan ? loan.book_copies?.book_titles?.title : res.book_titles?.title) ?? '—'}
                    className="w-14 h-20 shrink-0 grayscale"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex justify-between items-start gap-2">
                      <div className="min-w-0">
                        <div className="font-medium font-display truncate">
                          {isLoan ? loan.book_copies?.book_titles?.title : res.book_titles?.title}
                        </div>
                        <div className="text-xs text-[var(--text-muted)] truncate">
                          {isLoan ? loan.book_copies?.book_titles?.author : res.book_titles?.author}
                        </div>
                      </div>
                      <span className={`shrink-0 text-xs px-2 py-1 rounded-full ${isLoan ? statusStyle.fulfilled : statusStyle[res.status]}`}>
                        {isLoan ? 'Returned' : res.status}
                      </span>
                    </div>
                    <div className="text-xs text-[var(--text-muted)] mt-2">
                      {isLoan
                        ? `Returned ${new Date(loan.returned_at!).toLocaleDateString()}${loan.fine_amount > 0 ? ` · Fine: GHS ${loan.fine_amount}` : ''}`
                        : `${new Date(res.created_at).toLocaleDateString()}`}
                    </div>
                  </div>
                </Card>
              )
            })
          ))}
      </div>
    </AppShell>
  )
}
