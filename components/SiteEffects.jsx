import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { settle, unit } from '../lib/motion.mjs'

const Motion = createContext({ enabled: false, toggle: () => {} })

export function useMotion() {
  return useContext(Motion)
}

// Follow the platform until the reader explicitly switches for this visit.
// A live change to the system preference always takes precedence.
export default function SiteEffects({ children }) {
  const [enabled, setEnabled] = useState(false)
  useEffect(() => {
    const media = matchMedia('(prefers-reduced-motion: reduce)')
    const sync = () => setEnabled(!media.matches)
    sync()
    media.addEventListener('change', sync)
    return () => media.removeEventListener('change', sync)
  }, [])
  useEffect(() => {
    document.documentElement.dataset.motion = enabled ? 'on' : 'off'
  }, [enabled])
  return <Motion.Provider value={{ enabled, toggle: () => setEnabled(on => !on) }}>
    {children}
  </Motion.Provider>
}

// Read the document's native position. Only in-view illustrations receive
// transform variables. Text, links and the document itself never move here.
export function usePlateMotion() {
  const ref = useRef(null)
  const { enabled } = useMotion()
  useEffect(() => {
    const node = ref.current
    if (!enabled || !node) return
    let frame = 0, active = false, changed = true, last = 0
    let tilt = 0, target = 0, speed = 0
    const draw = now => {
      frame = 0
      if (!active || document.hidden) return
      if (changed) {
        const rect = node.getBoundingClientRect()
        const travel = unit((innerHeight - rect.top) / (innerHeight + rect.height))
        node.style.setProperty('--pass', travel.toFixed(4))
        changed = false
      }
      const next = settle(tilt, speed, target, last ? (now-last)/1000 : 0)
      last = now
      tilt = next.position
      speed = next.velocity
      node.style.setProperty('--tilt', tilt.toFixed(4))
      if (!next.done) frame = requestAnimationFrame(draw)
      else last = 0
    }
    const schedule = () => {
      if (!frame && active && !document.hidden) frame = requestAnimationFrame(draw)
    }
    const update = () => { changed = true; schedule() }
    const move = event => {
      if (event.pointerType !== 'mouse') return
      const rect = node.getBoundingClientRect()
      target = unit((event.clientX - rect.left) / rect.width) * 2 - 1
      schedule()
    }
    const reset = () => { target = 0; schedule() }
    const observer = new IntersectionObserver(([entry]) => {
      active = entry.isIntersecting
      if (active) update()
      else target = speed = last = tilt = 0
    })
    observer.observe(node)
    window.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    document.addEventListener('visibilitychange', update)
    node.addEventListener('pointermove', move, { passive: true })
    node.addEventListener('pointerleave', reset)
    return () => {
      observer.disconnect()
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
      document.removeEventListener('visibilitychange', update)
      node.removeEventListener('pointermove', move)
      node.removeEventListener('pointerleave', reset)
      node.style.removeProperty('--pass')
      node.style.removeProperty('--tilt')
    }
  }, [enabled])
  return ref
}
