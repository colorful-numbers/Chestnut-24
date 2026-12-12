import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import DefinitionText from './DefinitionText'
import { FolioNumber } from './BookMark'

export default function WorldIndex({ copy, locale, definitions, intro, more }) {
  const featured = ['miracle','sylph-corridor','hibernation','forgetting']
    .map(slug => definitions.find(definition => definition.slug === slug)).filter(Boolean)
  return <section id="world-index" className="world-index folio-section">
    <div className="world-intro">
      <h2 className="folio-label"><FolioNumber value={1} />{copy.label}</h2>
      <p><DefinitionText definitions={definitions}>{intro}</DefinitionText></p>
      <Link className="folio-link" href="/defn">{more}<ArrowUpRight size={17} /></Link>
    </div>
    <div className="world-links">
      {featured.map((term,i) => <Link href={'/defn#'+term.slug} key={term.slug}>
        <FolioNumber value={i+1} />
        <h3>{(term[locale] || term.zh).title}</h3>
        <span>{copy.hooks?.[term.slug]}</span><ArrowUpRight size={18} />
      </Link>)}
    </div>
  </section>
}
