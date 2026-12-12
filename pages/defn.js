import Head from 'next/head'
import Link from 'next/link'
import { useRouter } from 'next/router'
import { useMemo, useState } from 'react'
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
  const terms = nodes.filter(node => node.kind === 'term' && matches(node, filter))
  return <div className="info-site min-h-screen flex flex-col">
    <Head><title>{t.defn.title + ' - ' + t.metaTitle}</title><meta name="description" content={t.defn.body} /></Head>
    <Navbar />
    <main>
      <section className="info-section defn-page archive-page archive-page--definitions">
        <div className="section-heading section-heading--wide">
          <div>
            <span>{t.defn.label}</span>
            <h1>{t.defn.title}</h1>
            {source && <Link className="cx-link" href={source.href + '#line-' + (Number(query.line || 0) + 1)}><ArrowLeft size={16} /> 回到《{source.title}》原段</Link>}
          </div>
          <label className="cx-search"><Search size={16} />
            <input value={filter} type="search" onChange={e => setFilter(e.target.value)} placeholder="查找词条、别称和正文" aria-label="查找词条" />
          </label>
        </div>
        <div className="defn-grid">
          {terms.map(term => {
            const related = neighbors(nodes, edges, keyOf(term)).filter(item => item.node.kind === 'scene')
            const excerpts = evidence.get(term.id) || []
            return <article key={term.id} id={term.id} className="defn-card cx-anchor">
              <span>{term.aliases.join(' / ') || term.id}</span>
              <h2>{term.title}</h2>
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
        </div>
        {!terms.length && <button className="cx-btn" onClick={() => setFilter('')}>没有找到，显示全部词条</button>}
      </section>
    </main>
    <Footer />
  </div>
}
