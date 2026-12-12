import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { settle } from '../lib/motion.mjs'
import { useMotion } from './SiteEffects'

const wrap = (i, n) => (i % n + n) % n

// Keep the selected card centered and translate just the remaining fraction
// of the move. Neighbours wrap immediately, even without transition events.
export default function Carousel({ ariaLabel, items, renderItem, className = '', itemClassName = '' }) {
  const { enabled } = useMotion()
  const [index, setIndex] = useState(0)
  const viewport = useRef(null)
  const motion = useRef({ target:0, offset:0, speed:0, last:0, frame:0 })
  const pointer = useRef(null)
  const suppress = useRef(false)
  const n = items.length
  const loop = n > 1
  useEffect(() => {
    const el = viewport.current
    const state = motion.current
    const clear = () => {
      cancelAnimationFrame(state.frame)
      state.offset = state.last = state.frame = state.speed = 0
      state.target = wrap(state.target,n || 1)
      el?.style.removeProperty('--offset')
    }
    clear()
    setIndex(state.target)
    return clear
  }, [enabled,n])
  if (!n) return null

  const position = value => {
    motion.current.offset = value
    viewport.current.style.setProperty('--offset',String(value))
  }
  const draw = now => {
    const m = motion.current
    const next = settle(m.offset,m.speed,0,m.last ? (now-m.last)/1000 : 0,18)
    position(next.position)
    m.last = next.done ? 0 : now
    m.speed = next.velocity
    m.frame = next.done ? 0 : requestAnimationFrame(draw)
  }
  const select = delta => {
    if (!loop) return
    const m = motion.current
    const link = viewport.current.querySelector('a:focus')
    if (link) viewport.current.focus({ preventScroll:true })
    m.target = wrap(m.target+delta,n)
    setIndex(m.target)
    if (!enabled) return position(0)
    const shift = Math.min(1,Math.max(-1,delta))
    position(Math.min(1.15, Math.max(-1.15,m.offset + shift)))
    if (!m.frame) m.frame = requestAnimationFrame(draw)
  }
  const start = e => {
    if (!loop || e.button !== 0 || !e.isPrimary) return
    suppress.current = false
    pointer.current = {id:e.pointerId,x:e.clientX,y:e.clientY,time:e.timeStamp}
  }
  const move = e => {
    const p = pointer.current
    if (!p || p.id !== e.pointerId) return
    const dx = e.clientX-p.x
    if (!p.dragging) {
      if (Math.abs(e.clientY-p.y) > 7 && Math.abs(e.clientY-p.y) > Math.abs(dx)) {
        pointer.current = null
        return
      }
      if (Math.abs(dx) < 7) return
      const m = motion.current
      cancelAnimationFrame(m.frame)
      m.frame = m.last = m.speed = 0
      p.origin = m.offset
      p.dragging = suppress.current = true
      p.width = Math.max(1,viewport.current.clientWidth*.8)
      e.currentTarget.setPointerCapture(e.pointerId)
    }
    p.direction = dx
    position(Math.max(-1,Math.min(1,p.origin+dx/p.width)))
  }
  const finish = e => {
    const p = pointer.current
    if (!p || p.id !== e.pointerId) return
    pointer.current = null
    if (!p.dragging) return
    const v = p.direction / Math.max(40,e.timeStamp-p.time)
    const advance = e.type === 'pointerup' && (Math.abs(p.direction) > p.width*.15 || Math.abs(v) > .5)
    motion.current.speed = advance ? Math.max(-2,Math.min(2,v*1000/p.width)) : 0
    select(advance ? -Math.sign(p.direction) : 0)
  }
  const key = e => {
    if (e.altKey || e.ctrlKey || e.metaKey || !loop) return
    const deltas = {ArrowRight:1,ArrowLeft:-1,Home:-index,End:n-index-1}
    if (!Object.hasOwn(deltas,e.key)) return
    e.preventDefault()
    select(deltas[e.key])
  }
  return <div className={'carousel-shell '+className}>
    <div className="carousel" ref={viewport} role="region" aria-roledescription="轮播" aria-label={ariaLabel}
      tabIndex={loop ? 0 : -1} onKeyDown={key} onPointerDown={start} onPointerMove={move}
      onPointerUp={finish} onPointerCancel={finish} onLostPointerCapture={finish}
      onPointerLeave={e => { if (!pointer.current?.dragging) pointer.current = null }}
      onClickCapture={e => {
        if (suppress.current && e.detail > 0) {
          e.preventDefault()
          e.stopPropagation()
          suppress.current = false
        }
      }}>
      {(loop ? [-2,-1,0,1,2] : [0]).map(slot => {
        const real = wrap(index+slot,n)
        const hidden = slot !== 0
        return <div key={slot} className={'carousel-item '+itemClassName}
          data-active={!hidden} style={{ '--slot':slot }} aria-hidden={hidden}>
          {renderItem(items[real],real,hidden)}
        </div>
      })}
    </div>
    {loop && <div className="carousel-controls" onKeyDown={key}>
      <button type="button" className="folio-circle" aria-label="上一个碎片" onClick={() => select(-1)}><ArrowLeft size={18} /></button>
      <div className="carousel-dots">
        {items.map((item,i) => <button type="button" key={item.id || i}
          aria-current={i === index} aria-label={ariaLabel+' '+(i+1)} onClick={() => select(i-index)} />)}
      </div>
      <span className="visually-hidden" aria-live="polite">{(index+1)+' / '+n}</span>
      <button type="button" className="folio-circle" aria-label="下一个碎片" onClick={() => select(1)}><ArrowRight size={18} /></button>
    </div>}
  </div>
}
