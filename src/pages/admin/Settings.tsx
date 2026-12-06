import { useEffect, useState } from 'react'
import { Settings as SettingsIcon, Save, Wrench } from 'lucide-react'
import { AppShell, Card } from '../../components/AppShell'
import { supabase } from '../../lib/supabase'
import { useToast } from '../../context/ToastContext'
import { adminNav } from './nav'

interface Policy {
  key: string
  value: number
}

const LABELS: Record<string, { label: string; suffix: string; hint: string }> = {
  loan_period_days: { label: 'Loan period', suffix: 'days', hint: 'How long a patron may keep a book before it is overdue.' },
  fine_per_day: { label: 'Fine per day overdue', suffix: 'GHS', hint: 'Charged for each day a book is returned late.' },
  max_active_loans: { label: 'Max active loans per patron', suffix: 'books', hint: 'How many books a patron can have checked out at once, across all titles.' },
  max_copies_per_title: {
    label: 'Max copies of one title per patron',
    suffix: 'copies',
    hint: 'How many copies of the SAME book a single patron may hold on loan or have requested at once.',
  },
}

const ORDER = ['loan_period_days', 'max_active_loans', 'max_copies_per_title', 'fine_per_day']

export default function SettingsPage() {
  const { push } = useToast()
  const [policies, setPolicies] = useState<Policy[]>([])
  const [saving, setSaving] = useState<string | null>(null)
  const [maintenance, setMaintenance] = useState(false)
  const [maintenanceSaving, setMaintenanceSaving] = useState(false)

  const load = async () => {
    const { data } = await supabase.from('library_policies').select('*')
    const all = (data ?? []).map((d) => ({ key: d.key, value: Number(d.value) }))
    setMaintenance(all.find((p) => p.key === 'maintenance_mode')?.value === 1)
    const rows = all.filter((p) => p.key !== 'maintenance_mode')
    rows.sort((a, b) => {
      const ai = ORDER.indexOf(a.key)
      const bi = ORDER.indexOf(b.key)
      return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi)
    })
    setPolicies(rows)
  }

  useEffect(() => {
    load()
  }, [])

  const save = async (key: string, value: number) => {
    setSaving(key)
    const { error } = await supabase.rpc('update_policy', { p_key: key, p_value: value })
    setSaving(null)
    if (error) push('error', error.message)
    else push('success', 'Policy updated')
  }

  const toggleMaintenance = async () => {
    const next = !maintenance
    setMaintenanceSaving(true)
    const { error } = await supabase.rpc('update_policy', { p_key: 'maintenance_mode', p_value: next ? 1 : 0 })
    setMaintenanceSaving(false)
    if (error) push('error', error.message)
    else {
      setMaintenance(next)
      push(next ? 'info' : 'success', next ? 'Maintenance mode is now ON — only admins can use the app' : 'Maintenance mode turned off')
    }
  }

  return (
    <AppShell nav={adminNav} title="Admin">
      <div className="flex items-center gap-3">
        <div className="rounded-lg bg-[var(--primary-soft)] w-10 h-10 flex items-center justify-center">
          <SettingsIcon size={18} className="text-[var(--primary)]" />
        </div>
        <div>
          <h1 className="text-2xl font-semibold font-display">Settings</h1>
          <p className="text-sm text-[var(--text-muted)]">Configure library-wide circulation policies.</p>
        </div>
      </div>

      <div className="max-w-xl mt-6">
        <Card className={maintenance ? 'border-[var(--warning)]' : ''}>
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className={`rounded-lg w-9 h-9 flex items-center justify-center shrink-0 ${maintenance ? 'bg-[var(--warning-soft)] text-[var(--warning)]' : 'bg-[var(--surface-2)] text-[var(--text-muted)]'}`}>
                <Wrench size={16} />
              </div>
              <div>
                <div className="font-medium">Maintenance mode</div>
                <div className="text-xs text-[var(--text-muted)] mt-0.5">
                  When on, librarians and patrons see a "Under maintenance" screen instead of the app. Admins are never blocked.
                </div>
              </div>
            </div>
            <button
              onClick={toggleMaintenance}
              disabled={maintenanceSaving}
              role="switch"
              aria-checked={maintenance}
              className={`shrink-0 relative inline-block w-11 h-6 rounded-full transition-colors disabled:opacity-60 ${maintenance ? 'bg-[var(--warning)]' : 'bg-[var(--surface-2)]'}`}
            >
              <span
                className={`absolute top-0.5 block w-5 h-5 rounded-full bg-white shadow-sm transition-all ${maintenance ? 'left-[22px]' : 'left-0.5'}`}
              />
            </button>
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 mt-4 max-w-xl">
        {policies.map((p) => {
          const meta = LABELS[p.key] ?? { label: p.key, suffix: '', hint: '' }
          return (
            <Card key={p.key}>
              <div className="flex items-center justify-between gap-4">
                <div>
                  <div className="font-medium">{meta.label}</div>
                  <div className="text-xs text-[var(--text-muted)] mt-0.5">{meta.hint}</div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <input
                    type="number"
                    step="0.1"
                    value={p.value}
                    onChange={(e) =>
                      setPolicies((prev) => prev.map((x) => (x.key === p.key ? { ...x, value: Number(e.target.value) } : x)))
                    }
                    className="w-20 rounded-lg border border-[var(--border)] bg-transparent px-2 py-1.5 text-sm text-right"
                  />
                  <span className="text-xs text-[var(--text-muted)] w-10">{meta.suffix}</span>
                  <button
                    onClick={() => save(p.key, p.value)}
                    disabled={saving === p.key}
                    className="rounded-lg bg-[var(--primary)] text-white p-2 hover:bg-[var(--primary-hover)] transition-colors disabled:opacity-60"
                  >
                    <Save size={14} />
                  </button>
                </div>
              </div>
            </Card>
          )
        })}
      </div>
    </AppShell>
  )
}
