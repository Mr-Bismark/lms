import { useState, type FormEvent, type ChangeEvent } from 'react'
import Papa from 'papaparse'
import { UserPlus, CheckCircle2, Copy, Upload, FileSpreadsheet, AlertTriangle, Download, Link2 } from 'lucide-react'
import { AppShell, Card } from '../../components/AppShell'
import { invokeAdminInvite } from '../../lib/edgeFunctions'
import { useToast } from '../../context/ToastContext'
import { adminNav } from './nav'
import type { Role } from '../../types'

interface CsvRow {
  full_name: string
  index_number: string
  email: string
  role: string
  _rowNum: number
  _errors: string[]
}

interface BatchResult {
  email: string
  status: 'created' | 'failed'
  action_link?: string
  error?: string
}

// Calls the admin-invite edge function (service role, server-side only).
// Creates the auth user and returns a one-time invite link the admin can
// hand to the user — no password is ever generated or shown, and no
// confirmation email quota is consumed (see supabase/functions/admin-invite
// for why generateLink is used instead of inviteUserByEmail).
async function inviteUser(fullName: string, email: string, role: Role, indexNumber: string) {
  const data = await invokeAdminInvite({ action: 'invite', full_name: fullName, email, role, index_number: indexNumber || null })
  return data as { email: string; role: Role; action_link: string | null }
}

