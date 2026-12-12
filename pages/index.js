import Head from 'next/head'
import { useEffect, useState } from 'react'
import Navbar from './navbar'
import Footer from './footer'
import StoryCarousel from '../components/StoryCarousel'
import CharacterGateway from '../components/CharacterGateway'
import WorldIndex from '../components/WorldIndex'
import LayeredWorldHero from '../components/LayeredWorldHero'
import { useI18n } from '../lib/i18n'
import { publicCast } from '../lib/atlas-loader'
import { getDefinitions } from '../lib/definitions'
import { getSideStories } from '../lib/sideStories'

export async function getStaticProps() {
  return {
    props: {
      definitions: getDefinitions(),
      sideStories: getSideStories(),
      characters: publicCast(),
    },
  }
}

export default function Home({ definitions, sideStories, characters }) {
  const { locale, t } = useI18n()
  const [stories, setStories] = useState(sideStories)
  useEffect(() => {
    const next = sideStories.slice()
    for (let i = next.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[next[i], next[j]] = [next[j], next[i]]
    }
    setStories(next)
  }, [sideStories])

  return (
    <div className="info-site min-h-screen flex flex-col">
      <Head>
        <title>{t.metaTitle}</title>
        <meta name="description" content={t.metaDescription} />
        <link rel="icon" href="/favicon.ico" />
      </Head>

      <Navbar />

      <main className="novel-home">
        <LayeredWorldHero copy={t.hero} firstStory={stories[0]} />

        <WorldIndex copy={t.defn} locale={locale} definitions={definitions}
          intro={t.hero.body} more={t.nav.defn} />

        <CharacterGateway
          copy={t.system}
          locale={locale}
          characters={characters}
        />

        <StoryCarousel
          label={t.notice.label}
          title={t.notice.title}
          moreLabel={t.notice.more}
          hooks={t.notice.hooks}
          locale={locale}
          stories={stories}
          maxItems={5}
        />
      </main>

      <Footer />
    </div>
  )
}
