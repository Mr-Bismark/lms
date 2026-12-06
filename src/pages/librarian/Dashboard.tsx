import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { BookMarked, Undo2, AlertTriangle, Library, ArrowRight } from 'lucide-react'
import { AppShell, Card } from '../../components/AppShell'
import { AnimatedCounter } from '../../components/AnimatedCounter'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import { eventLabel } from '../../lib/activity'
import { librarianNav } from './nav'

export default function LibrarianDashboard() {
  const { profile } = useAuth()
  const [stats, setStats] = useState({ checkoutsToday: 0, returnsToday: 0, overdue: 0, availableTitles: 0 })
  const [recent, setRecent] = useState<{ id: string; event_type: string; created_at: string; metadata: Record<string, unknown> }[]>([])

  useEffect(() => {
    (async () => {
      const startOfDay = new Date()
      startOfDay.setHours(0, 0, 0, 0)

      const [{ count: checkoutsToday }, { count: returnsToday }, { count: overdue }, { count: availableTitles }, { data: events }] =
        await Promise.all([
          supabase
            .from('circulation_events')
            .select('*', { count: 'exact', head: true })
            .eq('event_type', 'checkout')
            .gte('created_at', startOfDay.toISOString()),
          supabase
            .from('circulation_events')
            .select('*', { count: 'exact', head: true })
            .eq('event_type', 'return')
            .gte('created_at', startOfDay.toISOString()),
          supabase
            .from('loans')
            .select('*', { count: 'exact', head: true })
            .is('returned_at', null)
            .lt('due_at', new Date().toISOString()),
          supabase.from('book_copies').select('*', { count: 'exact', head: true }).eq('status', 'available'),
          supabase
            .from('circulation_events')
            .select('id, event_type, created_at, metadata')
            .order('created_at', { ascending: false })
            .limit(6),
        ])

      setStats({
        checkoutsToday: checkoutsToday ?? 0,
        returnsToday: returnsToday ?? 0,
        overdue: overdue ?? 0,
        availableTitles: availableTitles ?? 0,
      })
      setRecent((events as typeof recent) ?? [])
    })()
  }, [])

  const kpis = [
    { label: 'Checked Out Today', value: stats.checkoutsToday, icon: BookMarked, color: 'text-[var(--primary)] bg-[var(--primary-soft)]', to: '/librarian/desk' },
    { label: 'Returned Today', value: stats.returnsToday, icon: Undo2, color: 'text-[var(--success)] bg-[var(--success-soft)]', to: '/librarian/desk' },
    { label: 'Overdue Loans', value: stats.overdue, icon: AlertTriangle, color: 'text-[var(--danger)] bg-[var(--danger-soft)]', to: '/librarian/desk' },
    { label: 'Copies Available', value: stats.availableTitles, icon: Library, color: 'text-[var(--accent)] bg-[var(--primary-soft)]', to: '/librarian/inventory' },
  ]

  return (
    <AppShell nav={librarianNav} title="Librarian">
      <div className="rounded-xl gradient-primary p-6 text-white relative overflow-hidden">
        <div className="absolute -right-6 -top-10 w-40 h-40 rounded-full bg-white/10 blur-2xl pointer-events-none" aria-hidden />
        <h1 className="text-2xl font-semibold font-display relative">Welcome back, {profile?.full_name?.split(' ')[0]}</h1>
        <p className="text-white/80 mt-1 text-sm relative">Here's today's circulation activity at a glance.</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-6">
        {kpis.map((k, i) => (
          <Link to={k.to} key={k.label}>
            <Card
              className="card-interactive cursor-pointer h-full animate-fade-in-up"
              style={{ animationDelay: `${i * 60}ms` }}
            >
              <div className={`rounded-lg w-9 h-9 flex items-center justify-center mb-2 ${k.color}`}>
                <k.icon size={16} />
              </div>
              <div className="text-xs text-[var(--text-muted)]">{k.label}</div>
              <div className="text-2xl font-semibold font-display mt-1">
                <AnimatedCounter value={k.value} />
              </div>
            </Card>
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-6">
        <Link to="/librarian/desk">
          <Card className="card-interactive h-full flex flex-col justify-between animate-fade-in-up">
            <div>
              <div className="rounded-lg bg-[var(--primary-soft)] w-9 h-9 flex items-center justify-center mb-3">
                <BookMarked size={16} className="text-[var(--primary)]" />
              </div>
              <div className="font-medium">Circulation Desk</div>
              <div className="text-xs text-[var(--text-muted)] mt-1">Check books in and out</div>
            </div>
            <ArrowRight size={14} className="text-[var(--text-muted)] mt-3" />
          </Card>
        </Link>
        <Link to="/librarian/inventory">
          <Card className="card-interactive h-full flex flex-col justify-between animate-fade-in-up" style={{ animationDelay: '60ms' }}>
            <div>
              <div className="rounded-lg bg-[var(--primary-soft)] w-9 h-9 flex items-center justify-center mb-3">
                <Library size={16} className="text-[var(--primary)]" />
              </div>
              <div className="font-medium">Catalog &amp; Inventory</div>
              <div className="text-xs text-[var(--text-muted)] mt-1">Manage titles and copies</div>
            </div>
            <ArrowRight size={14} className="text-[var(--text-muted)] mt-3" />
          </Card>
        </Link>
      </div>

      <Card className="mt-6">
        <div className="font-medium font-display mb-3">Recent activity</div>
        {recent.length === 0 ? (
          <div className="text-sm text-[var(--text-muted)]">No circulation events yet today.</div>
        ) : (
          <div className="space-y-2">
            {recent.map((e) => (
              <div key={e.id} className="flex items-center justify-between text-sm border-b border-[var(--border)] pb-2 last:border-0">
                <span className="text-[var(--text-secondary)]">{eventLabel(e.event_type)}</span>
                <span className="text-xs text-[var(--text-muted)]">{new Date(e.created_at).toLocaleTimeString()}</span>
              </div>
            ))}
          </div>
        )}
      </Card>
    </AppShell>
  )
}
