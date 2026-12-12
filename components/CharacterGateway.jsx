import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import CharacterAnimationScene from './CharacterAnimationScene'
import { FolioNumber } from './BookMark'

export default function CharacterGateway({ copy, locale, characters }) {
  const [canEdit, setCanEdit] = useState(false)
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_READER_ONLY === '1') return
    const controller = new AbortController()
    fetch('/api/narrative/config', { signal: controller.signal })
      .then(res => res.json()).then(value => setCanEdit(value.canEdit === true)).catch(() => {})
    return () => controller.abort()
  }, [])
  const featured = ['artifact101','qi'].map(id => characters.find(item => item.id === id)).filter(Boolean)
  if (!featured.length) return null
  return <section id="cast-entry" className="folio-section cast-entry">
    <div className="folio-heading">
      <div>
        <span className="folio-label"><FolioNumber value={2} />{copy.label}</span>
        <h2>{copy.title}</h2>
      </div>
      <Link href="/cast" className="folio-link">{copy.more}<ArrowRight size={18} /></Link>
    </div>
    <div className="diptych">
      {featured.map(person => <CharacterAnimationScene key={person.id} id={person.id}
        title={(person.locales?.[locale] || person.locales?.zh || person.zh).title}
        hook={copy.hooks?.[person.id]} editor={person.id === 'artifact101' && canEdit} />)}
    </div>
  </section>
}
