import { useEffect, useState } from 'react'
import { Wrench, LogOut } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'

// Polled rather than subscribed to realtime — a simple, low-effort way to
// pick up an admin flipping the flag without needing a websocket channel.
// Re-checks on mount and every 60s; good enough for a "the library is
// closed for maintenance" banner, which isn't a second-by-second concern.
export function useMaintenanceMode() {
  const [maintenance, setMaintenance] = useState(false)
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    let cancelled = false
    const check = async () => {
      const { data } = await supabase.from('library_policies').select('value').eq('key', 'maintenance_mode').maybeSingle()
      if (!cancelled) {
        setMaintenance(Number(data?.value ?? 0) === 1)
        setLoaded(true)
      }
    }
    check()
    const interval = setInterval(check, 60000)
    return () => {
      cancelled = true
      clearInterval(interval)
    }
  }, [])

  return { maintenance, loaded }
}

export function MaintenanceScreen() {
  const { signOut } = useAuth()
  return (
    <div className="h-screen flex items-center justify-center bg-[var(--canvas)] text-[var(--text)] px-4">
      <div className="max-w-sm text-center">
        <div className="w-14 h-14 rounded-2xl bg-[var(--warning-soft)] text-[var(--warning)] flex items-center justify-center mx-auto mb-5">
          <Wrench size={24} />
        </div>
        <h1 className="text-xl font-semibold font-display">Under maintenance</h1>
        <p className="text-sm text-[var(--text-muted)] mt-2 leading-relaxed">
          University LMS is briefly offline for scheduled maintenance. Please check back shortly — your account and
          data are unaffected.
        </p>
        <button
          onClick={signOut}
          className="inline-flex items-center gap-1.5 mt-6 text-sm text-[var(--text-muted)] hover:text-[var(--text)] transition-colors"
        >
          <LogOut size={14} /> Sign out
        </button>
      </div>
    </div>
  )
}
