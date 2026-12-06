import { BookOpen } from 'lucide-react'
import type { CSSProperties } from 'react'

const PALETTES: [string, string][] = [
  ['#6366F1', '#8B5CF6'],
  ['#EC4899', '#F97316'],
  ['#059669', '#0EA5E9'],
  ['#F59E0B', '#EF4444'],
  ['#8B5CF6', '#EC4899'],
  ['#0EA5E9', '#6366F1'],
  ['#10B981', '#22D3EE'],
  ['#F43F5E', '#F59E0B'],
]

function hashString(str: string): number {
  let hash = 0
  for (let i = 0; i < str.length; i++) {
    hash = (hash << 5) - hash + str.charCodeAt(i)
    hash |= 0
  }
  return Math.abs(hash)
}

export function paletteFor(seed: string): [string, string] {
  return PALETTES[hashString(seed) % PALETTES.length]
}

export function BookCover({
  title,
  author,
  className = '',
  style,
}: {
  title: string
  author?: string
  className?: string
  style?: CSSProperties
}) {
  const [from, to] = paletteFor(title)
  return (
    <div
      className={`relative overflow-hidden rounded-lg flex flex-col justify-between p-3 shrink-0 ${className}`}
      style={{ background: `linear-gradient(155deg, ${from}, ${to})`, ...style }}
    >
      <div className="absolute -right-4 -top-4 opacity-20">
        <BookOpen size={64} color="white" />
      </div>
      <div className="relative">
        <div className="text-white text-[11px] font-semibold leading-tight font-display line-clamp-4">{title}</div>
      </div>
      {author && <div className="relative text-white/80 text-[9px] truncate">{author}</div>}
    </div>
  )
}
