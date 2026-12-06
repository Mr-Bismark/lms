import { useEffect, useState } from 'react'
import {
  Users as UsersIcon,
  Search,
  KeyRound,
  Eye,
  Ban,
  CheckCircle2,
  Trash2,
  Loader2,
  BookOpen,
  Receipt,
  Clock,
  Activity as ActivityIcon,
} from 'lucide-react'
import { AppShell, Card, Avatar } from '../../components/AppShell'
import { EmptyState } from '../../components/Feedback'
import { Modal, ConfirmDialog } from '../../components/Modal'
import { supabase } from '../../lib/supabase'
import { invokeAdminInvite } from '../../lib/edgeFunctions'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { adminNav } from './nav'
import { eventLabel, describeEventMetadata } from '../../lib/activity'
import type { Profile, Role } from '../../types'

const roleBadge: Record<Role, string> = {
  admin: 'bg-[var(--danger-soft)] text-[var(--danger)]',
  librarian: 'bg-[var(--primary-soft)] text-[var(--primary)]',
  patron: 'bg-[var(--success-soft)] text-[var(--success)]',
}

interface ActivityLoan {
  id: string
  checked_out_at: string
  due_at: string
  returned_at: string | null
  fine_amount: number
  fine_paid: boolean
  book_copies: { barcode: string; book_titles: { title: string } | null } | null
}

interface StaffEvent {
  id: string
  event_type: string
  created_at: string
  metadata: Record<string, unknown>
}

