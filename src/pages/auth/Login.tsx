import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { BookOpen, Eye, EyeOff, ArrowLeft } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useToast } from '../../context/ToastContext'

export default function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()
  const { push } = useToast()

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setLoading(true)
    const { data, error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) {
      setLoading(false)
      push('error', error.message)
      return
    }
    if (data.session) {
      // Check suspension status before navigating anywhere, so a suspended
      // account never even flashes their dashboard before being kicked back
      // out — AuthContext would catch it a moment later regardless, but
      // checking here gives a clear message instead of a jarring redirect.
      const { data: profileRow } = await supabase.from('profiles').select('status').eq('id', data.session.user.id).single()
      if (profileRow?.status === 'suspended') {
        await supabase.auth.signOut()
        setLoading(false)
        push('error', 'Your account has been suspended. Contact the library administrator for help.')
        return
      }
      navigate('/redirect')
    }
    setLoading(false)
  }

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-2">
      <div className="hidden lg:flex flex-col justify-between gradient-hero p-10 relative overflow-hidden">
        <Link to="/" className="flex items-center gap-2.5 z-10">
          <div className="w-8 h-8 rounded-lg gradient-primary flex items-center justify-center text-white font-bold text-sm font-display">
            U
          </div>
          <span className="font-semibold font-display">University LMS</span>
        </Link>
        <div className="z-10">
          <div className="rounded-full bg-[var(--primary-soft)] w-14 h-14 flex items-center justify-center mb-5">
            <BookOpen size={26} className="text-[var(--primary)]" />
          </div>
          <h2 className="font-display text-3xl font-bold leading-tight max-w-sm">
            Everything your library needs, in one place.
          </h2>
          <p className="text-[var(--text-secondary)] mt-3 max-w-sm">
            Catalog, circulation, fines and reporting — built for admins, librarians, and patrons alike.
          </p>
        </div>
        <div className="text-xs text-[var(--text-muted)] z-10">© University LMS v3</div>
      </div>

      <div className="flex items-center justify-center px-6 py-12 bg-[var(--canvas)]">
        <div className="w-full max-w-sm animate-fade-in-up">
          <Link to="/" className="lg:hidden inline-flex items-center gap-1.5 text-sm text-[var(--text-muted)] mb-6">
            <ArrowLeft size={14} /> Back
          </Link>
          <div className="mb-8">
            <div className="text-xl font-semibold font-display text-[var(--text)]">Welcome back</div>
            <div className="text-sm text-[var(--text-muted)] mt-1">Sign in to your library account</div>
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
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">Password</label>
              <div className="relative">
                <input
                  type={showPw ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 pr-10 text-sm outline-none focus:ring-2 focus:ring-[var(--primary)] transition-shadow"
                  placeholder="••••••••"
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
            <div className="flex justify-end -mt-1">
              <Link to="/forgot-password" className="text-xs text-[var(--primary)] hover:underline">
                Forgot password?
              </Link>
            </div>
            <button
              type="submit"
              disabled={loading}
              className="btn-glow w-full rounded-lg bg-[var(--primary)] text-white text-sm font-medium py-2.5 hover:bg-[var(--primary-hover)] transition-colors disabled:opacity-60"
            >
              {loading ? 'Signing in...' : 'Sign in'}
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}
