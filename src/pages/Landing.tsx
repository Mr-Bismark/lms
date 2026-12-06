import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import {
  BookOpen,
  Users,
  BarChart3,
  ShieldCheck,
  Clock,
  ArrowRight,
  Library,
  Search,
  Send,
  PackageCheck,
  ScanLine,
  BadgeCheck,
  LineChart,
  Check,
  Bell,
  Sparkles,
} from 'lucide-react'
import { BookCover } from '../components/BookCover'
import { Carousel } from '../components/Carousel'
import { AnimatedCounter } from '../components/AnimatedCounter'

const FEATURES = [
  {
    icon: Library,
    title: 'Full Catalog Control',
    desc: 'Track every title and physical copy — barcode, condition, location, and live availability.',
  },
  {
    icon: Clock,
    title: 'Real-Time Circulation',
    desc: 'Checkout and return are atomic transactions, so copy status and loan records never drift out of sync.',
  },
  {
    icon: ShieldCheck,
    title: 'Role-Based Security',
    desc: 'Enforced at the database level with Row Level Security — not just hidden buttons in the UI.',
  },
  {
    icon: BarChart3,
    title: 'Live Analytics',
    desc: 'See active loans, overdue fines, and catalog trends the moment they happen.',
  },
]

const SAMPLE_TITLES = [
  { title: 'Introduction to Algorithms', author: 'Cormen et al.' },
  { title: 'Principles of Economics', author: 'N. Gregory Mankiw' },
  { title: 'Organic Chemistry', author: 'Paula Bruice' },
  { title: 'Structural Analysis', author: 'R.C. Hibbeler' },
]

const PATRON_STEPS = [
  { icon: Search, title: 'Browse the catalog', desc: 'Search titles by name, author, or category and see live availability.' },
  { icon: Send, title: 'Request a loan', desc: 'Tap "Request Loan" on any available title — no queuing at a desk.' },
  { icon: BadgeCheck, title: 'Get approved', desc: 'A librarian reviews and approves your request; you\'re notified either way.' },
  { icon: Clock, title: 'Return & repeat', desc: 'Return at the desk when you\'re done, and request again any time you need it.' },
]

const LIBRARIAN_STEPS = [
  { icon: PackageCheck, title: 'Manage the catalog', desc: 'Add titles, register copies by barcode, and restock or withdraw as needed.' },
  { icon: BadgeCheck, title: 'Approve or reject requests', desc: 'Review incoming loan requests and issue the copy with a barcode scan.' },
  { icon: ScanLine, title: 'Run the circulation desk', desc: 'Check books in and out directly, and send return reminders for overdue items.' },
  { icon: LineChart, title: 'Watch it in real time', desc: 'Dashboards track checkouts, returns, and overdue items as they happen.' },
]

const STATS = [
  { value: 3, suffix: '', label: 'User roles' },
  { value: 100, suffix: '%', label: 'Row-level secured' },
  { value: 4, suffix: '', label: 'Loan states tracked' },
]

function MockupSlide({ children }: { children: ReactNode }) {
  return (
    <div className="h-full flex items-center justify-center px-8 py-10 sm:px-14 sm:py-14">
      <div className="w-full max-w-sm rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-xl p-5">{children}</div>
    </div>
  )
}

