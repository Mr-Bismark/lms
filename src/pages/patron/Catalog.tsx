import { useEffect, useState } from 'react'
import { BookOpen, Search, Loader2, Check, LayoutGrid, List } from 'lucide-react'
import { AppShell, Card } from '../../components/AppShell'
import { EmptyState, CardSkeleton } from '../../components/Feedback'
import { BookCover } from '../../components/BookCover'
import { Modal } from '../../components/Modal'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { useRealtimeTable } from '../../hooks/useRealtimeTable'
import { patronNav } from './nav'
import type { BookTitle, BookCopy } from '../../types'

type ViewMode = 'grid' | 'table'
type TitleRow = BookTitle & { copies: BookCopy[] }

function buttonState(t: TitleRow, heldCount: number, maxPerTitle: number, isSubmitting: boolean, justDone: boolean) {
  const available = t.copies.filter((c) => c.status === 'available').length
  const atLimit = heldCount >= maxPerTitle
  const unavailable = available === 0
  const disabled = unavailable || atLimit || isSubmitting

  let label = 'Request Loan'
  if (isSubmitting) label = 'Requesting...'
  else if (justDone) label = 'Requested!'
  else if (unavailable) label = 'Unavailable'
  else if (atLimit) label = 'Limit reached'

  return { available, atLimit, unavailable, disabled, label }
}

