import { useEffect, useRef, useState } from 'react'
import { ArrowUp, Minimize2 } from 'lucide-react'
import { DEFAULT_PLACEHOLDER } from '../../lib/narrative/dialogue.mjs'

export default function DialogueComposer({ custom, expanded, onExpand, onCollapse }) {
  const helper = custom.placeholder || DEFAULT_PLACEHOLDER
  const inputRef = useRef(null)
  const composing = useRef(false)
  const [height, setHeight] = useState(42)
  useEffect(()=>{ if (expanded) inputRef.current?.focus() },[expanded])
  useEffect(() => {
    const input = inputRef.current
    if (!input) return undefined
    let width=-1
    const resize = () => {
      const style = getComputedStyle(input)
      const padding = parseFloat(style.paddingTop)+parseFloat(style.paddingBottom)
      const probe=input.cloneNode()
      probe.removeAttribute('id');probe.removeAttribute('aria-label');probe.setAttribute('aria-hidden','true');probe.tabIndex=-1
      probe.value=input.value || ' '
      Object.assign(probe.style,{position:'fixed',left:'-100000px',top:'0',visibility:'hidden',width:`${input.clientWidth}px`,height:'0px',minHeight:'0px',transition:'none'})
      input.parentElement.appendChild(probe)
      const next = Math.min(probe.scrollHeight,parseFloat(style.lineHeight)*5+padding)
      probe.remove()
      setHeight(next)
    }
    resize()
    const observer = new ResizeObserver(()=>{
      const next=input.clientWidth
      if (next!==width) {width=next;resize()}
    })
    observer.observe(input.parentElement)
    return () => observer.disconnect()
  }, [custom.value,expanded])
  const submit = () => {
    if (composing.current || custom.disabled || !custom.value.trim()) return
    custom.onSubmit()
  }
  return <form className={`dialog-composer ${expanded ? 'is-expanded' : ''}`} onSubmit={event=>{event.preventDefault();submit()}} data-dialog-input>
    <div className="dialog-composer__field">
    {!custom.value && <span className="dialog-composer__helper" aria-hidden="true">{helper}</span>}
    <textarea ref={inputRef} rows={1} aria-label="自定义对话" aria-description={helper} title={helper}
      style={{height}} value={custom.value} disabled={custom.disabled} maxLength={custom.maxLength || 10000}
      onFocus={onExpand} onChange={event=>custom.onChange(event.target.value)}
      onCompositionStart={()=>{composing.current=true}} onCompositionEnd={()=>{composing.current=false}}
      onKeyDown={event=>{
        if (event.nativeEvent.isComposing || composing.current) return
        if (event.key==='Enter' && (event.ctrlKey || event.metaKey)) { event.preventDefault();submit() }
        if (event.key==='Escape') { event.preventDefault();event.stopPropagation();onCollapse();inputRef.current?.blur() }
      }} />
    </div>
    {expanded && <div className="dialog-composer__controls">
      <button type="button" aria-label="收起输入框" onClick={()=>{onCollapse();inputRef.current?.blur()}}><Minimize2 size={15}/></button>
      <button type="submit" aria-label="发送自定义对话" title="Ctrl / ⌘ + Enter" disabled={custom.disabled || !custom.value.trim()}><ArrowUp size={17}/></button>
    </div>}
  </form>
}
