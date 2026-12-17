import { useEffect, useRef, useState } from 'react'
import { money } from '../domain'

export function AnimatedMoney({ value, duration = 520 }: { value: number; duration?: number }) {
  const [display, setDisplay] = useState(value)
  const prevRef = useRef(value)

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

    const from = prevRef.current
    prevRef.current = value

    if (prefersReduced || from === value) {
      setDisplay(value)
      return
    }

    let raf = 0
    const start = performance.now()
    const delta = value - from

    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration)
      const eased = 1 - Math.pow(1 - t, 3)
      setDisplay(Math.round(from + delta * eased))
      if (t < 1) {
        raf = requestAnimationFrame(tick)
      }
    }

    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [value, duration])

  return <>{money(display)}</>
}
