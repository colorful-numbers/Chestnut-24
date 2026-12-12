import { useLayoutEffect, useRef, useState } from 'react'
import { paginateDialogue } from '../../lib/narrative/dialogue.mjs'

export default function useDialoguePages(text, enabled, active) {
  const textRef = useRef(null)
  const [layout, setLayout] = useState(null)
  useLayoutEffect(() => {
    const node = textRef.current
    if (!enabled || !active || !node) return undefined
    const probe = document.createElement('p')
    probe.setAttribute('aria-hidden','true')
    document.body.appendChild(probe)
    let disposed = false
    const measure = () => {
      if (disposed) return
      const style = getComputedStyle(node)
      const width = node.clientWidth
      if (!width) return
      Object.assign(probe.style, {
        position:'fixed',left:'-100000px',top:'0',visibility:'hidden',pointerEvents:'none',
        margin:'0',padding:'0',border:'0',boxSizing:'content-box',width:`${width}px`,
        font:style.font,lineHeight:style.lineHeight,letterSpacing:style.letterSpacing,
        whiteSpace:'pre-wrap',overflowWrap:'anywhere',wordBreak:'normal',
      })
      const height = parseFloat(style.lineHeight)*3
      const pages = paginateDialogue(text, candidate => {
        probe.textContent = candidate
        return probe.getBoundingClientRect().height <= height+0.5
      })
      setLayout(old => old?.text === text && old.pages.length === pages.length &&
        old.pages.every((page, i) => page.end === pages[i].end) ? old : { text, pages })
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(node)
    document.fonts?.ready.then(measure)
    return () => { disposed=true; observer.disconnect(); probe.remove() }
  }, [text, enabled, active])
  return { textRef, pages: enabled ? layout?.text === text ? layout.pages : [{text:'',start:0,end:0}] : [{text,start:0,end:text.length}] }
}
