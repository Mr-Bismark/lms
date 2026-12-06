import { Navigate } from 'react-router-dom'
import type { ReactNode } from 'react'
import { useAuth } from '../context/AuthContext'
import { useMaintenanceMode, MaintenanceScreen } from '../components/MaintenanceGate'
import type { Role } from '../types'

export function ProtectedRoute({ children, allow }: { children: ReactNode; allow: Role[] }) {
  const { session, profile, loading } = useAuth()
  const { maintenance, loaded } = useMaintenanceMode()

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center text-[var(--text-muted)]">
        Loading...
      </div>
    )
  }

  if (!session) return <Navigate to="/login" replace />
  if (!profile) {
    return (
      <div className="flex h-screen items-center justify-center text-[var(--text-muted)]">
        Setting up your account...
      </div>
    )
  }
  // Admins always get through, even during maintenance, so there's always a
  // way to turn it back off.
  if (loaded && maintenance && profile.role !== 'admin') {
    return <MaintenanceScreen />
  }
  if (!allow.includes(profile.role)) {
    const home = profile.role === 'admin' ? '/admin/dashboard' : profile.role === 'librarian' ? '/librarian/dashboard' : '/patron/dashboard'
    return <Navigate to={home} replace />
  }

  return <>{children}</>
}
