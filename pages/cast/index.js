import Head from 'next/head'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import Navbar from '../navbar'
import Footer from '../footer'
import DefinitionText from '../../components/DefinitionText'
import Illustration from '../../components/Illustration'
import { Rosette } from '../../components/BookMark'
import { useI18n } from '../../lib/i18n'
import { publicCast } from '../../lib/atlas-loader'
import { getDefinitions } from '../../lib/definitions'
import { deploymentAccess } from '../../lib/narrative/access.mjs'

export async function getServerSideProps({ req, res }) {
  res.setHeader('Cache-Control', 'private, no-store')
  return {
    props: {
      definitions: getDefinitions(),
      characters: publicCast(),
      canEdit: deploymentAccess(req).canEdit,
    },
  }
}

export default function CastPage({ definitions, characters, canEdit }) {
  const { locale, t } = useI18n()

  return (
    <div className="info-site min-h-screen flex flex-col">
      <Head>
        <title>{`${t.system.title} - ${t.metaTitle}`}</title>
        <meta name="description" content={t.system.pageBody} />
      </Head>
      <Navbar />
      <main>
        <section className="cast-archive archive-page">
          <div className="game-section-heading cast-archive__heading">
            <div>
              <span>{t.system.label}</span>
              <h1>{t.system.title}</h1>
            </div>
            {canEdit && <Link className="cx-link" href="/studio?view=bible">人物设定与创作工作室 <ArrowRight size={16} /></Link>}
          </div>
          <div className="cast-dossiers">
            {characters.map((character) => {
              const copy = character.locales?.[locale] || character.locales?.zh || character[locale] || character.zh
              return (
                <Link key={character.id} href={`/cast/${character.id}`} className="cast-dossier" data-portrait={Boolean(character.mainCg)}>
                  <div className="cast-dossier__media">
                    {character.mainCg ? <Illustration id={character.id} src={character.mainCg} /> :
                      <span className="cast-monogram" aria-hidden="true">
                        <Rosette size={140} />{Array.from(copy.title || character.id)[0].toUpperCase()}
                      </span>}
                  </div>
                  <div className="cast-dossier__copy">
                    <h2>{copy.title}</h2>
                    {copy.body && <p><DefinitionText definitions={definitions} linked={false}>{copy.body}</DefinitionText></p>}
                    <span className="cast-dossier__cta">{character.id === 'artifact101' && canEdit ? '进入故事编辑' : '以此视角阅读'}<ArrowRight size={17} /></span>
                  </div>
                </Link>
              )
            })}
          </div>
        </section>
      </main>
      <Footer />
    </div>
  )
}
