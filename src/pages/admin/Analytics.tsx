import { useEffect, useState } from 'react'
import { BarChart3 } from 'lucide-react'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Cell } from 'recharts'
import { AppShell, Card } from '../../components/AppShell'
import { EmptyState } from '../../components/Feedback'
import { supabase } from '../../lib/supabase'
import { adminNav } from './nav'

const BAR_COLORS = ['#6366F1', '#8B5CF6', '#EC4899', '#F97316', '#059669', '#0EA5E9', '#F59E0B', '#EF4444']

export default function Analytics() {
  const [categoryData, setCategoryData] = useState<{ name: string; value: number }[]>([])
  const [topBooks, setTopBooks] = useState<{ name: string; value: number }[]>([])
  const [statusData, setStatusData] = useState<{ name: string; value: number }[]>([])

  useEffect(() => {
    (async () => {
      const { data: titles } = await supabase.from('book_titles').select('id, title, category')
      const { data: copies } = await supabase.from('book_copies').select('id, title_id, status')
      const { data: loans } = await supabase.from('loans').select('copy_id')

      // Titles by category
      const catCounts: Record<string, number> = {}
      ;(titles ?? []).forEach((t) => {
        const key = t.category || 'Uncategorized'
        catCounts[key] = (catCounts[key] || 0) + 1
      })
      setCategoryData(Object.entries(catCounts).map(([name, value]) => ({ name, value })))

      // Copy status breakdown
      const statusCounts: Record<string, number> = {}
      ;(copies ?? []).forEach((c) => {
        statusCounts[c.status] = (statusCounts[c.status] || 0) + 1
      })
      setStatusData(Object.entries(statusCounts).map(([name, value]) => ({ name, value })))

      // Top borrowed titles
      const copyToTitle: Record<string, string> = {}
      ;(copies ?? []).forEach((c) => {
        const t = (titles ?? []).find((x) => x.id === c.title_id)
        if (t) copyToTitle[c.id] = t.title
      })
      const borrowCounts: Record<string, number> = {}
      ;(loans ?? []).forEach((l) => {
        const title = copyToTitle[l.copy_id]
        if (title) borrowCounts[title] = (borrowCounts[title] || 0) + 1
      })
      const top = Object.entries(borrowCounts)
        .map(([name, value]) => ({ name, value }))
        .sort((a, b) => b.value - a.value)
        .slice(0, 6)
      setTopBooks(top)
    })()
  }, [])

  const hasData = categoryData.length > 0 || topBooks.length > 0

  return (
    <AppShell nav={adminNav} title="Admin">
      <div className="flex items-center gap-3">
        <div className="rounded-lg bg-[var(--primary-soft)] w-10 h-10 flex items-center justify-center">
          <BarChart3 size={18} className="text-[var(--primary)]" />
        </div>
        <div>
          <h1 className="text-2xl font-semibold font-display">Analytics</h1>
          <p className="text-sm text-[var(--text-muted)]">Catalog composition and circulation trends.</p>
        </div>
      </div>

      {!hasData ? (
        <Card className="mt-6">
          <EmptyState
            icon={BarChart3}
            title="Not enough data yet"
            description="Add titles and process a few checkouts to see analytics here."
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mt-6">
          <Card>
            <div className="font-medium font-display mb-4">Titles by category</div>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={categoryData} layout="vertical" margin={{ left: 10 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" horizontal={false} />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
                  <YAxis type="category" dataKey="name" width={100} tick={{ fontSize: 12, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 8, fontSize: 12 }} />
                  <Bar dataKey="value" radius={[0, 4, 4, 0]}>
                    {categoryData.map((_, i) => (
                      <Cell key={i} fill={BAR_COLORS[i % BAR_COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card>
            <div className="font-medium font-display mb-4">Copy status breakdown</div>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={statusData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 12, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 8, fontSize: 12 }} />
                  <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                    {statusData.map((_, i) => (
                      <Cell key={i} fill={BAR_COLORS[i % BAR_COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card className="lg:col-span-2">
            <div className="font-medium font-display mb-4">Most borrowed titles (all time)</div>
            {topBooks.length === 0 ? (
              <div className="text-sm text-[var(--text-muted)]">No loans recorded yet.</div>
            ) : (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={topBooks}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} interval={0} angle={-15} textAnchor="end" height={60} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 8, fontSize: 12 }} />
                    <Bar dataKey="value" fill="var(--primary)" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </Card>
        </div>
      )}
    </AppShell>
  )
}
