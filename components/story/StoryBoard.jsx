import Head from 'next/head'
import Link from 'next/link'
import { useRouter } from 'next/router'
import { useEffect, useMemo, useState } from 'react'
import { BookMarked, Clock3, Clapperboard, GitBranch, Network, Palette, Send, Waypoints } from 'lucide-react'
import Navbar from '../../pages/navbar'
import { connections, findNode, keyOf, neighbors } from '../../lib/atlas.mjs'
import { frameState, parentTrail } from '../../lib/story-play.mjs'
import Stage from './Stage'
import Paths from './Paths'
import Inspector from './Inspector'
import { Lookup, Chronology, Graph, Strip } from './MapViews'

const views = [['board', '分镜', Clapperboard], ['timeline', '时间线', Clock3], ['graph', '关联图', Network]]
const tools = [['write', '写分支', GitBranch], ['bible', '设定集', BookMarked], ['publish', '审阅与发布', Send]]

// A selection may update an offscreen column in the stacked layout.
// Move only for an intentional jump, never for autoplay or scrubbing.
function reveal(selector) {
  const item = document.querySelector(selector)
  if (!item) return
  const rect = item.getBoundingClientRect()
  const bar = document.querySelector('.site-nav')?.getBoundingClientRect().bottom || 0
  if (rect.top >= bar && rect.top + Math.min(rect.height, 220) <= window.innerHeight) return
  item.focus({ preventScroll:true })
  item.scrollIntoView({ block:'start' })
}

