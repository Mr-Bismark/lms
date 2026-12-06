import { LayoutDashboard, BookOpen, BookMarked, Receipt, BookOpenCheck } from 'lucide-react'

export const patronNav = [
  { label: 'Dashboard', to: '/patron/dashboard', icon: LayoutDashboard },
  { label: 'Catalog', to: '/patron/catalog', icon: BookOpen },
  { label: 'My Loans', to: '/patron/loans', icon: BookMarked },
  { label: 'Fines', to: '/patron/fines', icon: Receipt },
  { label: 'User Guide', to: '/patron/guide', icon: BookOpenCheck },
]
