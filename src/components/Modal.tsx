import { useEffect, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { X, AlertTriangle } from 'lucide-react'

export function Modal({
  open,
  onClose,
  title,
  children,
  width = 'max-w-lg',
}: {
  open: boolean
  onClose: () => void
  title?: string
  children: ReactNode
  width?: string
}) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [open, onClose])

  if (!open) return null

  // Rendered via a portal straight into <body> — a plain `fixed inset-0`
  // here would otherwise be positioned relative to the nearest ancestor
  // that has a CSS transform (AppShell's page-content wrapper uses one for
  // its enter animation), which made the modal center on the whole
  // scrollable page instead of the visible viewport. Portaling out of that
  // tree entirely is the robust fix — it no longer matters what transforms
  // exist anywhere in the app.
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50 animate-fade-in-up" onClick={onClose} />
      <div
        className={`relative w-full ${width} rounded-xl border border-[var(--border)] bg-[var(--surface)] shadow-2xl animate-scale-in max-h-[90vh] flex flex-col`}
      >
        {title && (
          <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border)] shrink-0">
            <div className="font-semibold font-display">{title}</div>
            <button onClick={onClose} className="text-[var(--text-muted)] hover:text-[var(--text)] rounded-lg p-1 hover:bg-[var(--surface-2)]">
              <X size={18} />
            </button>
          </div>
        )}
        <div className="overflow-y-auto p-5">{children}</div>
      </div>
    </div>,
    document.body
  )
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Confirm',
  danger = true,
  loading = false,
}: {
  open: boolean
  onClose: () => void
  onConfirm: () => void
  title: string
  description: string
  confirmLabel?: string
  danger?: boolean
  loading?: boolean
}) {
  if (!open) return null
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50 animate-fade-in-up" onClick={onClose} />
      <div className="relative w-full max-w-sm rounded-xl border border-[var(--border)] bg-[var(--surface)] shadow-2xl animate-scale-in p-5">
        <div className={`w-10 h-10 rounded-full flex items-center justify-center mb-3 ${danger ? 'bg-[var(--danger-soft)] text-[var(--danger)]' : 'bg-[var(--warning-soft)] text-[var(--warning)]'}`}>
          <AlertTriangle size={18} />
        </div>
        <div className="font-semibold font-display">{title}</div>
        <p className="text-sm text-[var(--text-muted)] mt-1.5">{description}</p>
        <div className="flex justify-end gap-2 mt-5">
          <button
            onClick={onClose}
            disabled={loading}
            className="rounded-lg px-4 py-2 text-sm font-medium border border-[var(--border)] hover:bg-[var(--surface-2)] transition-colors disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            disabled={loading}
            className={`rounded-lg px-4 py-2 text-sm font-medium text-white transition-colors disabled:opacity-60 ${
              danger ? 'bg-[var(--danger)] hover:opacity-90' : 'bg-[var(--primary)] hover:bg-[var(--primary-hover)]'
            }`}
          >
            {loading ? 'Working...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body
  )
}
