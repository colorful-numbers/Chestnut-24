import Illustration from '../Illustration'
import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowUpRight, ChevronLeft, ChevronRight, Search, X } from 'lucide-react'
import { keyOf, matches, timeline, typeNames } from '../../lib/atlas.mjs'

export function Lookup({ nodes, visit }) {
  const [query, setQuery] = useState('')
  const [kind, setKind] = useState('')
  const [open, setOpen] = useState(false)
  const area = useRef(null)
  useEffect(() => {
    const outside = event => { if (!area.current?.contains(event.target)) setOpen(false) }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [])
  const results = nodes.filter(node => (!kind || node.kind === kind) && matches(node, query))
  const select = node => { setOpen(false); setQuery(''); visit(node) }
  return <div className="cx-lookup" ref={area} onKeyDown={e => { if (e.key === 'Escape') setOpen(false) }}
    onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false) }}>
    <div className="cx-search">
      <Search size={16} />
      <input type="search" placeholder="查找人物、词条或原文" aria-label="查找故事" value={query}
        onFocus={() => setOpen(true)} onClick={() => setOpen(true)}
        onChange={e => { setQuery(e.target.value); setOpen(true) }}
        onKeyDown={e => { if (e.key === 'Enter' && !e.nativeEvent.isComposing && results.length) select(results[0]) }} />
      {open && <button type="button" onClick={() => setOpen(false)} aria-label="收起搜索"><X size={16} /></button>}
    </div>
    {open && <div className="cx-result">
      <div className="cx-filter">
        <button aria-pressed={!kind} onClick={() => setKind('')}>全部</button>
        {Array.from(new Set(nodes.map(node => node.kind))).map(id =>
          <button key={id} aria-pressed={id === kind} onClick={() => setKind(id)}>{typeNames[id]}</button>)}
      </div>
      {results.map(node => <button className="cx-hit" key={keyOf(node)} onClick={() => select(node)}>
        <small>{typeNames[node.kind]}</small> <b>{node.title}</b> <span>{node.time}</span>
      </button>)}
      {!results.length && <p className="cx-muted">没有匹配项，试试别名或更短的词。</p>}
    </div>}
  </div>
}

export function Strip({ scenes, active, select }) {
  const strip = useRef(null)
  useEffect(() => {
    const track = strip.current
    const selected = track?.querySelector('[aria-pressed=true]')
    if (!selected) return
    // Keep the active thumbnail in sight without scrolling the page during playback.
    const left = selected.offsetLeft - 4
    const right = left + selected.offsetWidth + 8
    if (left < track.scrollLeft) track.scrollLeft = left
    if (right > track.scrollLeft + track.clientWidth) track.scrollLeft = right - track.clientWidth
  }, [active])
  return <div className="cx-strip" ref={strip} role="group" aria-label="片段顺序">
    {scenes.map((scene, index) => <button type="button" key={scene.id} aria-pressed={scene.id === active} onClick={() => select(scene)}>
      <Illustration src={scene.media} id={scene.id} />
      <span>{String(index + 1).padStart(2, '0')}</span>
      <strong>{scene.title}</strong>
    </button>)}
  </div>
}

export function Chronology({ nodes, active, visit, routes }) {
  const [filter, setFilter] = useState('')
  const groups = useMemo(() => timeline(nodes.filter(node => !filter || filter === node.kind)), [nodes, filter])
  return <div className="cx-paper cx-chronology">
    <div className="cx-row">
      <h2>故事时间</h2>
      <div className="cx-filter">
        <button aria-pressed={!filter} onClick={() => setFilter('')}>全部</button>
        {['scene', 'event', 'memory'].filter(id => nodes.some(n => n.kind === id)).map(id =>
          <button key={id} aria-pressed={filter === id} onClick={() => setFilter(id)}>{typeNames[id]}</button>)}
      </div>
    </div>
    <p className="cx-muted">保留原文时间精度。同日条目并列，个人记录可能包含回忆、虚构或不同视角。</p>
    {groups.map(([day, items]) => <section key={day}>
      <h3>{day || '时间未定'}</h3>
      {items.map(node => {
        const count = node.kind === 'scene' ? routes.filter(route => route.scene === node.id).length : 0
        return <button className="cx-time" key={keyOf(node)} onClick={() => visit(node)} aria-pressed={active === keyOf(node)}>
          <Illustration src={node.media} id={node.id} />
          <div><small>{typeNames[node.kind]}　{node.time?.slice(day.length)} {count > 0 && ' · ' + count + ' 条分支'}</small>
            <strong>{node.title}</strong></div>
          <ArrowUpRight size={16} />
        </button>
      })}
    </section>)}
  </div>
}

export function Graph({ node, related, visit, inspect }) {
  const [page, setPage] = useState(0)
  const count = 6
  const pages = Math.ceil(related.length / count)
  const segment = related.slice(page * count, (page + 1) * count).map((item, i, list) => {
    const angle = 2 * Math.PI * i / list.length - Math.PI / 2
    return { ...item, x: 50 + Math.cos(angle) * 32, y: 50 + Math.sin(angle) * 37 }
  })
  return <div className="cx-paper cx-map" tabIndex={-1} aria-label={'关联图 · '+node.title}>
    <div className="cx-row">
      <h2>关联图</h2>
      <small>{related.length} 处关联</small>
    </div>
    <div className="cx-orbit">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <ellipse cx="50" cy="50" rx="32" ry="37" />
        {segment.map(({ node: other, x, y }) => <path key={keyOf(other)} d={'M50 50 L' + x + ' ' + y} />)}
      </svg>
      <div className="cx-point cx-center">
        <small>{typeNames[node.kind]}</small><b>{node.title}</b>
        <button className="cx-inspect-link" type="button" onClick={inspect}>查看详情 <ArrowUpRight size={16} /></button>
      </div>
      {segment.map(({ node: other, label, x, y }) =>
        <button key={keyOf(other)} style={{ '--x': x + '%', '--y': y + '%' }} className="cx-point" onClick={() => visit(other)}
          title={typeNames[other.kind] + ' · ' + label + ' · ' + other.title}>
          <small>{typeNames[other.kind]} · {label}</small><b>{other.title}</b>
        </button>)}
    </div>
    <div className="cx-row">
      <p className="cx-muted">{related.length ? '选择节点继续追踪。连线只表示标注的关系。' : '暂无可核实的关联。可从上方搜索其他记录。'}</p>
      {pages > 1 && <div className="cx-inline">
        <button aria-label="上一组关联" onClick={() => setPage(page - 1)} disabled={!page}><ChevronLeft size={16} /></button>
        <small>{page + 1} / {pages}</small>
        <button aria-label="下一组关联" onClick={() => setPage(page + 1)} disabled={page + 1 >= pages}><ChevronRight size={16} /></button>
      </div>}
    </div>
  </div>
}