export default function StoryBoard({ nodes, routes = [], local, artwork = {}, credits = {}, rights }) {
  const router = useRouter()
  const query = router.query
  const [canEdit, setCanEdit] = useState(false)
  const [resume, setResume] = useState(null)
  const tabs = [...views, ['paths', '路线', Waypoints], ...(local ? tools : [])]
  const view = tabs.find(([key]) => key === query.view)?.[0] || 'board'
  const scenes = useMemo(() => nodes.filter(item => item.kind === 'scene'), [nodes])
  const edges = useMemo(() => connections(nodes), [nodes])
  const scene = scenes.find(item => item.id === query.scene) || scenes[0]
  const index = scenes.indexOf(scene)
  const node = findNode(nodes, query.focus) || scene
  const cursor = { branch: query.branch, frame: Number(query.frame || 0) }
  const playing = scene && frameState(scene, routes, cursor)
  const people = local?.people || nodes.filter(n => n.kind === 'cast').map(n => ({ id: n.id, name: n.title, mainCg: n.media }))
  const storageKey = local ? 'chestnut-studio-position' : 'chestnut-board-position'
  useEffect(() => {
    if (!local && process.env.NEXT_PUBLIC_READER_ONLY !== '1') {
      fetch('/api/narrative/config').then(r => r.json()).then(value => setCanEdit(Boolean(value.canEdit))).catch(() => {})
    }
    try {
      const pos = JSON.parse(localStorage.getItem(storageKey))
      if (scenes.some(s => s.id === pos?.scene)) setResume(pos)
    } catch {}
  }, [storageKey])
  if (!scene) return <div className="cx-wrap"><Navbar /><p>尚无已发布片段。</p></div>

  const go = (changes, push = false, destination) => {
    const values = { ...query, ...changes }
    if (!changes.edit) delete values.edit
    if ('focus' in changes && !changes.line) delete values.line
    for (const key of Object.keys(values)) if (!values[key] && values[key] !== 0) delete values[key]
    if ('scene' in changes || 'frame' in changes) {
      setResume(null)
      try { localStorage.setItem(storageKey, JSON.stringify({ scene: values.scene || scene.id, frame: values.frame || 0, branch: values.branch || '' })) } catch {}
    }
    const method = push ? 'push' : 'replace'
    router[method]({ pathname: router.pathname, query: values }, undefined, { shallow: true, scroll: false }).then(changed => {
      if (!changed) return
      if (destination) requestAnimationFrame(() => reveal(destination))
      else if (changes.view && changes.view !== view) window.scrollTo(0, 0)
    })
  }
  const move = ({ branch, frame }) => go({ scene: scene.id, frame, branch, focus: '' })
  const selectScene = (item, target = 'board') => go({ scene: item.id, view: target, frame: 0, focus: '', branch: '' })
  const visit = item => {
    const target = views.some(([id]) => id === view) ? view : 'board'
    const detail = target === 'graph' ? '.cx-map' : '.cx-inspector'
    if (item.kind !== 'scene') return go({ view: target, focus: keyOf(item) }, true, detail)
    go({ view: target, focus: '', ...(scene.id === item.id ? {} : { scene: item.id, frame: 0, branch: '' }) }, true,
      target === 'board' ? '.cx-screen' : detail)
  }
  const related = neighbors(nodes, edges, keyOf(node))
  const { branch, frame } = playing
  const art = local?.art[scene.id] || artwork[scene.id]
  const tool = tools.some(([id]) => id === view)
  const play = { scene, routes, people, art, cursor, move, draft: Boolean(local) }
  const nav = { scene: scene.id, view, frame, focus: query.focus || '' }
  return <div className="cx-wrap">
    <Head><title>{(local ? '创作工作室' : '故事板') + ' · 栗世界'}</title>
      {local && <meta name="robots" content="noindex, nofollow" />}</Head>
    <Navbar />
    <main className="cx-shell">
      <header className="cx-header">
        <div><span className="folio-label">{local ? 'LOCAL STUDIO' : 'STORYBOARD'}</span>
          <h1>{local ? '创作工作室' : '故事板'}</h1></div>
        <Lookup nodes={nodes} visit={visit} />
        {local ? <Link className="cx-link" href={{ pathname: '/storyboard', query: { scene: scene.id } }}>读者视图</Link> :
          canEdit && <Link className="cx-btn cx-primary" href={{ pathname: '/studio', query: nav }}>进入创作</Link>}
      </header>
      <div className="cx-tabs" role="navigation" aria-label="工作区">
        {tabs.map(([id, label, Icon]) => <button key={id} aria-current={id === view ? 'page' : undefined}
          onClick={() => go({ view: id }, true)}><Icon size={17} />{label}{id === 'write' && local.pins.length > 0 && <small>{local.pins.length}</small>}</button>)}
        {local && <Link href={'/art-review?scene=' + scene.id}><Palette size={17} />美术审片
          <small>{local.status[scene.id]?.approved || 0}/5</small></Link>}
      </div>
      {local?.message && <div role="status" className="cx-banner">{local.message}</div>}
      {view === 'paths' ? <Paths {...play} {...{ scenes, local, go }} select={selectScene} />
        : tool ? local.renderTool({ go, view, play, visit, query, frame, branch, scenes }) : <>
        {resume && !query.scene && !query.focus && <button className="cx-link cx-resume" onClick={() => go(resume)}>
          继续上次的《{scenes.find(s => s.id === resume.scene)?.title}》</button>}
        <div className="cx-grid" data-view={view}>
          <div className="cx-left">
            {view === 'board' && <>
              <Stage {...play} previousScene={index > 0 ? () => selectScene(scenes[index - 1]) : null}
                nextScene={index < scenes.length - 1 ? () => selectScene(scenes[index + 1]) : null} />
              {local?.direction({ scene, frame, branch, art })}
              {branch && local && <div className="cx-row cx-lower">
                <button className="cx-link" onClick={() => go({ view: 'paths' })}>查看这条路线</button>
                <button className="cx-link" onClick={() => go({ view: 'write', edit: branch.id, frame: branch.anchor, branch: branch.parentId, focus: '' })}>编辑当前分支</button>
              </div>}
              <Strip scenes={scenes} active={scene.id} select={selectScene} />
              {local && <div className="cx-row cx-lower">
                <span className="cx-muted">{branch ? '试演分支 · ' + branch.title : '原文第 ' + (frame + 1) + ' 段'}</span>
                <button className="cx-btn cx-primary" onClick={() => go({ view: 'write' }, true)}><GitBranch size={15} />从此处写分支</button>
              </div>}
            </>}
            {view === 'timeline' && <Chronology nodes={nodes} active={keyOf(node)} visit={visit} routes={routes} />}
            {view === 'graph' && <Graph key={keyOf(node)} node={node} related={related} visit={visit}
              inspect={() => reveal('.cx-inspector')} />}
          </div>
          <Inspector {...{ node, related, visit, scene, frame: parentTrail(routes, branch)[0]?.anchor ?? frame, local, go }}
            line={Number(query.line || 0)} />
        </div>
      </>}
      {!local && rights && <footer className="cx-path cx-credit">
        {credits[scene.id]?.credit && <p>{credits[scene.id].credit}</p>}
        {rights}{credits[scene.id]?.sha256 && ' · ' + credits[scene.id].sha256.slice(0, 12)}
      </footer>}
    </main>
  </div>
}
