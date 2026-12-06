import { useEffect, useState, type FormEvent } from 'react'
import {
  Plus,
  Library,
  BarcodeIcon,
  Loader2,
  Trash2,
  RotateCcw,
  PackagePlus,
  Ban,
  Eye,
  EyeOff,
} from 'lucide-react'
import { AppShell, Card } from '../../components/AppShell'
import { EmptyState, CardSkeleton } from '../../components/Feedback'
import { BookCover } from '../../components/BookCover'
import { Modal, ConfirmDialog } from '../../components/Modal'
import { supabase } from '../../lib/supabase'
import { useToast } from '../../context/ToastContext'
import { useRealtimeTable } from '../../hooks/useRealtimeTable'
import { librarianNav } from './nav'
import type { BookTitle, BookCopy } from '../../types'

type TitleWithCopies = BookTitle & { copies: BookCopy[] }

const conditionOptions = ['new', 'good', 'worn', 'damaged'] as const

const conditionBadgeStyle: Record<string, string> = {
  new: 'text-[var(--success)]',
  good: 'text-[var(--text-secondary)]',
  worn: 'text-[var(--warning)]',
  damaged: 'text-[var(--danger)]',
}

const copyStatusStyle: Record<string, string> = {
  available: 'bg-[var(--success-soft)] text-[var(--success)]',
  checked_out: 'bg-[var(--primary-soft)] text-[var(--primary)]',
  reserved: 'bg-[var(--warning-soft)] text-[var(--warning)]',
  lost: 'bg-[var(--danger-soft)] text-[var(--danger)]',
  withdrawn: 'bg-[var(--surface-2)] text-[var(--text-muted)]',
}