export default function Landing() {
  const [audience, setAudience] = useState<'patron' | 'librarian'>('patron')
  const steps = audience === 'patron' ? PATRON_STEPS : LIBRARIAN_STEPS

  const slides = [
    <MockupSlide key="request">
      <div className="flex items-center gap-3 mb-4">
        <BookCover title="Introduction to Algorithms" author="Cormen et al." className="w-12 h-16 shrink-0" />
        <div className="min-w-0">
          <div className="font-medium font-display text-sm truncate">Introduction to Algorithms</div>
          <div className="text-xs text-[var(--text-muted)] truncate">Cormen et al.</div>
          <span className="inline-block mt-1 text-[10px] font-medium text-[var(--success)] bg-[var(--success-soft)] rounded-full px-2 py-0.5">
            3 available
          </span>
        </div>
      </div>
      <div className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--success)] text-white text-xs font-medium px-3.5 py-2">
        <Check size={13} /> Requested!
      </div>
      <p className="text-xs text-[var(--text-muted)] mt-3 leading-relaxed">
        One tap sends a request straight to library staff — no queueing at a desk.
      </p>
    </MockupSlide>,
    <MockupSlide key="approve">
      <div className="text-xs text-[var(--text-muted)] mb-1">Loan request</div>
      <div className="font-medium font-display text-sm mb-3">Organic Chemistry</div>
      <div className="flex items-center gap-2.5 mb-4">
        <div className="w-8 h-8 rounded-full bg-[var(--primary-soft)] text-[var(--primary)] flex items-center justify-center text-xs font-semibold">
          NA
        </div>
        <div>
          <div className="text-xs font-medium">Nana Ama Asantewaa</div>
          <div className="text-[10px] text-[var(--text-muted)]">Requested 2 minutes ago</div>
        </div>
      </div>
      <div className="flex gap-2">
        <div className="flex-1 text-center rounded-lg bg-[var(--success)] text-white text-xs font-medium px-3 py-2">Approve &amp; issue</div>
        <div className="rounded-lg bg-[var(--danger-soft)] text-[var(--danger)] text-xs font-medium px-3 py-2">Reject</div>
      </div>
      <p className="text-xs text-[var(--text-muted)] mt-3 leading-relaxed">Librarians pick the copy and issue it — approved in seconds.</p>
    </MockupSlide>,
    <MockupSlide key="live">
      <div className="flex items-center justify-between mb-4">
        <span className="text-xs font-medium text-[var(--text-secondary)]">Dashboard</span>
        <span className="inline-flex items-center gap-1.5 text-[10px] font-medium text-[var(--success)]">
          <span className="w-1.5 h-1.5 rounded-full bg-[var(--success)] animate-glow-pulse" /> Live
        </span>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-lg bg-[var(--surface-2)] p-3">
          <div className="text-[10px] text-[var(--text-muted)]">Active Loans</div>
          <div className="text-xl font-semibold font-display mt-1">
            <AnimatedCounter value={24} />
          </div>
        </div>
        <div className="rounded-lg bg-[var(--surface-2)] p-3">
          <div className="text-[10px] text-[var(--text-muted)]">Checked Out Today</div>
          <div className="text-xl font-semibold font-display mt-1">
            <AnimatedCounter value={7} />
          </div>
        </div>
      </div>
      <p className="text-xs text-[var(--text-muted)] mt-3 leading-relaxed">
        Every checkout, return, and request updates on screen instantly — no refresh needed.
      </p>
    </MockupSlide>,
  ]

  return (
    <div className="min-h-screen mesh-bg text-[var(--text)]">
      <header className="sticky top-0 z-20 backdrop-blur-md bg-[var(--canvas)]/75 border-b border-[var(--border)]">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg gradient-primary flex items-center justify-center text-white font-bold text-sm font-display">
              U
            </div>
            <span className="font-semibold font-display">University LMS</span>
          </div>
          <Link
            to="/login"
            className="btn-glow rounded-lg bg-[var(--primary)] text-white text-sm font-medium px-4 py-2 hover:bg-[var(--primary-hover)] transition-colors"
          >
            Sign in
          </Link>
        </div>
      </header>

      <section className="max-w-6xl mx-auto px-6 pt-14 pb-16 grid grid-cols-1 lg:grid-cols-2 gap-10 items-center">
        <div className="animate-fade-in-up">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[var(--primary-soft)] text-[var(--primary)] text-xs font-medium px-3 py-1 mb-5">
            <Sparkles size={12} /> Automated Library Management
          </div>
          <h1 className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight leading-[1.1]">
            Run your library <span className="gradient-text">without the paperwork.</span>
          </h1>
          <p className="text-[var(--text-secondary)] mt-5 text-lg max-w-lg">
            Catalog, circulation, fines, and reporting — one system for admins, librarians, and
            patrons, backed by a real-time secure database.
          </p>
          <div className="flex flex-wrap items-center gap-3 mt-8">
            <Link
              to="/login"
              className="btn-glow inline-flex items-center gap-2 rounded-lg bg-[var(--primary)] text-white text-sm font-medium px-5 py-3 hover:bg-[var(--primary-hover)] transition-colors"
            >
              Get started <ArrowRight size={16} />
            </Link>
          </div>

          <div className="grid grid-cols-3 gap-4 mt-12 max-w-md">
            {STATS.map((s, i) => (
              <div key={s.label} className="animate-count-in" style={{ animationDelay: `${i * 120}ms` }}>
                <div className="text-2xl sm:text-3xl font-bold font-display gradient-text">
                  <AnimatedCounter value={s.value} suffix={s.suffix} durationMs={1200} />
                </div>
                <div className="text-xs text-[var(--text-muted)] mt-1 leading-snug">{s.label}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="relative animate-fade-in-up">
          <div
            className="absolute -top-8 -right-8 w-40 h-40 rounded-full bg-[var(--accent)]/20 blur-3xl pointer-events-none"
            aria-hidden
          />
          <div className="grid grid-cols-2 gap-4 relative">
            {SAMPLE_TITLES.map((b, i) => (
              <BookCover
                key={b.title}
                title={b.title}
                author={b.author}
                className={`h-40 shadow-xl animate-float ${i % 2 === 1 ? 'mt-8' : ''}`}
                style={{ animationDelay: `${i * 0.4}s`, ['--float-rot' as string]: i % 2 === 0 ? '-1.5deg' : '1.5deg' }}
              />
            ))}
          </div>
        </div>
      </section>

      <section className="max-w-4xl mx-auto px-6 pb-20">
        <div className="text-center max-w-lg mx-auto mb-8">
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">See it in action</h2>
          <p className="text-[var(--text-muted)] mt-2 text-sm">A quick look at the moments that matter most, day to day.</p>
        </div>
        <Carousel slides={slides} className="animate-scale-in" />
      </section>

      <section className="max-w-6xl mx-auto px-6 pb-20">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {FEATURES.map((f, i) => (
            <div
              key={f.title}
              className="card-interactive rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 animate-slide-in-left"
              style={{ animationDelay: `${i * 80}ms` }}
            >
              <div className="rounded-lg gradient-primary w-9 h-9 flex items-center justify-center mb-3">
                <f.icon size={17} className="text-white" />
              </div>
              <div className="font-medium font-display">{f.title}</div>
              <div className="text-sm text-[var(--text-muted)] mt-1.5 leading-relaxed">{f.desc}</div>
            </div>
          ))}
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-6 pb-20">
        <div className="text-center max-w-xl mx-auto mb-8">
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">How it works</h2>
          <p className="text-[var(--text-muted)] mt-2 text-sm">New here? A quick walkthrough of what you'll do day to day.</p>
          <div className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface)] p-1 mt-5">
            <button
              onClick={() => setAudience('patron')}
              className={`rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
                audience === 'patron' ? 'bg-[var(--primary)] text-white' : 'text-[var(--text-muted)] hover:text-[var(--text)]'
              }`}
            >
              For Patrons
            </button>
            <button
              onClick={() => setAudience('librarian')}
              className={`rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
                audience === 'librarian' ? 'bg-[var(--primary)] text-white' : 'text-[var(--text-muted)] hover:text-[var(--text)]'
              }`}
            >
              For Librarians
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {steps.map((s, i) => (
            <div
              key={`${audience}-${s.title}`}
              className="card-interactive relative rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 animate-scale-in"
              style={{ animationDelay: `${i * 90}ms` }}
            >
              <div className="flex items-center gap-2 mb-3">
                <div className="rounded-lg bg-[var(--primary-soft)] w-9 h-9 flex items-center justify-center">
                  <s.icon size={17} className="text-[var(--primary)]" />
                </div>
                <span className="text-xs font-semibold text-[var(--text-muted)]">Step {i + 1}</span>
              </div>
              <div className="font-medium font-display">{s.title}</div>
              <div className="text-sm text-[var(--text-muted)] mt-1.5 leading-relaxed">{s.desc}</div>
              {i < steps.length - 1 && (
                <div className="hidden lg:block absolute top-1/2 -right-2.5 -translate-y-1/2 text-[var(--border)]">
                  <ArrowRight size={16} />
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-6 pb-20">
        <div className="gradient-animated rounded-2xl px-8 py-12 sm:px-14 sm:py-14 text-center relative overflow-hidden">
          <div className="relative">
            <Bell size={22} className="text-white/80 mx-auto mb-4" />
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">Ready to get started?</h2>
            <p className="text-white/80 mt-2 text-sm max-w-md mx-auto">
              Sign in to your account — admins, librarians, and patrons all start here.
            </p>
            <Link
              to="/login"
              className="btn-glow inline-flex items-center gap-2 mt-6 rounded-lg bg-white text-[var(--primary)] text-sm font-semibold px-5 py-3 hover:opacity-90 transition-opacity"
            >
              Sign in <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      </section>

      <footer className="max-w-6xl mx-auto px-6 py-8 border-t border-[var(--border)] text-xs text-[var(--text-muted)] flex flex-wrap gap-2 justify-between">
        <span>University LMS v3.3</span>
        <span className="flex items-center gap-1.5">
          <Users size={12} /> Built with React, Supabase &amp; PostgreSQL
        </span>
      </footer>
    </div>
  )
}
