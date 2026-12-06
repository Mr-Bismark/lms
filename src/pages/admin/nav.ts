import { LayoutDashboard, Users, UserPlus, BarChart3, Settings, BookOpenCheck, Activity } from 'lucide-react'

// Admin manages people + system-wide configuration only. Cataloging and
// circulation (checkout/return) are librarian responsibilities — see
// src/pages/librarian/nav.ts. Keeping these separate is a deliberate
// role-separation decision, not an oversight: see App.tsx ProtectedRoute
// `allow` lists for the enforcement, and RLS policies for the backend
// enforcement of the same boundary.
export const adminNav = [
  { label: 'Dashboard', to: '/admin/dashboard', icon: LayoutDashboard },
  { label: 'Analytics', to: '/admin/analytics', icon: BarChart3 },
  { label: 'Activity', to: '/admin/activity', icon: Activity },
  { label: 'User Directory', to: '/admin/users', icon: Users },
  { label: 'Provisioning', to: '/admin/provision', icon: UserPlus },
  { label: 'Settings', to: '/admin/settings', icon: Settings },
  { label: 'User Guide', to: '/admin/guide', icon: BookOpenCheck },
]
