import { useEffect, useState, type ReactNode, type CSSProperties } from 'react'
import { NavLink, useNavigate, Link } from 'react-router-dom'
import { Moon, Sun, LogOut, Menu, X, PanelLeftClose, PanelLeftOpen, type LucideIcon } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useTheme } from '../context/ThemeContext'
import { supabase } from '../lib/supabase'

export interface NavItem {
  label: string
  to: string
  icon: LucideIcon
}

// Small "something new" indicator dots shown on sidebar nav items. Kept
// deliberately lightweight (one count query per role, on mount) rather than
// a full realtime system — good enough to draw attention to a page worth
// checking without adding a live-subscription layer.
function useNavBadges(role?: string, userId?: string) {
  const [badges, setBadges] = useState<Record<string, boolean>>({})

  useEffect(() => {
    if (!role || !userId) return
    let cancelled = false
    ;(async () => {
      const next: Record<string, boolean> = {}
      if (role === 'librarian') {
        const { count } = await supabase.from('reservations').select('*', { count: 'exact', head: true }).eq('status', 'pending')
        if (count && count > 0) next['/librarian/desk'] = true
      } else if (role === 'patron') {
        const { count } = await supabase
          .from('notifications')
          .select('*', { count: 'exact', head: true })
          .eq('recipient_id', userId)
          .is('read_at', null)
        if (count && count > 0) next['/patron/loans'] = true
      } else if (role === 'admin') {
        const { count } = await supabase
          .from('loans')
          .select('*', { count: 'exact', head: true })
          .is('returned_at', null)
          .lt('due_at', new Date().toISOString())
        if (count && count > 0) next['/admin/analytics'] = true
      }
      if (!cancelled) setBadges(next)
    })()
    return () => {
      cancelled = true
    }
  }, [role, userId])

  return badges
}

function initials(name?: string) {
  if (!name) return '?'
  return name.split(' ').filter(Boolean).slice(0, 2).map((n) => n[0]?.toUpperCase()).join('')
}

function profilePathFor(role?: string) {
  if (role === 'admin') return '/admin/profile'
  if (role === 'librarian') return '/librarian/profile'
  return '/patron/profile'
}

export function Avatar({ url, name, size = 32 }: { url?: string | null; name?: string; size?: number }) {
  if (url) {
    return (
      <img
        src={url}
        alt={name || 'Avatar'}
        className="rounded-full object-cover shrink-0"
        style={{ width: size, height: size }}
      />
    )
  }
  return (
    <div
      className="rounded-full bg-[var(--primary-soft)] text-[var(--primary)] flex items-center justify-center font-semibold shrink-0"
      style={{ width: size, height: size, fontSize: size * 0.35 }}
    >
      {initials(name)}
    </div>
  )
}

