import { useEffect, useRef, useState } from 'react'

// Enlarge the existing stage in place. Keeping its canvas, text probe and
// controls mounted preserves the rig, pagination offset and playback clock.
export default function useStageFocus() {
  const stage = useRef(null)
  const toggle = useRef(null)
  const [expanded, setExpanded] = useState(false)
  useEffect(() => {
    if (!expanded) return
    const element = stage.current
    const trigger = toggle.current
    const hidden = []
    for (let parent = element; parent && parent !== document.body; parent = parent.parentElement) {
      for (const sibling of parent.parentElement.children) {
        if (sibling === parent || !(sibling instanceof HTMLElement) || sibling.inert) continue
        sibling.inert = true
        hidden.push(sibling)
      }
    }
    const root = document.documentElement
    const overflow = root.style.overflow
    root.style.overflow = 'hidden'
    element.querySelector('.cx-screen').focus({ preventScroll:true })
    const escape = event => {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      event.preventDefault()
      setExpanded(false)
    }
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('keydown', escape)
      for (const sibling of hidden) sibling.inert = false
      root.style.overflow = overflow
      if (trigger.isConnected) trigger.focus({ preventScroll:true })
    }
  }, [expanded])
  return { stage, toggle, expanded, setExpanded }
}
