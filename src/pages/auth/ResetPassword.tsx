import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { Eye, EyeOff, ShieldCheck } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useToast } from '../../context/ToastContext'

// Reached from either:
//   - an admin's "invite" link (new user, sets their password for the first time), or
//   - the "forgot password" recovery email link.
// In both cases Supabase's client SDK detects the token in the URL on load
// and exchanges it for a temporary session automatically (detectSessionInUrl
// is on by default), so by the time this page mounts there is a valid
// session and we only need to collect + set the new password.
export default function ResetPassword() {
  const [ready, setReady] = useState(false)
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()
  const { push } = useToast()

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setReady(!!data.session)
    })
  }, [])

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (password.length < 8) {
      push('error', 'Password must be at least 8 characters')
      return
    }
    if (password !== confirm) {
      push('error', 'Passwords do not match')
      return
    }
    setLoading(true)
    const { error } = await supabase.auth.updateUser({ password })
    setLoading(false)
    if (error) {
      push('error', error.message)
      return
    }
    push('success', 'Password set. Redirecting...')
    navigate('/redirect')
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-6 py-12 bg-[var(--canvas)]">
      <div className="w-full max-w-sm animate-fade-in-up">
        <div className="rounded-full bg-[var(--primary-soft)] w-12 h-12 flex items-center justify-center mb-4">
          <ShieldCheck size={20} className="text-[var(--primary)]" />
        </div>
        <div className="mb-6">
          <div className="text-xl font-semibold font-display text-[var(--text)]">Set your password</div>
          <div className="text-sm text-[var(--text-muted)] mt-1">Choose a password to finish securing your account.</div>
        </div>

        {!ready ? (
          <div className="text-sm text-[var(--text-muted)]">
            This link is invalid or has expired. Request a new one from{' '}
            <a href="/forgot-password" className="text-[var(--primary)] hover:underline">
              the password reset page
            </a>
            .
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">New password</label>
              <div className="relative">
                <input
                  type={showPw ? 'text' : 'password'}
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 pr-10 text-sm outline-none focus:ring-2 focus:ring-[var(--primary)] transition-shadow"
                  placeholder="At least 8 characters"
                />
                <button
                  type="button"
                  onClick={() => setShowPw((s) => !s)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
                >
                  {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">Confirm password</label>
              <input
                type={showPw ? 'text' : 'password'}
                required
                minLength={8}
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 text-sm outline-none focus:ring-2 focus:ring-[var(--primary)] transition-shadow"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-[var(--primary)] text-white text-sm font-medium py-2.5 hover:bg-[var(--primary-hover)] transition-colors disabled:opacity-60"
            >
              {loading ? 'Saving...' : 'Save password & continue'}
            </button>
          </form>
        )}
      </div>
    </div>
  )
}
