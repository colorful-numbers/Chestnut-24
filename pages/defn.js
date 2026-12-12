import Head from 'next/head'
import Link from 'next/link'
import { useRouter } from 'next/router'
import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, ArrowUpRight, Search } from 'lucide-react'
import Navbar from './navbar'
import Footer from './footer'
import { useI18n } from '../lib/i18n'
import { publicAtlas } from '../lib/atlas-loader'
import { connections, matches, neighbors, keyOf, termEvidence } from '../lib/atlas.mjs'

export async function getStaticProps() {
  const nodes = publicAtlas()
  return { props: { nodes } }
}

export default function DefinitionsPage({ nodes }) {
  const { t } = useI18n()
  const { query } = useRouter()
  const [filter, setFilter] = useState('')
  const edges = useMemo(() => connections(nodes), [nodes])
  const evidence = useMemo(() => termEvidence(nodes), [nodes])
  const source = nodes.find(node => node.kind === 'scene' && node.id === query.from)
  const sourceLine = Number(query.line)
  const paragraph = Number.isInteger(sourceLine) && sourceLine >= 0 && sourceLine < source?.lines.length
    ? sourceLine + 1 : 1
  const returnHref = source ? source.href + '#line-' + paragraph : ''
  const terms = nodes.filter(node => node.kind === 'term' && matches(node, filter))
  const [current, setCurrent] = useState('')
  useEffect(() => {
    const entries = Array.from(document.querySelectorAll('.defn-card'))
    let frame
    const read = () => {
      frame = 0
      const stop = Math.min(240, innerHeight * .34)
      const visible = entries.find(el => el.getBoundingClientRect().bottom > stop)
      setCurrent(visible?.id || '')
    }
    const queue = () => { if (!frame) frame = requestAnimationFrame(read) }
    queue()
    window.addEventListener('resize',queue)
    window.addEventListener('scroll',queue,{passive:true})
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('resize',queue)
      window.removeEventListener('scroll',queue)
    }
  }, [filter])
  return <div className="info-site min-h-screen flex flex-col">
    <Head><title>{t.defn.title + ' - ' + t.metaTitle}</title><meta name="description" content={t.defn.body} /></Head>
    <Navbar />
    <main>
      <section className="info-section defn-page archive-page archive-page--definitions">
        <div className="dictionary-index">
          <div>
            <span className="folio-label">{t.defn.label}</span>
            <h1>{t.defn.title}</h1>
            {source && <Link className="cx-link" href={returnHref}><ArrowLeft size={16} /> 回到《{source.title}》原段</Link>}
          </div>
          <label className="cx-search"><Search size={16} />
            <input value={filter} type="search" onChange={e => setFilter(e.target.value)} placeholder="查找词条、别称和正文" aria-label="查找词条" />
          </label>
          <nav aria-label="词典目录">
            {terms.map((term,i) => <a key={term.id} href={'#'+term.id}
              aria-current={current === term.id ? 'location' : undefined}>
              <span>{String(i+1).padStart(2,'0')}</span>{term.title}
            </a>)}
          </nav>
        </div>
        <div className="defn-grid">
          {terms.map(term => {
            const related = neighbors(nodes, edges, keyOf(term)).filter(item => item.node.kind === 'scene')
            const excerpts = evidence.get(term.id) || []
            const names = new Map()
            for (const name of term.aliases) {
              if (name !== term.title) names.set(name.toLowerCase(),name)
            }
            return <article key={term.id} id={term.id} tabIndex={-1} className="defn-card cx-anchor">
              <span>{Array.from(names.values()).join(' / ') || term.id}</span>
              <div className="term-heading">
                <h2>{term.title}</h2>
                {source && <Link href={returnHref}><ArrowLeft size={16} />返回第 {paragraph} 段</Link>}
              </div>
              {term.lines.map((line, i) => <p key={i}>{line}</p>)}
              {excerpts.length > 0 && <details className="cx-evidence">
                <summary>原文用例 · {excerpts.length} 段</summary>
                {excerpts.map(({ node, index, text }) => <div key={node.id + '-' + index}>
                  <Link className="cx-link" href={node.href + '#line-' + (index + 1)}>
                    《{node.title}》第 {index + 1} 段 <ArrowUpRight size={14} />
                  </Link>
                  <blockquote>{text}</blockquote>
                </div>)}
              </details>}
              <div className="cx-links">{related.map(({ node }) =>
                <Link key={node.id} href={node.href}>{node.title}</Link>)}</div>
              <Link className="cx-link" href={{ pathname: '/storyboard', query: { focus: keyOf(term), view: 'graph' } }}>追踪关联 <ArrowUpRight size={16} /></Link>
            </article>
          })}
          {!terms.length && <button className="cx-btn" onClick={() => setFilter('')}>没有找到，显示全部词条</button>}
        </div>
      </section>
    </main>
    <Footer />
  </div>
}
