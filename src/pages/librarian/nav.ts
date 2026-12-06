import { LayoutDashboard, BookMarked, Library, BookOpenCheck, Activity, Archive } from 'lucide-react'

export const librarianNav = [
  { label: 'Dashboard', to: '/librarian/dashboard', icon: LayoutDashboard },
  { label: 'Circulation Desk', to: '/librarian/desk', icon: BookMarked },
  { label: 'Inventory', to: '/librarian/inventory', icon: Library },
  { label: 'Archive', to: '/librarian/archive', icon: Archive },
  { label: 'Activity', to: '/librarian/activity', icon: Activity },
  { label: 'User Guide', to: '/librarian/guide', icon: BookOpenCheck },
]
