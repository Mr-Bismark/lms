import { useEffect, useRef, useState } from 'react'

// Animates from 0 (or the previous value) up to `value` over `durationMs`.
// Purely cosmetic — the underlying data/logic is unchanged, this just makes
// a number landing on screen feel alive instead of popping in static.
export function AnimatedCounter({
  value,
  durationMs = 900,
  prefix = '',
  suffix = '',
  decimals = 0,
}: {
  value: number
  durationMs?: number
  prefix?: string
  suffix?: string
  decimals?: number
}) {
  const [display, setDisplay] = useState(0)
  const fromRef = useRef(0)

  useEffect(() => {
    const from = fromRef.current
    const to = value
    if (from === to) return
    const start = performance.now()
    let raf = 0

    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / durationMs)
      // ease-out cubic
      const eased = 1 - Math.pow(1 - t, 3)
      setDisplay(from + (to - from) * eased)
      if (t < 1) {
        raf = requestAnimationFrame(tick)
      } else {
        fromRef.current = to
      }
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, durationMs])

  return (
    <span>
      {prefix}
      {display.toFixed(decimals)}
      {suffix}
    </span>
  )
}
