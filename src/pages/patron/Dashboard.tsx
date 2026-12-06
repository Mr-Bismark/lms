import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { BookMarked, Receipt, BookOpen, ArrowRight, Bell, X } from 'lucide-react'
import { AppShell, Card } from '../../components/AppShell'
import { AnimatedCounter } from '../../components/AnimatedCounter'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import { useRealtimeTable } from '../../hooks/useRealtimeTable'
import { patronNav } from './nav'
import type { Notification } from '../../types'

export default function PatronDashboard() {
  const { profile } = useAuth()
  const [activeLoans, setActiveLoans] = useState(0)
  const [fines, setFines] = useState(0)
  const [notifications, setNotifications] = useState<Notification[]>([])

  const loadNotifications = async () => {
    if (!profile) return
    const { data } = await supabase
      .from('notifications')
      .select('*')
      .eq('recipient_id', profile.id)
      .is('read_at', null)
      .order('created_at', { ascending: false })
      .limit(5)
    setNotifications((data as Notification[]) ?? [])
  }

  const loadStats = async () => {
    if (!profile) return
    const { count } = await supabase
      .from('loans')
      .select('*', { count: 'exact', head: true })
      .eq('patron_id', profile.id)
      .is('returned_at', null)
    const { data } = await supabase
      .from('loans')
      .select('fine_amount')
      .eq('patron_id', profile.id)
      .eq('fine_paid', false)
      .gt('fine_amount', 0)
    setActiveLoans(count ?? 0)
    setFines((data ?? []).reduce((s, l) => s + Number(l.fine_amount), 0))
  }

  useEffect(() => {
    loadStats()
    loadNotifications()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile])

  // Live updates — an approved/returned loan or a new reminder shows up
  // here immediately, no refresh needed.
  useRealtimeTable('loans', loadStats, !!profile)
  useRealtimeTable('notifications', loadNotifications, !!profile)

  const dismiss = async (id: string) => {
    setNotifications((n) => n.filter((x) => x.id !== id))
    await supabase.rpc('mark_notification_read', { p_notification_id: id })
  }

  return (
    <AppShell nav={patronNav} title="Patron">
      <div className="rounded-xl gradient-primary p-6 text-white relative overflow-hidden">
        <div className="absolute -right-6 -top-10 w-40 h-40 rounded-full bg-white/10 blur-2xl pointer-events-none" aria-hidden />
        <h1 className="text-2xl font-semibold font-display relative">Welcome, {profile?.full_name?.split(' ')[0]}</h1>
        <p className="text-white/80 mt-1 text-sm relative">Here's your library summary at a glance.</p>
      </div>

      {notifications.length > 0 && (
        <div className="mt-6 max-w-md space-y-2">
          {notifications.map((n) => (
            <Card key={n.id} className="flex items-start gap-3 border-[var(--warning)] bg-[var(--warning-soft)]/40 animate-fade-in-up">
              <Bell size={16} className="text-[var(--warning)] shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0">
                <div className="text-sm font-medium">{n.title}</div>
                <div className="text-xs text-[var(--text-muted)] mt-0.5">{n.body}</div>
              </div>
              <button onClick={() => dismiss(n.id)} className="text-[var(--text-muted)] hover:text-[var(--text)] shrink-0">
                <X size={14} />
              </button>
            </Card>
          ))}
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 mt-6 max-w-md">
        <Link to="/patron/loans">
          <Card className="card-interactive cursor-pointer animate-fade-in-up">
            <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
              <BookMarked size={14} /> Active Loans
            </div>
            <div className="text-2xl font-semibold font-display mt-1">
              <AnimatedCounter value={activeLoans} />
            </div>
          </Card>
        </Link>
        <Link to="/patron/fines">
          <Card className="card-interactive cursor-pointer animate-fade-in-up" style={{ animationDelay: '60ms' }}>
            <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
              <Receipt size={14} /> Outstanding Fines
            </div>
            <div className={`text-2xl font-semibold font-display mt-1 ${fines > 0 ? 'text-[var(--danger)]' : 'text-[var(--success)]'}`}>
              <AnimatedCounter value={fines} prefix="GHS " decimals={2} />
            </div>
          </Card>
        </Link>
      </div>

      <Link to="/patron/catalog" className="block mt-6 max-w-md">
        <Card className="card-interactive flex items-center justify-between animate-fade-in-up" style={{ animationDelay: '120ms' }}>
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-[var(--primary-soft)] w-9 h-9 flex items-center justify-center">
              <BookOpen size={16} className="text-[var(--primary)]" />
            </div>
            <div>
              <div className="font-medium">Browse the catalog</div>
              <div className="text-xs text-[var(--text-muted)]">Find and request your next book</div>
            </div>
          </div>
          <ArrowRight size={16} className="text-[var(--text-muted)]" />
        </Card>
      </Link>
    </AppShell>
  )
}