export default function Users() {
  const { profile: me } = useAuth()
  const { push } = useToast()
  const [users, setUsers] = useState<Profile[]>([])
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState<'all' | Role>('all')
  const [loading, setLoading] = useState(true)
  const [resettingId, setResettingId] = useState<string | null>(null)

  // Detail modal
  const [detailUser, setDetailUser] = useState<Profile | null>(null)
  const [activity, setActivity] = useState<ActivityLoan[]>([])
  const [fineTotal, setFineTotal] = useState(0)
  const [staffEvents, setStaffEvents] = useState<StaffEvent[]>([])
  const [activityLoading, setActivityLoading] = useState(false)

  // Suspend/delete confirmation
  const [confirmAction, setConfirmAction] = useState<{ type: 'suspend' | 'reactivate' | 'delete'; user: Profile } | null>(null)
  const [confirmLoading, setConfirmLoading] = useState(false)

  const load = async () => {
    setLoading(true)
    let query = supabase.from('profiles').select('*').order('created_at', { ascending: false })
    if (roleFilter !== 'all') query = query.eq('role', roleFilter)
    const { data } = await query
    setUsers((data as Profile[]) ?? [])
    setLoading(false)
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roleFilter])

  const filtered = users.filter(
    (u) =>
      u.full_name.toLowerCase().includes(search.toLowerCase()) ||
      u.email.toLowerCase().includes(search.toLowerCase())
  )

  const changeRole = async (id: string, role: Role) => {
    const { error } = await supabase.rpc('assign_role', { p_user_id: id, p_role: role, p_full_name: null, p_index_number: null })
    if (error) push('error', error.message)
    else {
      push('success', 'Role updated')
      load()
    }
  }

  // Generates a one-time password-reset link via the admin-invite edge
  // function (service role) and copies it to the clipboard. Doesn't rely
  // on Supabase sending an email, so it isn't affected by the auth email
  // rate limit — hand the link to the user however is convenient.
  const sendResetLink = async (u: Profile) => {
    setResettingId(u.id)
    try {
      const data = await invokeAdminInvite({ action: 'reset', email: u.email })
      if (!data.action_link) throw new Error('No link was returned — check the admin-invite function logs.')
      navigator.clipboard.writeText(data.action_link)
      push('success', `Reset link for ${u.email} copied to clipboard`)
    } catch (err) {
      push('error', err instanceof Error ? err.message : 'Could not generate reset link')
    } finally {
      setResettingId(null)
    }
  }

  const openDetail = async (u: Profile) => {
    setDetailUser(u)
    setActivityLoading(true)
    setActivity([])
    setStaffEvents([])
    setFineTotal(0)

    if (u.role === 'patron') {
      const { data: loans } = await supabase
        .from('loans')
        .select('id, checked_out_at, due_at, returned_at, fine_amount, fine_paid, book_copies(barcode, book_titles(title))')
        .eq('patron_id', u.id)
        .order('checked_out_at', { ascending: false })
        .limit(8)
      const rows = (loans as unknown as ActivityLoan[]) ?? []
      setActivity(rows)
      setFineTotal(rows.filter((l) => !l.fine_paid).reduce((sum, l) => sum + Number(l.fine_amount || 0), 0))
    } else {
      // Librarians/admins don't borrow books, so "recent activity" for them
      // means what THEY did as staff — approvals, rejections, checkouts,
      // returns, catalog changes — not a loan history they don't have.
      const { data: evs } = await supabase
        .from('circulation_events')
        .select('id, event_type, created_at, metadata')
        .eq('actor_id', u.id)
        .order('created_at', { ascending: false })
        .limit(10)
      setStaffEvents((evs as StaffEvent[]) ?? [])
    }
    setActivityLoading(false)
  }

  const runConfirm = async () => {
    if (!confirmAction) return
    setConfirmLoading(true)
    try {
      if (confirmAction.type === 'delete') {
        const data = await invokeAdminInvite({ action: 'delete', user_id: confirmAction.user.id, email: confirmAction.user.email })
        if (!data.deleted) throw new Error('Delete did not complete')
        push('success', `${confirmAction.user.full_name}'s account was deleted`)
      } else {
        const { error } = await supabase.rpc('suspend_user', {
          p_user_id: confirmAction.user.id,
          p_suspend: confirmAction.type === 'suspend',
        })
        if (error) throw error
        push('success', confirmAction.type === 'suspend' ? 'User suspended' : 'User reactivated')
      }
      setConfirmAction(null)
      load()
    } catch (err) {
      push('error', err instanceof Error ? err.message : 'Action failed')
    } finally {
      setConfirmLoading(false)
    }
  }

  return (
    <AppShell nav={adminNav} title="Admin">
      <div className="flex items-center gap-3">
        <div className="rounded-lg bg-[var(--primary-soft)] w-10 h-10 flex items-center justify-center">
          <UsersIcon size={18} className="text-[var(--primary)]" />
        </div>
        <div>
          <h1 className="text-2xl font-semibold font-display">User Directory</h1>
          <p className="text-sm text-[var(--text-muted)]">Every account registered in the system.</p>
        </div>
      </div>

      <div className="flex gap-3 mt-6">
        <div className="relative flex-1">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            placeholder="Search name or email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] pl-9 pr-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[var(--primary)]"
          />
        </div>
        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value as 'all' | Role)}
          className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm"
        >
          <option value="all">All roles</option>
          <option value="admin">Admin</option>
          <option value="librarian">Librarian</option>
          <option value="patron">Patron</option>
        </select>
      </div>

      <Card className="mt-4 overflow-x-auto">
        {loading ? (
          <div className="space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="skeleton h-10 rounded-lg" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState icon={UsersIcon} title="No users found" description="Try a different search or filter." />
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-[var(--text-muted)] border-b border-[var(--border)]">
                <th className="py-2 pr-4">Name</th>
                <th className="py-2 pr-4">Email</th>
                <th className="py-2 pr-4">ID</th>
                <th className="py-2 pr-4">Role</th>
                <th className="py-2 pr-4">Joined</th>
                <th className="py-2 pr-4">Status</th>
                <th className="py-2 pr-4">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((u) => (
                <tr key={u.id} className="border-b border-[var(--border)] last:border-0 hover:bg-[var(--surface-2)] transition-colors">
                  <td className="py-2.5 pr-4">
                    <button onClick={() => openDetail(u)} className="flex items-center gap-2.5 hover:underline text-left">
                      <Avatar url={u.avatar_url} name={u.full_name} size={28} />
                      {u.full_name}
                    </button>
                  </td>
                  <td className="py-2.5 pr-4 text-[var(--text-secondary)]">{u.email}</td>
                  <td className="py-2.5 pr-4 text-[var(--text-secondary)]">{u.index_number ?? '—'}</td>
                  <td className="py-2.5 pr-4">
                    <select
                      value={u.role}
                      onChange={(e) => changeRole(u.id, e.target.value as Role)}
                      disabled={u.id === me?.id}
                      className={`rounded-md border-0 px-2 py-1 text-xs font-medium disabled:opacity-60 ${roleBadge[u.role]}`}
                    >
                      <option value="patron">Patron</option>
                      <option value="librarian">Librarian</option>
                      <option value="admin">Admin</option>
                    </select>
                  </td>
                  <td className="py-2.5 pr-4 text-[var(--text-secondary)]">{new Date(u.created_at).toLocaleDateString()}</td>
                  <td className="py-2.5 pr-4">
                    <span
                      className={`text-xs px-2 py-1 rounded-full ${
                        u.status === 'active' ? 'bg-[var(--success-soft)] text-[var(--success)]' : 'bg-[var(--danger-soft)] text-[var(--danger)]'
                      }`}
                    >
                      {u.status}
                    </span>
                  </td>
                  <td className="py-2.5 pr-4">
                    <div className="flex items-center gap-3">
                      <button
                        onClick={() => openDetail(u)}
                        className="text-[var(--text-muted)] hover:text-[var(--text)]"
                        title="View details"
                      >
                        <Eye size={14} />
                      </button>
                      <button
                        onClick={() => sendResetLink(u)}
                        disabled={resettingId === u.id}
                        className="inline-flex items-center gap-1 text-xs text-[var(--primary)] hover:underline disabled:opacity-60"
                        title="Generate a password reset link and copy it"
                      >
                        {resettingId === u.id ? <Loader2 size={12} className="animate-spin" /> : <KeyRound size={12} />}
                        Reset
                      </button>
                      {u.id !== me?.id && (
                        <>
                          {u.status === 'active' ? (
                            <button
                              onClick={() => setConfirmAction({ type: 'suspend', user: u })}
                              className="text-[var(--warning)] hover:opacity-80"
                              title="Suspend user"
                            >
                              <Ban size={14} />
                            </button>
                          ) : (
                            <button
                              onClick={() => setConfirmAction({ type: 'reactivate', user: u })}
                              className="text-[var(--success)] hover:opacity-80"
                              title="Reactivate user"
                            >
                              <CheckCircle2 size={14} />
                            </button>
                          )}
                          <button
                            onClick={() => setConfirmAction({ type: 'delete', user: u })}
                            className="text-[var(--danger)] hover:opacity-80"
                            title="Delete account"
                          >
                            <Trash2 size={14} />
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      <Modal open={!!detailUser} onClose={() => setDetailUser(null)} title="User details" width="max-w-xl">
        {detailUser && (
          <div>
            <div className="flex items-center gap-3">
              <Avatar url={detailUser.avatar_url} name={detailUser.full_name} size={56} />
              <div>
                <div className="font-semibold">{detailUser.full_name}</div>
                <div className="text-sm text-[var(--text-muted)]">{detailUser.email}</div>
                <div className="flex items-center gap-2 mt-1">
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${roleBadge[detailUser.role]}`}>{detailUser.role}</span>
                  <span
                    className={`text-xs px-2 py-0.5 rounded-full ${
                      detailUser.status === 'active' ? 'bg-[var(--success-soft)] text-[var(--success)]' : 'bg-[var(--danger-soft)] text-[var(--danger)]'
                    }`}
                  >
                    {detailUser.status}
                  </span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 mt-4 text-sm">
              <div className="rounded-lg bg-[var(--surface-2)] p-3">
                <div className="text-xs text-[var(--text-muted)]">Index / Staff ID</div>
                <div className="font-medium mt-0.5">{detailUser.index_number ?? '—'}</div>
              </div>
              <div className="rounded-lg bg-[var(--surface-2)] p-3">
                <div className="text-xs text-[var(--text-muted)]">Joined</div>
                <div className="font-medium mt-0.5">{new Date(detailUser.created_at).toLocaleDateString()}</div>
              </div>
              {detailUser.role === 'patron' && (
                <div className="rounded-lg bg-[var(--surface-2)] p-3 col-span-2 flex items-center justify-between">
                  <span className="text-xs text-[var(--text-muted)] flex items-center gap-1.5"><Receipt size={12} /> Outstanding fines</span>
                  <span className={`font-semibold ${fineTotal > 0 ? 'text-[var(--danger)]' : 'text-[var(--success)]'}`}>GHS {fineTotal.toFixed(2)}</span>
                </div>
              )}
            </div>

            {detailUser.role === 'patron' ? (
              <div className="mt-5">
                <div className="text-xs font-medium text-[var(--text-secondary)] mb-2 flex items-center gap-1.5">
                  <BookOpen size={13} /> Recent loan activity
                </div>
                {activityLoading ? (
                  <div className="space-y-2">
                    {Array.from({ length: 3 }).map((_, i) => (
                      <div key={i} className="skeleton h-9 rounded-lg" />
                    ))}
                  </div>
                ) : activity.length === 0 ? (
                  <div className="text-sm text-[var(--text-muted)] py-3 text-center">No loan history yet.</div>
                ) : (
                  <div className="space-y-1.5 max-h-56 overflow-y-auto">
                    {activity.map((l) => (
                      <div key={l.id} className="flex items-center justify-between text-xs border-b border-[var(--border)] pb-1.5 last:border-0">
                        <div className="min-w-0">
                          <div className="truncate font-medium">{l.book_copies?.book_titles?.title ?? 'Unknown title'}</div>
                          <div className="text-[var(--text-muted)] flex items-center gap-1 mt-0.5">
                            <Clock size={10} /> Issued {new Date(l.checked_out_at).toLocaleDateString()}
                          </div>
                        </div>
                        <span
                          className={`shrink-0 px-2 py-0.5 rounded-full font-medium ${
                            l.returned_at ? 'bg-[var(--success-soft)] text-[var(--success)]' : 'bg-[var(--primary-soft)] text-[var(--primary)]'
                          }`}
                        >
                          {l.returned_at ? 'Returned' : 'Active'}
                        </span>
                      </div>
                    ))}
                  </div>
              )}
              </div>
            ) : (
              <div className="mt-5">
                <div className="text-xs font-medium text-[var(--text-secondary)] mb-2 flex items-center gap-1.5">
                  <ActivityIcon size={13} /> Recent staff activity
                </div>
                {activityLoading ? (
                  <div className="space-y-2">
                    {Array.from({ length: 3 }).map((_, i) => (
                      <div key={i} className="skeleton h-9 rounded-lg" />
                    ))}
                  </div>
                ) : staffEvents.length === 0 ? (
                  <div className="text-sm text-[var(--text-muted)] py-3 text-center">No recorded actions yet.</div>
                ) : (
                  <div className="space-y-1.5 max-h-56 overflow-y-auto">
                    {staffEvents.map((ev) => (
                      <div key={ev.id} className="text-xs border-b border-[var(--border)] pb-1.5 last:border-0">
                        <div className="flex items-center justify-between">
                          <span className="font-medium">{eventLabel(ev.event_type)}</span>
                          <span className="text-[var(--text-muted)] shrink-0 ml-2">{new Date(ev.created_at).toLocaleString()}</span>
                        </div>
                        {describeEventMetadata(ev.metadata) && (
                          <div className="text-[var(--text-muted)] mt-0.5">{describeEventMetadata(ev.metadata)}</div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={!!confirmAction}
        onClose={() => setConfirmAction(null)}
        onConfirm={runConfirm}
        loading={confirmLoading}
        danger={confirmAction?.type !== 'reactivate'}
        title={
          confirmAction?.type === 'delete'
            ? `Delete ${confirmAction.user.full_name}'s account?`
            : confirmAction?.type === 'suspend'
            ? `Suspend ${confirmAction.user.full_name}?`
            : `Reactivate ${confirmAction?.user.full_name}?`
        }
        description={
          confirmAction?.type === 'delete'
            ? 'This permanently deletes their login and profile. Their historical loan and fine records are kept for the library\'s records. This cannot be undone.'
            : confirmAction?.type === 'suspend'
            ? 'They will be signed out immediately and unable to log back in until reactivated.'
            : 'They will be able to log in again immediately.'
        }
        confirmLabel={confirmAction?.type === 'delete' ? 'Delete account' : confirmAction?.type === 'suspend' ? 'Suspend' : 'Reactivate'}
      />
    </AppShell>
  )
}
