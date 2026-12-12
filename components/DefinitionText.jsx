import { useMemo } from 'react'
import Link from 'next/link'
import { useI18n } from '../lib/i18n'
import { termMatcher } from '../lib/atlas.mjs'

export default function DefinitionText({ children, definitions = [], linked = true, from, line = 0 }) {
  const { locale } = useI18n()
  const match = useMemo(() => termMatcher(definitions), [definitions])
  if (!linked || typeof children !== 'string') return children
  return match(children).map(({ term, text }, index) => {
    if (!term) return text
    const copy = term[locale] || term.zh
    const href = { pathname: '/defn', query: from ? { from, line } : {}, hash: term.slug }
    return <Link key={index} href={href} className="definition-term">
      {text}
      <span className="definition-tooltip" role="tooltip">
        <strong>{copy.title}</strong>
        <span>{copy.summary}</span>
      </span>
    </Link>
  })
}
