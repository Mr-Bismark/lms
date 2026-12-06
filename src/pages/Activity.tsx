import { useEffect, useMemo, useState } from 'react'
import { Activity as ActivityIcon, Search, ChevronDown, BookMarked, Undo2 } from 'lucide-react'
import { AppShell, Card } from '../components/AppShell'
import { EmptyState } from '../components/Feedback'
import { Modal } from '../components/Modal'
import { supabase } from '../lib/supabase'
import { useToast } from '../context/ToastContext'
import { eventLabel, describeEventMetadata } from '../lib/activity'
import type { NavItem } from '../components/AppShell'

interface EventRow {
  id: string
  event_type: string
  created_at: string
  metadata: Record<string, unknown>
  actor_id: string | null
  profiles: { full_name: string } | null
}

function eventIcon(type: string) {
  return type === 'checkout' ? BookMarked : type === 'return' ? Undo2 : ActivityIcon
}
function eventColor(type: string) {
  return type === 'checkout'
    ? 'text-[var(--primary)] bg-[var(--primary-soft)]'
    : type === 'return'
    ? 'text-[var(--success)] bg-[var(--success-soft)]'
    : 'text-[var(--text-muted)] bg-[var(--surface-2)]'
}

function dayLabel(dateStr: string): string {
  const d = new Date(dateStr)
  const today = new Date()
  const yesterday = new Date()
  yesterday.setDate(today.getDate() - 1)
  const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString()
  if (sameDay(d, today)) return 'Today'
  if (sameDay(d, yesterday)) return 'Yesterday'
  return d.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })
}

export default function ActivityPage({ nav, title, scopeNote }: { nav: NavItem[]; title: string; scopeNote: string }) {
  const { push } = useToast()
  const [events, setEvents] = useState<EventRow[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [activeEvent, setActiveEvent] = useState<EventRow | null>(null)
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({})

  useEffect(() => {
    const load = async () => {
      setLoading(true)
      const { data, error } = await supabase
        .from('circulation_events')
        .select('id, event_type, created_at, metadata, actor_id, profiles(full_name)')
        .order('created_at', { ascending: false })
        .limit(300)
      if (error) {
        push('error', `Could not load activity: ${error.message}`)
        setLoading(false)
        return
      }
      const rows = (data as unknown as EventRow[]) ?? []
      setEvents(rows)
      // Collapse every group except the most recent one by default, so the
      // page opens useful rather than as one long undifferentiated list.
      const groups = Array.from(new Set(rows.map((r) => dayLabel(r.created_at))))
      const initial: Record<string, boolean> = {}
      groups.forEach((g, i) => {
        if (i > 0) initial[g] = true
      })
      setCollapsed(initial)
      setLoading(false)
    }
    load()
  }, [push])

  const filtered = useMemo(
    () =>
      events.filter(
        (ev) =>
          !search ||
          eventLabel(ev.event_type).toLowerCase().includes(search.toLowerCase()) ||
          ev.profiles?.full_name?.toLowerCase().includes(search.toLowerCase())
      ),
    [events, search]
  )

  const grouped = useMemo(() => {
    const map = new Map<string, EventRow[]>()
    for (const ev of filtered) {
      const key = dayLabel(ev.created_at)
      if (!map.has(key)) map.set(key, [])
      map.get(key)!.push(ev)
    }
    return Array.from(map.entries())
  }, [filtered])

  const toggle = (key: string) => setCollapsed((c) => ({ ...c, [key]: !c[key] }))

  return (
    <AppShell nav={nav} title={title}>
      <div className="flex items-center gap-3">
        <div className="rounded-lg bg-[var(--primary-soft)] w-10 h-10 flex items-center justify-center">
          <ActivityIcon size={18} className="text-[var(--primary)]" />
        </div>
        <div>
          <h1 className="text-2xl font-semibold font-display">Activity</h1>
          <p className="text-sm text-[var(--text-muted)] mt-1">{scopeNote}</p>
        </div>
      </div>

      <div className="relative mt-5 max-w-sm">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
        <input
          placeholder="Search by action or person..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] pl-9 pr-3 py-2 text-sm"
        />
      </div>

      {loading && (
        <div className="space-y-2 mt-5">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="skeleton h-10 rounded-lg" />
          ))}
        </div>
      )}

      {!loading && grouped.length === 0 && (
        <div className="mt-5">
          <EmptyState icon={ActivityIcon} title="No activity yet" description="Actions will appear here as they happen." />
        </div>
      )}

      {!loading && grouped.length > 0 && (
        <div className="space-y-4 mt-5">
          {grouped.map(([group, rows]) => {
            const isCollapsed = !!collapsed[group]
            return (
              <Card key={group} className="!p-0 overflow-hidden">
                <button
                  onClick={() => toggle(group)}
                  className="w-full flex items-center justify-between px-5 py-3.5 hover:bg-[var(--surface-2)] transition-colors"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="font-medium text-sm">{group}</span>
                    <span className="text-xs text-[var(--text-muted)] bg-[var(--surface-2)] rounded-full px-2 py-0.5">{rows.length}</span>
                  </div>
                  <ChevronDown size={16} className={`text-[var(--text-muted)] transition-transform ${isCollapsed ? '' : 'rotate-180'}`} />
                </button>
                {!isCollapsed && (
                  <div className="px-5 pb-2">
                    {rows.map((ev) => {
                      const Icon = eventIcon(ev.event_type)
                      return (
                        <button
                          key={ev.id}
                          onClick={() => setActiveEvent(ev)}
                          className="w-full text-sm flex items-center justify-between py-2.5 border-t border-[var(--border)] hover:bg-[var(--surface-2)] rounded-lg px-1.5 -mx-1.5 transition-colors text-left"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className={`rounded-full p-1.5 shrink-0 ${eventColor(ev.event_type)}`}>
                              <Icon size={13} />
                            </div>
                            <span className="truncate">
                              {eventLabel(ev.event_type)}
                              {ev.profiles?.full_name && <span className="text-[var(--text-muted)]"> · {ev.profiles.full_name}</span>}
                            </span>
                          </div>
                          <span className="text-[var(--text-muted)] text-xs shrink-0 ml-2">
                            {new Date(ev.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </button>
                      )
                    })}
                  </div>
                )}
              </Card>
            )
          })}
        </div>
      )}

      <Modal open={!!activeEvent} onClose={() => setActiveEvent(null)} title="Activity details" width="max-w-md">
        {activeEvent && (
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className={`rounded-full p-2.5 ${eventColor(activeEvent.event_type)}`}>
                {(() => {
                  const Icon = eventIcon(activeEvent.event_type)
                  return <Icon size={16} />
                })()}
              </div>
              <div>
                <div className="font-medium">{eventLabel(activeEvent.event_type)}</div>
                <div className="text-xs text-[var(--text-muted)]">{new Date(activeEvent.created_at).toLocaleString()}</div>
              </div>
            </div>
            <div className="rounded-lg bg-[var(--surface-2)] p-3 text-sm">
              <div className="text-xs text-[var(--text-muted)]">Performed by</div>
              <div className="font-medium mt-0.5">{activeEvent.profiles?.full_name ?? 'System'}</div>
            </div>
            {describeEventMetadata(activeEvent.metadata) && (
              <div className="rounded-lg bg-[var(--surface-2)] p-3 text-sm">
                <div className="text-xs text-[var(--text-muted)] mb-1">Details</div>
                <div>{describeEventMetadata(activeEvent.metadata)}</div>
              </div>
            )}
          </div>
        )}
      </Modal>
    </AppShell>
  )
}