export default function Inventory() {
  const { push } = useToast()
  const [titles, setTitles] = useState<TitleWithCopies[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [showDiscontinued, setShowDiscontinued] = useState(false)
  const [showAdd, setShowAdd] = useState(false)
  const [form, setForm] = useState({ title: '', author: '', isbn: '', category: '', description: '' })
  const [saving, setSaving] = useState(false)

  // Detail modal
  const [activeTitle, setActiveTitle] = useState<TitleWithCopies | null>(null)
  const [barcodeInput, setBarcodeInput] = useState('')
  const [location, setLocation] = useState('')
  const [condition, setCondition] = useState<(typeof conditionOptions)[number]>('good')
  const [addingCopies, setAddingCopies] = useState(false)
  const [withdrawingId, setWithdrawingId] = useState<string | null>(null)
  const [confirmRemove, setConfirmRemove] = useState<TitleWithCopies | null>(null)
  const [removing, setRemoving] = useState(false)
  const [confirmWithdraw, setConfirmWithdraw] = useState<BookCopy | null>(null)
  const [updatingConditionId, setUpdatingConditionId] = useState<string | null>(null)

  const load = async () => {
    setLoading(true)
    const { data: titleData } = await supabase.from('book_titles').select('*').order('created_at', { ascending: false })
    const { data: copyData } = await supabase.from('book_copies').select('*')
    const merged = ((titleData as BookTitle[]) ?? []).map((t) => ({
      ...t,
      copies: ((copyData as BookCopy[]) ?? []).filter((c) => c.title_id === t.id),
    }))
    setTitles(merged)
    // keep the open modal's data fresh after a mutation
    setActiveTitle((prev) => (prev ? merged.find((m) => m.id === prev.id) ?? null : null))
    setLoading(false)
  }

  useEffect(() => {
    load()
  }, [])

  // Live updates so a second librarian's changes (or an approval that
  // consumed a copy) show up here without needing a manual refresh.
  useRealtimeTable('book_copies', load)
  useRealtimeTable('book_titles', load)

  const addTitle = async (e: FormEvent) => {
    e.preventDefault()
    setSaving(true)
    const { error } = await supabase.from('book_titles').insert({
      title: form.title,
      author: form.author,
      isbn: form.isbn || null,
      category: form.category || null,
      description: form.description || null,
    })
    setSaving(false)
    if (error) push('error', error.message)
    else {
      push('success', `"${form.title}" added to catalog`)
      setForm({ title: '', author: '', isbn: '', category: '', description: '' })
      setShowAdd(false)
      load()
    }
  }

  const addCopies = async () => {
    if (!activeTitle) return
    const barcodes = Array.from(
      new Set(
        barcodeInput
          .split(/[\n,]/)
          .map((b) => b.trim())
          .filter(Boolean)
      )
    )
    if (barcodes.length === 0) {
      push('error', 'Enter at least one barcode')
      return
    }
    setAddingCopies(true)
    const { error } = await supabase.from('book_copies').insert(
      barcodes.map((barcode) => ({
        title_id: activeTitle.id,
        barcode,
        location: location || null,
        condition,
      }))
    )
    setAddingCopies(false)
    if (error) push('error', error.message)
    else {
      push('success', barcodes.length > 1 ? `${barcodes.length} copies added` : 'Copy added')
      setBarcodeInput('')
      load()
    }
  }

  const withdrawCopy = async (copyId: string) => {
    setWithdrawingId(copyId)
    const { error } = await supabase.rpc('withdraw_copy', { p_copy_id: copyId })
    setWithdrawingId(null)
    if (error) push('error', error.message)
    else {
      push('success', 'Copy withdrawn')
      setConfirmWithdraw(null)
      load()
    }
  }

  const updateCondition = async (copyId: string, condition: string) => {
    setUpdatingConditionId(copyId)
    const { error } = await supabase.rpc('update_copy_condition', { p_copy_id: copyId, p_condition: condition })
    setUpdatingConditionId(null)
    if (error) push('error', error.message)
    else {
      push('success', 'Condition updated')
      load()
    }
  }

  const removeTitle = async () => {
    if (!confirmRemove) return
    setRemoving(true)
    const { data, error } = await supabase.rpc('delete_or_discontinue_title', { p_title_id: confirmRemove.id })
    setRemoving(false)
    if (error) push('error', error.message)
    else {
      const mode = (data as { mode?: string } | null)?.mode
      push('success', mode === 'deleted' ? 'Title deleted permanently' : 'Title discontinued — it now stays hidden from the catalog, but its loan history is kept')
      setConfirmRemove(null)
      setActiveTitle(null)
      load()
    }
  }

  const restoreTitle = async (titleId: string) => {
    const { error } = await supabase.rpc('restore_title', { p_title_id: titleId })
    if (error) push('error', error.message)
    else {
      push('success', 'Title restored')
      load()
    }
  }

  const filtered = titles
    .filter((t) => showDiscontinued || !t.discontinued)
    .filter((t) => t.title.toLowerCase().includes(search.toLowerCase()) || t.author.toLowerCase().includes(search.toLowerCase()))

  return (
    <AppShell nav={librarianNav} title="Librarian">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <div className="rounded-lg bg-[var(--primary-soft)] w-10 h-10 flex items-center justify-center">
            <Library size={18} className="text-[var(--primary)]" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold font-display">Book Inventory</h1>
            <p className="text-sm text-[var(--text-muted)]">Manage titles and physical copies. Click a book for details.</p>
          </div>
        </div>
        <button
          onClick={() => setShowAdd((s) => !s)}
          className="btn-glow inline-flex items-center gap-1.5 rounded-lg bg-[var(--primary)] text-white text-sm font-medium px-4 py-2 hover:bg-[var(--primary-hover)] transition-colors"
        >
          <Plus size={15} /> Add New Book Title
        </button>
      </div>

      {showAdd && (
        <Card className="mt-4 animate-fade-in-up">
          <form onSubmit={addTitle} className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <input
              placeholder="Title"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm"
            />
            <input
              placeholder="Author"
              required
              value={form.author}
              onChange={(e) => setForm({ ...form, author: e.target.value })}
              className="rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm"
            />
            <input
              placeholder="ISBN"
              value={form.isbn}
              onChange={(e) => setForm({ ...form, isbn: e.target.value })}
              className="rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm"
            />
            <input
              placeholder="Category"
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className="rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm"
            />
            <textarea
              placeholder="Description (optional) — shown to patrons even when no copies are available"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              rows={2}
              className="rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm md:col-span-4 resize-none"
            />
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[var(--success)] text-white text-sm font-medium px-4 py-2 md:col-span-4 hover:opacity-90 transition-opacity disabled:opacity-60"
            >
              {saving && <Loader2 size={14} className="animate-spin" />}
              {saving ? 'Saving...' : 'Save Title'}
            </button>
          </form>
        </Card>
      )}

      <div className="flex items-center gap-3 mt-4">
        <input
          placeholder="Search by title or author..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="flex-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm"
        />
        <button
          onClick={() => setShowDiscontinued((s) => !s)}
          className={`shrink-0 inline-flex items-center gap-1.5 text-xs rounded-lg border border-[var(--border)] px-3 py-2 transition-colors ${
            showDiscontinued ? 'bg-[var(--surface-2)]' : 'hover:bg-[var(--surface-2)]'
          }`}
        >
          {showDiscontinued ? <EyeOff size={13} /> : <Eye size={13} />}
          {showDiscontinued ? 'Hide discontinued' : 'Show discontinued'}
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
        {loading && Array.from({ length: 4 }).map((_, i) => <CardSkeleton key={i} />)}
        {!loading &&
          filtered.map((t) => {
            const available = t.copies.filter((c) => c.status === 'available').length
            return (
              <Card
                key={t.id}
                onClick={() => setActiveTitle(t)}
                className={`flex gap-4 cursor-pointer hover:border-[var(--primary)] hover:-translate-y-0.5 transition-all ${t.discontinued ? 'opacity-70' : ''}`}
              >
                <BookCover title={t.title} author={t.author} className={`w-20 h-28 shrink-0 ${available === 0 ? 'grayscale opacity-70' : ''}`} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <div className="font-medium font-display truncate">{t.title}</div>
                    {t.discontinued && (
                      <span className="shrink-0 text-[10px] px-1.5 py-0.5 rounded-full bg-[var(--surface-2)] text-[var(--text-muted)] font-medium">
                        Discontinued
                      </span>
                    )}
                  </div>
                  <div className="text-sm text-[var(--text-muted)]">{t.author}</div>
                  <div className="text-xs text-[var(--text-muted)] mt-1">{t.isbn ?? 'No ISBN'} · {t.category ?? 'Uncategorized'}</div>
                  <div className="text-xs mt-2">
                    <span className={available > 0 ? 'text-[var(--success)] font-medium' : 'text-[var(--danger)] font-medium'}>
                      {available} available
                    </span>{' '}
                    <span className="text-[var(--text-muted)]">/ {t.copies.length} total copies</span>
                  </div>
                </div>
              </Card>
            )
          })}
        {!loading && filtered.length === 0 && (
          <div className="md:col-span-2">
            <EmptyState icon={Library} title="No titles yet" description="Add your first book title using the button above." />
          </div>
        )}
      </div>

      <Modal open={!!activeTitle} onClose={() => setActiveTitle(null)} title={activeTitle?.title} width="max-w-2xl">
        {activeTitle && (
          <div>
            <div className="flex gap-4">
              <BookCover
                title={activeTitle.title}
                author={activeTitle.author}
                className={`w-20 h-28 shrink-0 ${activeTitle.copies.filter((c) => c.status === 'available').length === 0 ? 'grayscale opacity-70' : ''}`}
              />
              <div className="min-w-0">
                <div className="text-sm text-[var(--text-muted)]">{activeTitle.author}</div>
                <div className="text-xs text-[var(--text-muted)] mt-0.5">
                  {activeTitle.isbn ?? 'No ISBN'} · {activeTitle.category ?? 'Uncategorized'}
                </div>
                {activeTitle.description && <p className="text-sm mt-2 text-[var(--text-secondary)]">{activeTitle.description}</p>}
              </div>
            </div>

            <div className="mt-5 pt-4 border-t border-[var(--border)]">
              <div className="flex items-center gap-2 text-sm font-medium mb-2">
                <PackagePlus size={15} className="text-[var(--primary)]" /> Add copies
              </div>
              <div className="space-y-2">
                <textarea
                  placeholder={'Barcode(s) — one per line for bulk restock, e.g.\nBC-1042\nBC-1043'}
                  value={barcodeInput}
                  onChange={(e) => setBarcodeInput(e.target.value)}
                  rows={2}
                  className="w-full rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm resize-none font-mono"
                />
                <div className="flex gap-2">
                  <input
                    placeholder="Shelf / location (optional)"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    className="flex-1 rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm"
                  />
                  <select
                    value={condition}
                    onChange={(e) => setCondition(e.target.value as typeof condition)}
                    className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm capitalize"
                  >
                    {conditionOptions.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                  <button
                    onClick={addCopies}
                    disabled={addingCopies}
                    className="shrink-0 inline-flex items-center gap-1.5 rounded-lg bg-[var(--primary)] text-white text-sm font-medium px-4 py-2 hover:bg-[var(--primary-hover)] transition-colors disabled:opacity-60"
                  >
                    {addingCopies && <Loader2 size={14} className="animate-spin" />}
                    Add
                  </button>
                </div>
              </div>
            </div>

            <div className="mt-5 pt-4 border-t border-[var(--border)]">
              <div className="flex items-center gap-2 text-sm font-medium mb-2">
                <BarcodeIcon size={15} className="text-[var(--primary)]" /> Copies ({activeTitle.copies.length})
              </div>
              {activeTitle.copies.length === 0 ? (
                <div className="text-sm text-[var(--text-muted)] py-2">No physical copies yet — add one above.</div>
              ) : (
                <div className="space-y-1.5 max-h-56 overflow-y-auto">
                  {activeTitle.copies.map((c) => (
                    <div key={c.id} className="flex items-center justify-between text-sm border-b border-[var(--border)] pb-1.5 last:border-0">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-mono text-xs">{c.barcode}</span>
                        {c.location && <span className="text-xs text-[var(--text-muted)] truncate">· {c.location}</span>}
                        <div className="relative shrink-0">
                          <select
                            value={c.condition}
                            onChange={(e) => updateCondition(c.id, e.target.value)}
                            disabled={updatingConditionId === c.id}
                            title="Update this copy's condition"
                            className={`text-xs capitalize bg-transparent border-0 outline-none cursor-pointer pr-3 disabled:opacity-60 ${conditionBadgeStyle[c.condition]}`}
                          >
                            {conditionOptions.map((opt) => (
                              <option key={opt} value={opt} className="text-[var(--text)] capitalize">
                                {opt}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className={`text-xs px-2 py-0.5 rounded-full capitalize ${copyStatusStyle[c.status]}`}>{c.status.replace('_', ' ')}</span>
                        {c.status === 'available' && (
                          <button
                            onClick={() => setConfirmWithdraw(c)}
                            title="Withdraw this copy (damage, lost, discontinued)"
                            className="text-[var(--text-muted)] hover:text-[var(--danger)]"
                          >
                            <Ban size={13} />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="mt-5 pt-4 border-t border-[var(--border)] flex justify-end">
              {activeTitle.discontinued ? (
                <button
                  onClick={() => restoreTitle(activeTitle.id)}
                  className="inline-flex items-center gap-1.5 text-sm text-[var(--primary)] hover:underline"
                >
                  <RotateCcw size={14} /> Restore this title
                </button>
              ) : (
                <button
                  onClick={() => setConfirmRemove(activeTitle)}
                  className="inline-flex items-center gap-1.5 text-sm text-[var(--danger)] hover:underline"
                >
                  <Trash2 size={14} /> Delete this book
                </button>
              )}
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={!!confirmRemove}
        onClose={() => setConfirmRemove(null)}
        onConfirm={removeTitle}
        loading={removing}
        title={`Remove "${confirmRemove?.title}"?`}
        description="If this title has never been loaned, it's deleted permanently. If it has loan history, it will instead be discontinued: hidden from the patron catalog with its remaining copies withdrawn, but its loan and fine records are kept."
        confirmLabel="Remove"
      />

      <ConfirmDialog
        open={!!confirmWithdraw}
        onClose={() => setConfirmWithdraw(null)}
        onConfirm={() => confirmWithdraw && withdrawCopy(confirmWithdraw.id)}
        loading={withdrawingId === confirmWithdraw?.id}
        title={`Withdraw copy ${confirmWithdraw?.barcode}?`}
        description="This removes it from circulation immediately — it will no longer count toward this title's available copies, won't appear in the librarian's copy picker when approving loan requests, and patrons won't be able to request it. Use this for damage, loss, or discontinuation. This can be undone later from the Archive page if needed."
        confirmLabel="Withdraw"
      />
    </AppShell>
  )
}