export default function Catalog() {
  const { profile } = useAuth()
  const { push } = useToast()
  const [titles, setTitles] = useState<TitleRow[]>([])
  const [held, setHeld] = useState<Record<string, number>>({})
  const [maxPerTitle, setMaxPerTitle] = useState(1)
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [submittingId, setSubmittingId] = useState<string | null>(null)
  const [justRequestedId, setJustRequestedId] = useState<string | null>(null)
  const [view, setView] = useState<ViewMode>(() => (localStorage.getItem('lms-catalog-view') as ViewMode) || 'grid')
  const [activeTitle, setActiveTitle] = useState<TitleRow | null>(null)

  const setViewMode = (v: ViewMode) => {
    setView(v)
    localStorage.setItem('lms-catalog-view', v)
  }

  const load = async () => {
    setLoading(true)
    const [{ data: titleData }, { data: copyData }, { data: policyRow }] = await Promise.all([
      supabase.from('book_titles').select('*').eq('discontinued', false),
      supabase.from('book_copies').select('*'),
      supabase.from('library_policies').select('value').eq('key', 'max_copies_per_title').maybeSingle(),
    ])
    const merged = ((titleData as BookTitle[]) ?? []).map((t) => ({
      ...t,
      copies: ((copyData as BookCopy[]) ?? []).filter((c) => c.title_id === t.id),
    }))
    setTitles(merged)
    setMaxPerTitle(Number(policyRow?.value ?? 1) || 1)

    if (profile) {
      const [{ data: loans }, { data: reservations }] = await Promise.all([
        supabase.from('loans').select('copy_id, book_copies(title_id)').eq('patron_id', profile.id).is('returned_at', null),
        supabase.from('reservations').select('title_id').eq('patron_id', profile.id).eq('status', 'pending'),
      ])
      const counts: Record<string, number> = {}
      for (const l of (loans as unknown as { book_copies: { title_id: string } | null }[]) ?? []) {
        const tid = l.book_copies?.title_id
        if (tid) counts[tid] = (counts[tid] ?? 0) + 1
      }
      for (const r of (reservations as { title_id: string }[]) ?? []) {
        counts[r.title_id] = (counts[r.title_id] ?? 0) + 1
      }
      setHeld(counts)
    }
    setLoading(false)
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile?.id])

  // Live availability — another patron's request or a librarian's checkout
  // updates counts here without needing a page refresh.
  useRealtimeTable('book_copies', load)
  useRealtimeTable('reservations', load, !!profile)

  // Keep the open detail modal's numbers (availability, held count) in sync
  // whenever the underlying data refreshes — e.g. right after a request.
  useEffect(() => {
    if (!activeTitle) return
    const fresh = titles.find((t) => t.id === activeTitle.id)
    if (fresh) setActiveTitle(fresh)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [titles])

  const requestLoan = async (titleId: string, titleName: string) => {
    if (!profile) return
    setSubmittingId(titleId)
    try {
      const { error } = await supabase.rpc('request_loan', { p_title_id: titleId })
      if (error) throw error
      push('success', `Requested "${titleName}" — a librarian will review it shortly`)
      setJustRequestedId(titleId)
      setHeld((h) => ({ ...h, [titleId]: (h[titleId] ?? 0) + 1 }))
      setTimeout(() => setJustRequestedId(null), 1600)
    } catch (err) {
      push('error', err instanceof Error ? err.message : 'Could not request this book')
    } finally {
      setSubmittingId(null)
    }
  }

  const filtered = titles.filter(
    (t) => t.title.toLowerCase().includes(search.toLowerCase()) || t.author.toLowerCase().includes(search.toLowerCase())
  )

  const RequestButton = ({ t, small = false }: { t: TitleRow; small?: boolean }) => {
    const heldCount = held[t.id] ?? 0
    const isSubmitting = submittingId === t.id
    const justDone = justRequestedId === t.id
    const { atLimit, unavailable, disabled, label } = buttonState(t, heldCount, maxPerTitle, isSubmitting, justDone)
    return (
      <button
        onClick={(e) => {
          e.stopPropagation()
          requestLoan(t.id, t.title)
        }}
        disabled={disabled}
        title={atLimit ? `You already have the maximum (${maxPerTitle}) of this title` : unavailable ? 'No copies currently available' : undefined}
        className={`inline-flex items-center justify-center gap-1.5 rounded-lg font-medium transition-all duration-200 ${
          small ? 'text-xs px-3 py-1.5' : 'text-sm px-4 py-2'
        } ${
          justDone
            ? 'bg-[var(--success)] text-white'
            : disabled
            ? 'bg-[var(--surface-2)] text-[var(--text-muted)] cursor-not-allowed'
            : `bg-[var(--primary)] text-white hover:bg-[var(--primary-hover)] active:scale-95 ${small ? '' : 'btn-glow'}`
        }`}
      >
        {isSubmitting && <Loader2 size={small ? 12 : 14} className="animate-spin" />}
        {justDone && <Check size={small ? 12 : 14} />}
        {label}
      </button>
    )
  }

  return (
    <AppShell nav={patronNav} title="Patron">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-semibold font-display">Catalog</h1>
          <p className="text-sm text-[var(--text-muted)] mt-1">Browse titles and request a loan. Click any book to see full details.</p>
        </div>
        <div className="inline-flex items-center rounded-lg border border-[var(--border)] p-0.5 bg-[var(--surface)]">
          <button
            onClick={() => setViewMode('grid')}
            title="Grid view"
            className={`p-1.5 rounded-md transition-colors ${view === 'grid' ? 'bg-[var(--primary)] text-white' : 'text-[var(--text-muted)] hover:text-[var(--text)]'}`}
          >
            <LayoutGrid size={15} />
          </button>
          <button
            onClick={() => setViewMode('table')}
            title="Table view"
            className={`p-1.5 rounded-md transition-colors ${view === 'table' ? 'bg-[var(--primary)] text-white' : 'text-[var(--text-muted)] hover:text-[var(--text)]'}`}
          >
            <List size={15} />
          </button>
        </div>
      </div>

      <div className="relative mt-4">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
        <input
          placeholder="Search by title or author..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] pl-9 pr-3 py-2 text-sm"
        />
      </div>

      {loading && view === 'grid' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mt-4">
          {Array.from({ length: 6 }).map((_, i) => <CardSkeleton key={i} />)}
        </div>
      )}
      {loading && view === 'table' && (
        <div className="space-y-2 mt-4">
          {Array.from({ length: 6 }).map((_, i) => <div key={i} className="skeleton h-14 rounded-lg" />)}
        </div>
      )}

      {!loading && filtered.length === 0 && (
        <div className="mt-4">
          <EmptyState icon={BookOpen} title="No titles found" description="Try a different search, or check back once the library adds more titles." />
        </div>
      )}

      {!loading && filtered.length > 0 && view === 'grid' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mt-4">
          {filtered.map((t, i) => {
            const heldCount = held[t.id] ?? 0
            const { available, unavailable } = buttonState(t, heldCount, maxPerTitle, false, false)
            return (
              <Card
                key={t.id}
                onClick={() => setActiveTitle(t)}
                className="card-interactive flex flex-col cursor-pointer animate-fade-in-up"
                style={{ animationDelay: `${Math.min(i, 11) * 40}ms` }}
              >
                <BookCover
                  title={t.title}
                  author={t.author}
                  className={`h-36 w-full mb-3 transition-all ${unavailable ? 'grayscale opacity-60' : ''}`}
                />
                <div className="font-medium font-display line-clamp-1">{t.title}</div>
                <div className="text-sm text-[var(--text-muted)] line-clamp-1">{t.author}</div>
                <div className="text-xs mt-2 flex-1 flex items-center gap-2 flex-wrap">
                  {available > 0 ? (
                    <span className="text-[var(--success)] font-medium">{available} available</span>
                  ) : (
                    <span className="text-[var(--danger)] font-medium">Not available</span>
                  )}
                  {heldCount > 0 && (
                    <span className="text-[var(--text-muted)]">
                      · {heldCount}/{maxPerTitle} held or requested
                    </span>
                  )}
                </div>
                <div className="mt-3">
                  <RequestButton t={t} />
                </div>
              </Card>
            )
          })}
        </div>
      )}

      {!loading && filtered.length > 0 && view === 'table' && (
        <Card className="mt-4 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-[var(--text-muted)] border-b border-[var(--border)]">
                <th className="py-2 pr-4">Book</th>
                <th className="py-2 pr-4">Category</th>
                <th className="py-2 pr-4">Availability</th>
                <th className="py-2 pr-4">Action</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((t) => {
                const heldCount = held[t.id] ?? 0
                const { available, unavailable } = buttonState(t, heldCount, maxPerTitle, false, false)
                return (
                  <tr
                    key={t.id}
                    onClick={() => setActiveTitle(t)}
                    className="border-b border-[var(--border)] last:border-0 hover:bg-[var(--surface-2)] transition-colors cursor-pointer"
                  >
                    <td className="py-2.5 pr-4">
                      <div className="flex items-center gap-3">
                        <BookCover title={t.title} author={t.author} className={`w-9 h-12 shrink-0 ${unavailable ? 'grayscale opacity-60' : ''}`} />
                        <div className="min-w-0">
                          <div className="font-medium truncate">{t.title}</div>
                          <div className="text-xs text-[var(--text-muted)] truncate">{t.author}</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-2.5 pr-4 text-[var(--text-secondary)]">{t.category ?? '—'}</td>
                    <td className="py-2.5 pr-4">
                      {available > 0 ? (
                        <span className="text-[var(--success)] font-medium">{available} available</span>
                      ) : (
                        <span className="text-[var(--danger)] font-medium">Not available</span>
                      )}
                      {heldCount > 0 && <span className="text-[var(--text-muted)] text-xs"> · {heldCount}/{maxPerTitle} held</span>}
                    </td>
                    <td className="py-2.5 pr-4">
                      <RequestButton t={t} small />
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </Card>
      )}

      <Modal open={!!activeTitle} onClose={() => setActiveTitle(null)} title="Book details" width="max-w-lg">
        {activeTitle && (() => {
          const heldCount = held[activeTitle.id] ?? 0
          const { available, unavailable } = buttonState(activeTitle, heldCount, maxPerTitle, false, false)
          return (
            <div>
              <div className="flex gap-4">
                <BookCover
                  title={activeTitle.title}
                  author={activeTitle.author}
                  className={`w-24 h-32 shrink-0 ${unavailable ? 'grayscale opacity-60' : ''}`}
                />
                <div className="min-w-0">
                  <div className="font-semibold font-display text-lg leading-snug">{activeTitle.title}</div>
                  <div className="text-sm text-[var(--text-muted)] mt-0.5">{activeTitle.author}</div>
                  <div className="text-xs text-[var(--text-muted)] mt-1.5">
                    {activeTitle.isbn ?? 'No ISBN'} · {activeTitle.category ?? 'Uncategorized'}
                  </div>
                  <div className="text-xs mt-2 flex items-center gap-2 flex-wrap">
                    {available > 0 ? (
                      <span className="text-[var(--success)] font-medium">{available} available</span>
                    ) : (
                      <span className="text-[var(--danger)] font-medium">Not available</span>
                    )}
                    {heldCount > 0 && (
                      <span className="text-[var(--text-muted)]">
                        · {heldCount}/{maxPerTitle} held or requested
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {activeTitle.description && (
                <p className="text-sm text-[var(--text-secondary)] leading-relaxed mt-4 pt-4 border-t border-[var(--border)]">
                  {activeTitle.description}
                </p>
              )}

              <div className="mt-5">
                <RequestButton t={activeTitle} />
              </div>
            </div>
          )
        })()}
      </Modal>
    </AppShell>
  )
}
