import Head from 'next/head'
import Navbar from '../navbar'
import NarrativeWorkspace from '../../components/narrative/NarrativeWorkspace'
import { useI18n } from '../../lib/i18n'
import { BGM } from '../../data/characters/index.js'
import { publicCast } from '../../lib/atlas-loader'
import { getDefinitions } from '../../lib/definitions'
import { deploymentAccess } from '../../lib/narrative/access.mjs'

export async function getServerSideProps({ params, req, res }) {
  res.setHeader('Cache-Control', 'private, no-store')
  const characters = publicCast()
  const character = characters.find((item) => item.id === params.id) || null
  if (!character) return { notFound: true }
  return {
    props: {
      character,
      canEdit: deploymentAccess(req).canEdit,
      characters,
      tracks: BGM,
      definitions: getDefinitions(),
    },
  }
}

export default function CharacterPage({ character, characters, definitions, tracks, canEdit }) {
  const { locale, t } = useI18n()

  if (!character) return null

  const copy = character.locales?.[locale] || character.locales?.zh

  return (
    <div className="info-site character-route">
      <Head>
        <title>{`${copy.title} - ${t.metaTitle}`}</title>
        <meta name="description" content={copy.body} />
      </Head>
      <Navbar />
      <h1 className="visually-hidden">{copy.title}</h1>
      <main>
        <NarrativeWorkspace
          key={`${character.id}-${locale}`}
          character={character}
          canEdit={canEdit}
          characters={characters}
          tracks={tracks}
          definitions={definitions}
        />
      </main>
    </div>
  )
}
