import { useEffect, useState } from 'react'
import { Receipt } from 'lucide-react'
import { AppShell, Card } from '../../components/AppShell'
import { EmptyState, CardSkeleton } from '../../components/Feedback'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import { patronNav } from './nav'

interface FineRow {
  id: string
  fine_amount: number
  fine_paid: boolean
  due_at: string
  book_copies: { book_titles: { title: string } }
}

export default function Fines() {
  const { profile } = useAuth()
  const [fines, setFines] = useState<FineRow[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!profile) return
    ;(async () => {
      const { data } = await supabase
        .from('loans')
        .select('id, fine_amount, fine_paid, due_at, book_copies(book_titles(title))')
        .eq('patron_id', profile.id)
        .gt('fine_amount', 0)
      setFines((data as unknown as FineRow[]) ?? [])
      setLoading(false)
    })()
  }, [profile])

  const total = fines.filter((f) => !f.fine_paid).reduce((s, f) => s + Number(f.fine_amount), 0)

  return (
    <AppShell nav={patronNav} title="Patron">
      <h1 className="text-2xl font-semibold font-display">Fines</h1>
      <Card className="mt-4 max-w-sm">
        <div className="text-xs text-[var(--text-muted)]">Outstanding balance</div>
        <div className={`text-3xl font-semibold font-display mt-1 ${total > 0 ? 'text-[var(--danger)]' : 'text-[var(--success)]'}`}>
          GHS {total.toFixed(2)}
        </div>
        <div className="text-xs text-[var(--text-muted)] mt-2">Please settle fines at the circulation desk. This system does not process payments online.</div>
      </Card>

      <div className="space-y-3 mt-6">
        {loading && Array.from({ length: 2 }).map((_, i) => <CardSkeleton key={i} />)}
        {!loading && fines.map((f) => (
          <Card key={f.id}>
            <div className="flex justify-between items-center">
              <div className="font-medium">{f.book_copies?.book_titles?.title}</div>
              <div className={f.fine_paid ? 'text-[var(--success)] font-medium' : 'text-[var(--danger)] font-medium'}>GHS {f.fine_amount}</div>
            </div>
            <div className="text-xs text-[var(--text-muted)] mt-1">{f.fine_paid ? 'Paid' : 'Unpaid'}</div>
          </Card>
        ))}
        {!loading && fines.length === 0 && (
          <EmptyState icon={Receipt} title="No fines on record" description="You're all clear — nothing outstanding." />
        )}
      </div>
    </AppShell>
  )
}
