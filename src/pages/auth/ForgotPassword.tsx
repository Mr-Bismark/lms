import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, KeyRound, CheckCircle2 } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useToast } from '../../context/ToastContext'

export default function ForgotPassword() {
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)
  const { push } = useToast()

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setLoading(true)
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    })
    setLoading(false)
    if (error) {
      push('error', error.message)
      return
    }
    // Always show success, whether or not the email exists — avoids
    // leaking which addresses are registered.
    setSent(true)
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-6 py-12 bg-[var(--canvas)]">
      <div className="w-full max-w-sm animate-fade-in-up">
        <Link to="/login" className="inline-flex items-center gap-1.5 text-sm text-[var(--text-muted)] mb-6">
          <ArrowLeft size={14} /> Back to sign in
        </Link>

        {sent ? (
          <div className="text-center">
            <div className="rounded-full bg-[var(--success-soft)] w-12 h-12 flex items-center justify-center mx-auto mb-4">
              <CheckCircle2 size={22} className="text-[var(--success)]" />
            </div>
            <div className="text-lg font-semibold font-display">Check your email</div>
            <p className="text-sm text-[var(--text-muted)] mt-2">
              If an account exists for <span className="font-medium text-[var(--text)]">{email}</span>, a
              password reset link is on its way. It can take a few minutes to arrive.
            </p>
          </div>
        ) : (
          <>
            <div className="rounded-full bg-[var(--primary-soft)] w-12 h-12 flex items-center justify-center mb-4">
              <KeyRound size={20} className="text-[var(--primary)]" />
            </div>
            <div className="mb-6">
              <div className="text-xl font-semibold font-display text-[var(--text)]">Reset your password</div>
              <div className="text-sm text-[var(--text-muted)] mt-1">
                Enter the email on your account and we'll send you a reset link.
              </div>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 text-sm outline-none focus:ring-2 focus:ring-[var(--primary)] transition-shadow"
                  placeholder="you@example.com"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-lg bg-[var(--primary)] text-white text-sm font-medium py-2.5 hover:bg-[var(--primary-hover)] transition-colors disabled:opacity-60"
              >
                {loading ? 'Sending...' : 'Send reset link'}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  )
}
