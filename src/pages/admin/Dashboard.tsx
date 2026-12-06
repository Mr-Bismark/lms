import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Users, Library, BookMarked, Wallet, ArrowRight, UserPlus, Settings } from 'lucide-react'
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts'
import { AppShell, Card } from '../../components/AppShell'
import { AnimatedCounter } from '../../components/AnimatedCounter'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import { adminNav } from './nav'

export default function AdminDashboard() {
  const { profile } = useAuth()
  const [stats, setStats] = useState({ users: 0, titles: 0, activeLoans: 0, pendingFines: 0 })
  const [chartData, setChartData] = useState<{ day: string; checkouts: number; returns: number }[]>([])

  useEffect(() => {
    (async () => {
      const [{ count: users }, { count: titles }, { count: activeLoans }, { data: fines }] = await Promise.all([
        supabase.from('profiles').select('*', { count: 'exact', head: true }),
        supabase.from('book_titles').select('*', { count: 'exact', head: true }),
        supabase.from('loans').select('*', { count: 'exact', head: true }).is('returned_at', null),
        supabase.from('loans').select('fine_amount').eq('fine_paid', false).gt('fine_amount', 0),
      ])
      const pendingFines = (fines ?? []).reduce((sum, l) => sum + Number(l.fine_amount), 0)
      setStats({ users: users ?? 0, titles: titles ?? 0, activeLoans: activeLoans ?? 0, pendingFines })

      const since = new Date()
      since.setDate(since.getDate() - 6)
      const { data: events } = await supabase
        .from('circulation_events')
        .select('event_type, created_at')
        .gte('created_at', since.toISOString())

      const days: { day: string; checkouts: number; returns: number }[] = []
      for (let i = 6; i >= 0; i--) {
        const d = new Date()
        d.setDate(d.getDate() - i)
        const label = d.toLocaleDateString(undefined, { weekday: 'short' })
        const dayKey = d.toDateString()
        const dayEvents = (events ?? []).filter((e) => new Date(e.created_at).toDateString() === dayKey)
        days.push({
          day: label,
          checkouts: dayEvents.filter((e) => e.event_type === 'checkout').length,
          returns: dayEvents.filter((e) => e.event_type === 'return').length,
        })
      }
      setChartData(days)
    })()
  }, [])

  const kpis = [
    { label: 'Total Registered Users', value: stats.users, prefix: '', suffix: '', decimals: 0, icon: Users, color: 'text-[var(--primary)] bg-[var(--primary-soft)]', to: '/admin/users' },
    { label: 'Catalog Titles', value: stats.titles, prefix: '', suffix: '', decimals: 0, icon: Library, color: 'text-[var(--accent)] bg-[var(--primary-soft)]', to: '/admin/analytics' },
    { label: 'Active Loans', value: stats.activeLoans, prefix: '', suffix: '', decimals: 0, icon: BookMarked, color: 'text-[var(--warning)] bg-[var(--warning-soft)]', to: '/admin/analytics' },
    { label: 'Pending Fine Revenue', value: stats.pendingFines, prefix: 'GHS ', suffix: '', decimals: 2, icon: Wallet, color: 'text-[var(--danger)] bg-[var(--danger-soft)]', to: '/admin/analytics' },
  ]

  // Admin's quick links stay within admin responsibilities — user
  // management and system configuration. Cataloging and circulation are
  // handled by librarians on their own dashboard (see
  // src/pages/librarian/Dashboard.tsx), not here.
  const quickLinks = [
    { to: '/admin/users', title: 'User Directory', desc: 'View and manage all users', icon: Users },
    { to: '/admin/provision', title: 'Provisioning Center', desc: 'Invite new users', icon: UserPlus },
    { to: '/admin/analytics', title: 'System Analytics', desc: 'Library-wide usage and trends', icon: Library },
    { to: '/admin/settings', title: 'Circulation Policies', desc: 'Loan periods, fines, limits', icon: Settings },
  ]

  return (
    <AppShell nav={adminNav} title="Admin">
      <div className="rounded-xl gradient-primary p-6 text-white relative overflow-hidden">
        <div className="absolute -right-6 -top-10 w-40 h-40 rounded-full bg-white/10 blur-2xl pointer-events-none" aria-hidden />
        <h1 className="text-2xl font-semibold font-display relative">Welcome back, {profile?.full_name?.split(' ')[0]}</h1>
        <p className="text-white/80 mt-1 text-sm relative">Here's what's happening across the library today.</p>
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
                <AnimatedCounter value={k.value} prefix={k.prefix} suffix={k.suffix} decimals={k.decimals} />
              </div>
            </Card>
          </Link>
        ))}
      </div>

      <Card className="mt-6">
        <div className="font-medium font-display mb-1">Circulation activity — last 7 days</div>
        <div className="text-xs text-[var(--text-muted)] mb-4">Checkouts vs. returns processed each day</div>
        <div className="h-56">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ left: -20, right: 10 }}>
              <defs>
                <linearGradient id="checkoutFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="var(--primary)" stopOpacity={0.4} />
                  <stop offset="95%" stopColor="var(--primary)" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="returnFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="var(--success)" stopOpacity={0.4} />
                  <stop offset="95%" stopColor="var(--success)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
              <XAxis dataKey="day" tick={{ fontSize: 12, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 12, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} allowDecimals={false} />
              <Tooltip contentStyle={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 8, fontSize: 12 }} />
              <Area type="monotone" dataKey="checkouts" stroke="var(--primary)" fill="url(#checkoutFill)" strokeWidth={2} />
              <Area type="monotone" dataKey="returns" stroke="var(--success)" fill="url(#returnFill)" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mt-6">
        {quickLinks.map((q, i) => (
          <Link to={q.to} key={q.to}>
            <Card
              className="card-interactive h-full flex flex-col justify-between animate-fade-in-up"
              style={{ animationDelay: `${i * 60}ms` }}
            >
              <div>
                <div className="rounded-lg bg-[var(--primary-soft)] w-9 h-9 flex items-center justify-center mb-3">
                  <q.icon size={16} className="text-[var(--primary)]" />
                </div>
                <div className="font-medium">{q.title}</div>
                <div className="text-xs text-[var(--text-muted)] mt-1">{q.desc}</div>
              </div>
              <ArrowRight size={14} className="text-[var(--text-muted)] mt-3" />
            </Card>
          </Link>
        ))}
      </div>
    </AppShell>
  )
}
