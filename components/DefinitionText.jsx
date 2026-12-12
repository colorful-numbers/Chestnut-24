import { useId, useMemo, useState } from 'react'
import Link from 'next/link'
import { useI18n } from '../lib/i18n'
import { termMatcher } from '../lib/atlas.mjs'

function Term({ term, text, locale, from, line }) {
  const [anchor, setAnchor] = useState(null)
  const id = useId()
  const copy = term[locale] || term.zh
  const href = { pathname: '/defn', query: from ? { from, line } : {}, hash: term.slug }
  const preview = event => {
    const r = event.currentTarget.getBoundingClientRect()
    const width = Math.min(324,document.documentElement.clientWidth-36)
    const left = Math.max(18,Math.min(r.left+r.width/2-width/2,document.documentElement.clientWidth-width-18))
    setAnchor({ left:left-r.left, width, ...(r.top>274 ? { bottom:'calc(100% + 8px)' } : { top:'calc(100% + 8px)' }) })
  }
  const dismiss = () => setAnchor(null)
  return <Link href={href} className="definition-term" aria-describedby={anchor ? id : undefined}
    onPointerEnter={e => { if (e.pointerType === 'mouse') preview(e) }} onPointerLeave={dismiss}
    onFocus={e => { if (e.currentTarget.matches(':focus-visible')) preview(e) }}
    onBlur={dismiss} onKeyDown={e => { if (e.key === 'Escape') dismiss() }} onClick={dismiss}>
    {text}
    {anchor && <span id={id} className="definition-tooltip" role="tooltip" style={anchor}>
      <strong>{copy.title}</strong>
      <span>{copy.summary}</span>
    </span>}
  </Link>
}

export default function DefinitionText({ children, definitions = [], linked = true, from, line = 0 }) {
  const { locale } = useI18n()
  const match = useMemo(() => termMatcher(definitions), [definitions])
  if (!linked || typeof children !== 'string') return children
  const runs = match(children)
  return runs.map(({ term, text }, index) => {
    if (term) return <Term key={index} {...{term,text,locale,from,line}} />
    // Keep the last few ideographs together without inserting characters in
    // the passage. Copying, definition matching and source offsets stay exact.
    if (!from || index !== runs.length - 1) return text
    const tail = text.match(/\p{Script=Han}{3,5}[。！？」”…]{1,3}$/u)
    return tail ? [text.slice(0,tail.index), <span className="reading-tail" key={index}>{tail[0]}</span>] : text
  })
}