export function AppShell({ children, nav, title }: { children: ReactNode; nav: NavItem[]; title: string }) {
  const { profile, signOut } = useAuth()
  const { dark, toggle } = useTheme()
  const navigate = useNavigate()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [collapsed, setCollapsed] = useState(false)
  const badges = useNavBadges(profile?.role, profile?.id)

  const SidebarContent = (
    <>
      <div className="px-5 py-5 border-b border-[var(--border)] flex items-center gap-2.5 shrink-0">
        <div className="w-8 h-8 rounded-lg gradient-primary flex items-center justify-center text-white font-bold text-sm font-display shrink-0">
          U
        </div>
        <div className="min-w-0">
          <div className="font-semibold tracking-tight font-display leading-none truncate">University LMS</div>
          <div className="text-xs text-[var(--text-muted)] mt-0.5">{title}</div>
        </div>
      </div>
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {nav.map((item) => {
          const Icon = item.icon
          const hasBadge = badges[item.to]
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `relative flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors ${
                  isActive
                    ? 'bg-[var(--primary)] text-white shadow-sm'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--surface-2)]'
                }`
              }
            >
              <span className="relative shrink-0">
                <Icon size={17} />
                {hasBadge && (
                  <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-[var(--warning)] ring-2 ring-[var(--surface)]" />
                )}
              </span>
              {item.label}
            </NavLink>
          )
        })}
      </nav>
      <div className="px-3 py-4 border-t border-[var(--border)] space-y-2 shrink-0">
        <Link
          to={profilePathFor(profile?.role)}
          onClick={() => setMobileOpen(false)}
          className="flex items-center gap-2.5 px-1 py-1.5 rounded-lg hover:bg-[var(--surface-2)] transition-colors"
        >
          <Avatar url={profile?.avatar_url} name={profile?.full_name} size={32} />
          <div className="min-w-0">
            <div className="text-sm font-medium truncate">{profile?.full_name}</div>
            <div className="text-xs text-[var(--text-muted)] truncate capitalize">{profile?.role}</div>
          </div>
        </Link>
        <button
          onClick={toggle}
          className="w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-[var(--text-secondary)] hover:bg-[var(--surface-2)]"
        >
          {dark ? <Sun size={16} /> : <Moon size={16} />}
          {dark ? 'Light mode' : 'Dark mode'}
        </button>
        <button
          onClick={async () => {
            await signOut()
            navigate('/login')
          }}
          className="w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-[var(--danger)] bg-[var(--danger-soft)] hover:opacity-80 transition-opacity"
        >
          <LogOut size={16} />
          Sign out
        </button>
      </div>
    </>
  )

  return (
    // Fixed to the viewport height so the sidebar and header never grow
    // taller than the screen just because the main content is long — the
    // sidebar keeps its own full-height column and only <main> scrolls.
    <div className="h-screen flex bg-[var(--canvas)] text-[var(--text)] overflow-hidden">
      <aside
        className={`hidden md:flex md:flex-col shrink-0 h-screen border-r border-[var(--border)] bg-[var(--surface)] transition-[width] duration-200 overflow-hidden ${
          collapsed ? 'md:w-0 md:border-r-0' : 'md:w-64'
        }`}
      >
        <div className="w-64 h-full flex flex-col">{SidebarContent}</div>
      </aside>

      {mobileOpen && (
        <div className="md:hidden fixed inset-0 z-40 flex">
          <div className="absolute inset-0 bg-black/40" onClick={() => setMobileOpen(false)} />
          <div className="relative flex flex-col w-64 bg-[var(--surface)] h-full animate-fade-in-up">
            <button
              onClick={() => setMobileOpen(false)}
              className="absolute top-4 right-3 text-[var(--text-muted)]"
            >
              <X size={18} />
            </button>
            {SidebarContent}
          </div>
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0 h-screen">
        {/* Static page header — always visible, never scrolls with content. */}
        <header className="flex items-center justify-between px-4 sm:px-6 py-3 border-b border-[var(--border)] bg-[var(--surface)] shrink-0 z-10">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setCollapsed((c) => !c)}
              className="hidden md:flex text-[var(--text-muted)] hover:text-[var(--text)] rounded-lg p-1.5 hover:bg-[var(--surface-2)] transition-colors"
              title={collapsed ? 'Show sidebar' : 'Hide sidebar'}
            >
              {collapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
            </button>
            <button
              onClick={() => setMobileOpen(true)}
              className="md:hidden text-[var(--text)]"
            >
              <Menu size={20} />
            </button>
            <span className="font-semibold font-display md:hidden">University LMS</span>
            <span className="hidden md:inline text-sm text-[var(--text-muted)]">{title}</span>
          </div>
          <Link to={profilePathFor(profile?.role)} className="flex items-center gap-2">
            <Avatar url={profile?.avatar_url} name={profile?.full_name} size={28} />
          </Link>
        </header>
        <main className="flex-1 overflow-y-auto">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 animate-fade-in-up">{children}</div>
        </main>
      </div>
    </div>
  )
}

export function Card({
  children,
  className = '',
  onClick,
  id,
  style,
}: {
  children: ReactNode
  className?: string
  onClick?: () => void
  id?: string
  style?: CSSProperties
}) {
  return (
    <div
      id={id}
      onClick={onClick}
      style={style}
      className={`rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 ${className}`}
    >
      {children}
    </div>
  )
}