export default function Provision() {
  const { push } = useToast()
  const [tab, setTab] = useState<'single' | 'batch'>('single')

  // Single-user form
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [indexNumber, setIndexNumber] = useState('')
  const [role, setRole] = useState<Role>('patron')
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<{ email: string; action_link: string | null } | null>(null)

  // Batch CSV
  const [rows, setRows] = useState<CsvRow[]>([])
  const [importing, setImporting] = useState(false)
  const [batchResults, setBatchResults] = useState<BatchResult[]>([])
  const [batchProgress, setBatchProgress] = useState(0)

  const copyLink = (link: string | null | undefined) => {
    if (!link) return
    navigator.clipboard.writeText(link)
    push('success', 'Invite link copied')
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setResult(null)
    setLoading(true)
    try {
      const res = await inviteUser(fullName, email, role, indexNumber)
      setResult({ email: res.email, action_link: res.action_link })
      push('success', `${fullName} was invited as ${role}.`)
      setFullName('')
      setEmail('')
      setIndexNumber('')
      setRole('patron')
    } catch (err) {
      push('error', err instanceof Error ? err.message : 'Failed to invite user')
    } finally {
      setLoading(false)
    }
  }

  const validateRows = (parsed: Record<string, string>[]): CsvRow[] => {
    const seenEmails = new Set<string>()
    const seenIndexes = new Set<string>()
    return parsed.map((r, i) => {
      const errors: string[] = []
      const full_name = (r.full_name || '').trim()
      const index_number = (r.index_number || '').trim()
      const email = (r.email || '').trim().toLowerCase()
      const role = (r.role || '').trim().toLowerCase()

      if (!full_name) errors.push('Missing full name')
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.push('Invalid email')
      if (!['admin', 'librarian', 'patron'].includes(role)) errors.push('Role must be admin, librarian, or patron')
      if (email && seenEmails.has(email)) errors.push('Duplicate email in file')
      if (index_number && seenIndexes.has(index_number)) errors.push('Duplicate index/staff ID in file')
      seenEmails.add(email)
      if (index_number) seenIndexes.add(index_number)

      return { full_name, index_number, email, role, _rowNum: i + 1, _errors: errors }
    })
  }

  const handleFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setBatchResults([])
    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: true,
      complete: (res) => setRows(validateRows(res.data)),
      error: () => push('error', 'Could not parse CSV file'),
    })
  }

  const validRows = rows.filter((r) => r._errors.length === 0)
  const invalidRows = rows.filter((r) => r._errors.length > 0)

  const runImport = async () => {
    setImporting(true)
    setBatchProgress(0)
    const results: BatchResult[] = []
    for (let i = 0; i < validRows.length; i++) {
      const r = validRows[i]
      try {
        const res = await inviteUser(r.full_name, r.email, r.role as Role, r.index_number)
        results.push({ email: r.email, status: 'created', action_link: res.action_link ?? undefined })
      } catch (err) {
        results.push({ email: r.email, status: 'failed', error: err instanceof Error ? err.message : 'Failed' })
      }
      setBatchProgress(i + 1)
    }
    setBatchResults(results)
    setImporting(false)
    setRows([])
    const created = results.filter((r) => r.status === 'created').length
    push(created === results.length ? 'success' : 'info', `Invited ${created} of ${results.length} users.`)
  }

  const downloadTemplate = () => {
    const csv = 'full_name,index_number,email,role\nJohn Doe,12345678,john@example.com,patron\nJane Smith,STF0042,jane@example.com,librarian\n'
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'lms_user_template.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  const exportLinksCsv = () => {
    const csv =
      'email,invite_link\n' +
      batchResults
        .filter((r) => r.status === 'created')
        .map((r) => `${r.email},${r.action_link ?? ''}`)
        .join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'invite_links.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <AppShell nav={adminNav} title="Admin">
      <div className="flex items-center gap-3">
        <div className="rounded-lg bg-[var(--primary-soft)] w-10 h-10 flex items-center justify-center">
          <UserPlus size={18} className="text-[var(--primary)]" />
        </div>
        <div>
          <h1 className="text-2xl font-semibold font-display">Provisioning Center</h1>
          <p className="text-sm text-[var(--text-muted)]">
            Invite accounts one at a time, or import a batch via CSV. New users set their own password —
            nothing is generated or shown here.
          </p>
        </div>
      </div>

      <div className="flex gap-1 mt-6 bg-[var(--surface-2)] rounded-lg p-1 w-fit">
        <button
          onClick={() => setTab('single')}
          className={`rounded-md px-4 py-1.5 text-sm font-medium transition-colors ${tab === 'single' ? 'bg-[var(--surface)] shadow-sm text-[var(--text)]' : 'text-[var(--text-muted)]'}`}
        >
          Single User
        </button>
        <button
          onClick={() => setTab('batch')}
          className={`rounded-md px-4 py-1.5 text-sm font-medium transition-colors ${tab === 'batch' ? 'bg-[var(--surface)] shadow-sm text-[var(--text)]' : 'text-[var(--text-muted)]'}`}
        >
          Batch CSV Import
        </button>
      </div>

      {tab === 'single' && (
        <>
          <Card className="mt-4 max-w-lg animate-fade-in-up">
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Full Name</label>
                <input
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[var(--primary)]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[var(--primary)]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Index / Staff ID</label>
                <input
                  value={indexNumber}
                  onChange={(e) => setIndexNumber(e.target.value)}
                  className="w-full rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[var(--primary)]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Role</label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as Role)}
                  className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[var(--primary)]"
                >
                  <option value="patron">Patron</option>
                  <option value="librarian">Librarian</option>
                  <option value="admin">Admin</option>
                </select>
              </div>
              <button
                type="submit"
                disabled={loading}
                className="rounded-lg bg-[var(--primary)] text-white text-sm font-medium px-4 py-2 hover:bg-[var(--primary-hover)] transition-colors disabled:opacity-60"
              >
                {loading ? 'Inviting...' : 'Invite User'}
              </button>
            </form>
          </Card>

          {result && (
            <Card className="mt-4 max-w-lg border-[var(--success)] animate-fade-in-up">
              <div className="flex items-center gap-2 text-sm font-medium text-[var(--success)]">
                <CheckCircle2 size={16} /> Invitation created for {result.email}
              </div>
              <div className="text-xs text-[var(--text-muted)] mt-2">
                The user sets their own password when they open this link. Share it however is convenient —
                it does not rely on outgoing email, so it works even if your project's email quota is exhausted.
              </div>
              {result.action_link ? (
                <div className="mt-2 text-xs font-mono bg-[var(--canvas)] rounded-lg p-3 flex items-center justify-between gap-2 break-all">
                  <span className="flex items-center gap-2">
                    <Link2 size={13} className="shrink-0 text-[var(--primary)]" />
                    {result.action_link}
                  </span>
                  <button
                    onClick={() => copyLink(result.action_link)}
                    className="shrink-0 text-[var(--text-muted)] hover:text-[var(--text)]"
                    title="Copy invite link"
                  >
                    <Copy size={15} />
                  </button>
                </div>
              ) : (
                <div className="text-xs text-[var(--warning)] mt-2">
                  No link was returned — check the admin-invite function logs.
                </div>
              )}
            </Card>
          )}
        </>
      )}

      {tab === 'batch' && (
        <div className="mt-4 max-w-2xl animate-fade-in-up space-y-4">
          <Card>
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div>
                <div className="font-medium">Import from CSV</div>
                <div className="text-xs text-[var(--text-muted)] mt-0.5">
                  Columns: <code className="text-[var(--primary)]">full_name, index_number, email, role</code>
                </div>
              </div>
              <button
                onClick={downloadTemplate}
                className="inline-flex items-center gap-1.5 text-xs text-[var(--primary)] hover:underline"
              >
                <Download size={13} /> Download template
              </button>
            </div>

            <label className="mt-4 flex flex-col items-center justify-center gap-2 border-2 border-dashed border-[var(--border)] rounded-xl py-8 cursor-pointer hover:border-[var(--primary)] transition-colors">
              <Upload size={22} className="text-[var(--text-muted)]" />
              <span className="text-sm text-[var(--text-secondary)]">Click to select a .csv file</span>
              <input type="file" accept=".csv" onChange={handleFile} className="hidden" />
            </label>
          </Card>

          {rows.length > 0 && (
            <Card>
              <div className="flex items-center justify-between mb-3">
                <div className="font-medium flex items-center gap-2">
                  <FileSpreadsheet size={16} /> Preview
                </div>
                <div className="text-xs text-[var(--text-muted)]">
                  <span className="text-[var(--success)]">{validRows.length} valid</span>
                  {invalidRows.length > 0 && <span className="text-[var(--danger)] ml-2">{invalidRows.length} with errors</span>}
                </div>
              </div>
              <div className="max-h-64 overflow-y-auto border border-[var(--border)] rounded-lg">
                <table className="w-full text-xs">
                  <thead className="sticky top-0 bg-[var(--surface-2)]">
                    <tr className="text-left">
                      <th className="px-3 py-2">Row</th>
                      <th className="px-3 py-2">Name</th>
                      <th className="px-3 py-2">Email</th>
                      <th className="px-3 py-2">Role</th>
                      <th className="px-3 py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr key={r._rowNum} className="border-t border-[var(--border)]">
                        <td className="px-3 py-1.5">{r._rowNum}</td>
                        <td className="px-3 py-1.5">{r.full_name || '—'}</td>
                        <td className="px-3 py-1.5">{r.email || '—'}</td>
                        <td className="px-3 py-1.5 capitalize">{r.role || '—'}</td>
                        <td className="px-3 py-1.5">
                          {r._errors.length === 0 ? (
                            <span className="text-[var(--success)]">Ready</span>
                          ) : (
                            <span className="text-[var(--danger)] flex items-center gap-1">
                              <AlertTriangle size={11} /> {r._errors.join(', ')}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <button
                onClick={runImport}
                disabled={importing || validRows.length === 0}
                className="mt-4 rounded-lg bg-[var(--primary)] text-white text-sm font-medium px-4 py-2 hover:bg-[var(--primary-hover)] transition-colors disabled:opacity-60"
              >
                {importing ? `Inviting ${batchProgress}/${validRows.length}...` : `Invite ${validRows.length} Users`}
              </button>
            </Card>
          )}

          {batchResults.length > 0 && (
            <Card>
              <div className="flex items-center justify-between mb-3">
                <div className="font-medium">Invite Summary</div>
                <button
                  onClick={exportLinksCsv}
                  className="inline-flex items-center gap-1.5 text-xs text-[var(--primary)] hover:underline"
                >
                  <Download size={13} /> Export links CSV
                </button>
              </div>
              <div className="max-h-64 overflow-y-auto space-y-1.5">
                {batchResults.map((r, i) => (
                  <div key={i} className="flex items-center justify-between text-xs border-b border-[var(--border)] pb-1.5 last:border-0 gap-2">
                    <span className="shrink-0">{r.email}</span>
                    {r.status === 'created' ? (
                      <button
                        onClick={() => copyLink(r.action_link)}
                        className="font-mono text-[var(--success)] hover:underline truncate flex items-center gap-1"
                        title="Copy invite link"
                      >
                        <Copy size={11} className="shrink-0" /> copy link
                      </button>
                    ) : (
                      <span className="text-[var(--danger)] truncate">{r.error}</span>
                    )}
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      )}
    </AppShell>
  )
}
