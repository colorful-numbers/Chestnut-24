import Head from 'next/head'
import Link from 'next/link'
import { useRouter } from 'next/router'
import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Clapperboard } from 'lucide-react'
import Navbar from '../navbar'
import Footer from '../footer'
import DefinitionText from '../../components/DefinitionText'
import ReadingTools from '../../components/ReadingTools'
import Illustration from '../../components/Illustration'
import { useI18n } from '../../lib/i18n'
import { getDefinitions } from '../../lib/definitions'
import { getSideStories } from '../../lib/sideStories'

export async function getStaticPaths() {
  return {
    paths: getSideStories().map(story => ({ params: { id: story.id } })),
    fallback: false,
  }
}

export async function getStaticProps({ params }) {
  const stories = getSideStories()
  const index = stories.findIndex(item => item.id === params.id)
  const adjacent = item => item ? { id:item.id, title:item.zh.title } : null
  return {
    props: {
      story: stories[index] || null,
      previous: adjacent(stories[index-1]), next: adjacent(stories[index+1]),
      definitions: getDefinitions(),
    },
  }
}

export default function FragmentPage({ story, definitions, previous, next }) {
  const { locale, t } = useI18n()
  const router = useRouter()
  const article = useRef(null)
  const [target,setTarget] = useState('')
  // Client-side history entries can change the URL without updating :target.
  useEffect(() => { setTarget(window.location.hash.slice(1)) }, [router.asPath])
  if (!story) return null
  const copy = story[locale] || story.zh
  const paragraphs = Array.isArray(copy.article) ? copy.article : [copy.body]
  const line = Number(target.match(/^line-(\d+)$/)?.[1] || 1)
  const frame = Math.min(paragraphs.length-1,Math.max(0,line-1))

  return <div className="info-site min-h-screen flex flex-col">
    <Head>
      <title>{copy.title + ' - ' + t.metaTitle}</title>
      <meta name="description" content={copy.body} />
    </Head>
    <Navbar />
    <main>
      <article className="story-post" ref={article}>
        <header className="reading-bar">
          <Link href="/fragments" className="story-post__back"><ArrowLeft size={16} />{t.notice.back}</Link>
          <ReadingTools article={article} />
        </header>
        <div className="reading-spread">
          <div className="story-post__hero">
            <div className="story-post__image">
              <Illustration id={story.id} src={story.media} eager fetchpriority="high" />
            </div>
            <div className="story-post__hero-copy">
              <span>{copy.kicker}</span>
              <time>{copy.time || story.time}</time>
            </div>
            <h1>{copy.title}</h1>
          </div>
          <div className="story-post__body">
            {paragraphs.map((paragraph, index) => (
              <p key={index} id={'line-' + (index + 1)} className="cx-anchor"
                data-selected={target === 'line-' + (index+1) || undefined}>
                <Link className="line-number" aria-label={'第'+(index+1)+'段'} href={'#line-'+(index+1)}
                  data-number={String(index+1).padStart(2,'0')} />
                <DefinitionText definitions={definitions} from={story.id} line={index}>{paragraph}</DefinitionText>
              </p>
            ))}
            <Link className="cx-link" href={{ pathname: '/storyboard', query: { scene: story.id, frame } }}>
              <Clapperboard size={17} />在故事板中查看关联与时间线
            </Link>
          </div>
        </div>
        <nav aria-label="相邻碎片" className="article-nav">
          {previous && <Link href={'/fragments/'+previous.id}><ArrowLeft size={17} /><span>上一篇</span>{previous.title}</Link>}
          {next && <Link href={'/fragments/'+next.id}><span>下一篇</span>{next.title}<ArrowRight size={17} /></Link>}
        </nav>
      </article>
    </main>
    <Footer />
  </div>
}
