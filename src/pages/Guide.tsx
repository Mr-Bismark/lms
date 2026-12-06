import { useState } from 'react'
import { BookOpenCheck } from 'lucide-react'
import { AppShell, Card } from '../components/AppShell'
import type { NavItem } from '../components/AppShell'
import type { GuideSection } from './guideContent'

export default function Guide({ nav, title, sections }: { nav: NavItem[]; title: string; sections: GuideSection[] }) {
  const [active, setActive] = useState(0)

  return (
    <AppShell nav={nav} title={title}>
      <div className="flex items-center gap-3">
        <div className="rounded-lg bg-[var(--primary-soft)] w-10 h-10 flex items-center justify-center">
          <BookOpenCheck size={18} className="text-[var(--primary)]" />
        </div>
        <div>
          <h1 className="text-2xl font-semibold font-display">User Guide</h1>
          <p className="text-sm text-[var(--text-muted)]">Everything you can do on this account, explained step by step.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[200px_1fr] gap-6 mt-6">
        <div className="hidden lg:block">
          <div className="sticky top-6 space-y-1">
            {sections.map((s, i) => {
              const Icon = s.icon
              return (
                <button
                  key={s.title}
                  onClick={() => document.getElementById(`guide-${i}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                  className="w-full flex items-center gap-2 text-left text-xs px-2.5 py-2 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--surface-2)] hover:text-[var(--text)] transition-colors"
                >
                  <Icon size={14} className="shrink-0" />
                  <span className="truncate">{s.title}</span>
                </button>
              )
            })}
          </div>
        </div>

        <div className="space-y-4 min-w-0">
          {sections.map((s, i) => {
            const Icon = s.icon
            return (
              <Card key={s.title} id={`guide-${i}`} className="scroll-mt-6">
                <div className="flex items-center gap-3 mb-2">
                  <div className="rounded-lg bg-[var(--primary-soft)] w-9 h-9 flex items-center justify-center shrink-0">
                    <Icon size={16} className="text-[var(--primary)]" />
                  </div>
                  <div className="font-semibold font-display">{s.title}</div>
                </div>
                <p className="text-sm text-[var(--text-secondary)] leading-relaxed">{s.intro}</p>

                {s.steps && (
                  <div className="mt-4 space-y-3">
                    {s.steps.map((st, si) => (
                      <div key={si} className="flex gap-3">
                        <div className="w-5 h-5 rounded-full bg-[var(--primary-soft)] text-[var(--primary)] text-[10px] font-semibold flex items-center justify-center shrink-0 mt-0.5">
                          {si + 1}
                        </div>
                        <div className="text-sm">
                          <span className="font-medium">{st.step}.</span>{' '}
                          <span className="text-[var(--text-secondary)]">{st.detail}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {s.notes && (
                  <div className="mt-4 space-y-2">
                    {s.notes.map((n, ni) => (
                      <div key={ni} className="text-xs rounded-lg bg-[var(--warning-soft)] text-[var(--warning)] px-3 py-2 leading-relaxed">
                        {n}
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            )
          })}
        </div>
      </div>
    </AppShell>
  )
}
