import { createContext, useCallback, useContext, useState, type ReactNode } from 'react'
import { CheckCircle2, XCircle, Info, X } from 'lucide-react'

type ToastType = 'success' | 'error' | 'info'
interface Toast {
  id: number
  type: ToastType
  message: string
}

interface ToastContextValue {
  push: (type: ToastType, message: string) => void
}

const ToastContext = createContext<ToastContextValue | undefined>(undefined)

let idCounter = 0

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])

  const push = useCallback((type: ToastType, message: string) => {
    const id = idCounter++
    setToasts((t) => [...t, { id, type, message }])
    setTimeout(() => {
      setToasts((t) => t.filter((x) => x.id !== id))
    }, 4500)
  }, [])

  const dismiss = (id: number) => setToasts((t) => t.filter((x) => x.id !== id))

  const icon = { success: CheckCircle2, error: XCircle, info: Info }
  const color = {
    success: 'text-[var(--success)] bg-[var(--success-soft)]',
    error: 'text-[var(--danger)] bg-[var(--danger-soft)]',
    info: 'text-[var(--primary)] bg-[var(--primary-soft)]',
  }

  return (
    <ToastContext.Provider value={{ push }}>
      {children}
      <div className="fixed top-4 right-4 z-50 space-y-2 w-80 max-w-[calc(100vw-2rem)]">
        {toasts.map((t) => {
          const Icon = icon[t.type]
          return (
            <div
              key={t.id}
              className={`animate-toast-in rounded-xl border border-[var(--border)] bg-[var(--surface)] shadow-lg p-3 flex items-start gap-2.5`}
            >
              <div className={`shrink-0 rounded-full p-1 ${color[t.type]}`}>
                <Icon size={16} />
              </div>
              <div className="text-sm text-[var(--text)] flex-1 pt-0.5">{t.message}</div>
              <button onClick={() => dismiss(t.id)} className="text-[var(--text-muted)] hover:text-[var(--text)]">
                <X size={14} />
              </button>
            </div>
          )
        })}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast must be used within ToastProvider')
  return ctx
}
