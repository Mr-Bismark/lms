import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'

export default function RoleRedirect() {
  const { profile, loading } = useAuth()
  const navigate = useNavigate()

  useEffect(() => {
    if (loading) return
    if (!profile) return
    if (profile.role === 'admin') navigate('/admin/dashboard', { replace: true })
    else if (profile.role === 'librarian') navigate('/librarian/dashboard', { replace: true })
    else navigate('/patron/dashboard', { replace: true })
  }, [profile, loading, navigate])

  return (
    <div className="flex h-screen items-center justify-center text-[var(--text-muted)]">
      Loading your dashboard...
    </div>
  )
}
