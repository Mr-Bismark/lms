import { useEffect, useState } from 'react'
import { Archive as ArchiveIcon, RotateCcw, BookX, Loader2, Ban } from 'lucide-react'
import { AppShell, Card } from '../../components/AppShell'
import { EmptyState } from '../../components/Feedback'
import { BookCover } from '../../components/BookCover'
import { supabase } from '../../lib/supabase'
import { useToast } from '../../context/ToastContext'
import { useRealtimeTable } from '../../hooks/useRealtimeTable'
import { librarianNav } from './nav'
import type { BookTitle } from '../../types'

interface WithdrawnCopy {
  id: string
  barcode: string
  condition: string
  withdrawn_at: string | null
  book_titles: { title: string; author: string } | null
}

type Tab = 'titles' | 'copies'

export default function Archive() {
  const { push } = useToast()
  const [tab, setTab] = useState<Tab>('titles')
  const [discontinued, setDiscontinued] = useState<BookTitle[]>([])
  const [withdrawn, setWithdrawn] = useState<WithdrawnCopy[]>([])
  const [loading, setLoading] = useState(true)
  const [actingId, setActingId] = useState<string | null>(null)

  const load = async () => {
    setLoading(true)
    const [{ data: titles, error: e1 }, { data: copies, error: e2 }] = await Promise.all([
      supabase.from('book_titles').select('*').eq('discontinued', true).order('title'),
      supabase
        .from('book_copies')
        .select('id, barcode, condition, withdrawn_at, book_titles(title, author)')
        .eq('status', 'withdrawn')
        .order('withdrawn_at', { ascending: false }),
    ])
    if (e1) push('error', `Could not load discontinued titles: ${e1.message}`)
    if (e2) push('error', `Could not load withdrawn copies: ${e2.message}`)
    setDiscontinued((titles as BookTitle[]) ?? [])
    setWithdrawn((copies as unknown as WithdrawnCopy[]) ?? [])
    setLoading(false)
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useRealtimeTable('book_titles', load)
  useRealtimeTable('book_copies', load)

  const restoreTitle = async (id: string) => {
    setActingId(id)
    const { error } = await supabase.rpc('restore_title', { p_title_id: id })
    setActingId(null)
    if (error) push('error', error.message)
    else {
      push('success', 'Title restored to the active catalog')
      load()
    }
  }

  const restoreCopy = async (id: string) => {
    setActingId(id)
    const { error } = await supabase.rpc('restore_copy', { p_copy_id: id })
    setActingId(null)
    if (error) push('error', error.message)
    else {
      push('success', 'Copy restored to available')
      load()
    }
  }

  return (
    <AppShell nav={librarianNav} title="Librarian">
      <div className="flex items-center gap-3">
        <div className="rounded-lg bg-[var(--primary-soft)] w-10 h-10 flex items-center justify-center">
          <ArchiveIcon size={18} className="text-[var(--primary)]" />
        </div>
        <div>
          <h1 className="text-2xl font-semibold font-display">Archive</h1>
          <p className="text-sm text-[var(--text-muted)] mt-1">
            Discontinued titles and withdrawn copies. Anything shown here has real loan history behind it — items
            with no history at all are removed outright instead of ending up here.
          </p>
        </div>
      </div>

      <div className="flex gap-1.5 mt-5 border-b border-[var(--border)]">
        <button
          onClick={() => setTab('titles')}
          className={`flex items-center gap-1.5 px-3.5 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors ${
            tab === 'titles' ? 'border-[var(--primary)] text-[var(--primary)]' : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text)]'
          }`}
        >
          <BookX size={14} /> Discontinued Titles
          {discontinued.length > 0 && (
            <span className={`text-xs rounded-full px-1.5 ${tab === 'titles' ? 'bg-[var(--primary-soft)] text-[var(--primary)]' : 'bg-[var(--surface-2)] text-[var(--text-muted)]'}`}>
              {discontinued.length}
            </span>
          )}
        </button>
        <button
          onClick={() => setTab('copies')}
          className={`flex items-center gap-1.5 px-3.5 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors ${
            tab === 'copies' ? 'border-[var(--primary)] text-[var(--primary)]' : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text)]'
          }`}
        >
          <Ban size={14} /> Withdrawn Copies
          {withdrawn.length > 0 && (
            <span className={`text-xs rounded-full px-1.5 ${tab === 'copies' ? 'bg-[var(--primary-soft)] text-[var(--primary)]' : 'bg-[var(--surface-2)] text-[var(--text-muted)]'}`}>
              {withdrawn.length}
            </span>
          )}
        </button>
      </div>

      <div className="mt-5">
        {loading && (
          <div className="space-y-2">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="skeleton h-16 rounded-lg" />
            ))}
          </div>
        )}

        {!loading && tab === 'titles' &&
          (discontinued.length === 0 ? (
            <EmptyState icon={BookX} title="No discontinued titles" description="Titles you discontinue from Inventory (ones with loan history) will show up here." />
          ) : (
            <div className="space-y-3">
              {discontinued.map((t) => (
                <Card key={t.id} className="flex items-center gap-4">
                  <BookCover title={t.title} author={t.author} className="w-14 h-20 shrink-0 grayscale opacity-70" />
                  <div className="flex-1 min-w-0">
                    <div className="font-medium font-display truncate">{t.title}</div>
                    <div className="text-sm text-[var(--text-muted)] truncate">{t.author}</div>
                    <div className="text-xs text-[var(--text-muted)] mt-1">{t.isbn ?? 'No ISBN'} · {t.category ?? 'Uncategorized'}</div>
                  </div>
                  <button
                    onClick={() => restoreTitle(t.id)}
                    disabled={actingId === t.id}
                    className="shrink-0 inline-flex items-center gap-1.5 text-xs rounded-lg bg-[var(--primary-soft)] text-[var(--primary)] px-3 py-2 hover:opacity-80 transition-opacity disabled:opacity-60"
                  >
                    {actingId === t.id ? <Loader2 size={12} className="animate-spin" /> : <RotateCcw size={12} />}
                    Restore
                  </button>
                </Card>
              ))}
            </div>
          ))}

        {!loading && tab === 'copies' &&
          (withdrawn.length === 0 ? (
            <EmptyState icon={Ban} title="No withdrawn copies" description="Copies you withdraw from Inventory (for damage or loss) will show up here." />
          ) : (
            <Card className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-[var(--text-muted)] border-b border-[var(--border)]">
                    <th className="py-2 pr-4">Book</th>
                    <th className="py-2 pr-4">Barcode</th>
                    <th className="py-2 pr-4">Condition</th>
                    <th className="py-2 pr-4">Withdrawn</th>
                    <th className="py-2 pr-4"></th>
                  </tr>
                </thead>
                <tbody>
                  {withdrawn.map((c) => (
                    <tr key={c.id} className="border-b border-[var(--border)] last:border-0">
                      <td className="py-2.5 pr-4">
                        <div className="font-medium">{c.book_titles?.title ?? '—'}</div>
                        <div className="text-xs text-[var(--text-muted)]">{c.book_titles?.author}</div>
                      </td>
                      <td className="py-2.5 pr-4 font-mono text-xs">{c.barcode}</td>
                      <td className="py-2.5 pr-4 capitalize text-[var(--text-secondary)]">{c.condition}</td>
                      <td className="py-2.5 pr-4 text-[var(--text-muted)]">
                        {c.withdrawn_at ? new Date(c.withdrawn_at).toLocaleDateString() : '—'}
                      </td>
                      <td className="py-2.5 pr-4">
                        <button
                          onClick={() => restoreCopy(c.id)}
                          disabled={actingId === c.id}
                          className="inline-flex items-center gap-1.5 text-xs rounded-lg bg-[var(--primary-soft)] text-[var(--primary)] px-3 py-1.5 hover:opacity-80 transition-opacity disabled:opacity-60"
                        >
                          {actingId === c.id ? <Loader2 size={12} className="animate-spin" /> : <RotateCcw size={12} />}
                          Restore
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          ))}
      </div>
    </AppShell>
  )
}
