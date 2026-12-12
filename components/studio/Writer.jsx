import { useState } from 'react'
import { ArrowLeft, GitBranch, Plus, PinOff } from 'lucide-react'
import { makeRoute, branchInput, staleRoute } from '../../lib/studio/drafts.mjs'
import { findNode } from '../../lib/atlas.mjs'
import { calendarId } from '../../lib/studio/forms.mjs'
import RouteEditor, { PersonSelect } from './RouteEditor'
import AgentPanel from './AgentPanel'

export default function Writer({ workshop, nav }) {
  const { catalog, work, update, pin, saved, enqueue, cancel, progress, changeJob } = workshop
  const { key, input } = branchInput(nav, work)
  const { scene } = nav.play
  const [selected, choose] = useState(nav.query.edit || '')
  const matches = route => route.scene === scene.id && route.parentId === input.parentId && route.anchor === input.anchor
  const [all, setAll] = useState(() => work.routes.some(route => route.id === nav.query.edit && !matches(route)))
  const list = work.routes.filter(route => all || matches(route))
  const current = list.find(item => item.id === selected) || list[0]
  const locked = current && (current.saved || work.routes.some(item => item.parentId === current.id))
  const brief = patch => update(old => ({ ...old, prompts: { ...old.prompts, [key]: { ...old.prompts[key], ...patch } } }))
  const insert = route => {
    update(old => ({ ...old, routes: [route, ...old.routes] }))
    choose(route.id)
  }
  const edit = patch => update(old => ({ ...old, routes: old.routes.map(item => item.id === current.id ? { ...item, ...patch } : item) }))
  const copy = (rebase = false) => {
    // A changed source invalidates the initial model's evidence and review.
    // Keep them on the original draft and re-anchor only by explicit choice.
    const source = rebase ? { ...makeRoute(input, null, catalog.version), beats: current.beats } : current
    const next = { ...source, id: crypto.randomUUID(), title: current.title.slice(0, 95) + ' · 副本',
      archived: false, version: catalog.version, saved: null }
    insert(next)
  }
  const stale = input.refs.some(ref => findNode(catalog.nodes, ref.key)?.lines[ref.index] !== ref.text)
  const busy = work.jobs.some(job => job.status === 'running' || job.status === 'queued')
  const source = nav.branch?.beats[nav.frame]?.text || scene.lines[nav.frame]
  return <div className="cx-writer">
    <aside className="cx-paper">
      <button className="cx-link" onClick={() => nav.go({ view: 'board', focus: '' })}><ArrowLeft size={16} />回到试演</button>
      <h2>{nav.branch?.title || scene.title}</h2>
      <span className="cx-kicker">接续第 {nav.frame + 1} 格</span>
      <blockquote>{source}</blockquote>
      <h3>固定依据 · {input.refs.length} / 12</h3>
      <div className="cx-pins">
        {input.refs.map((ref, index) => {
          const node = findNode(catalog.nodes, ref.key)
          return <div key={index} className="cx-row">
            <details><summary>{index + 1}　{node?.title || ref.key} · 第 {ref.index + 1} 段</summary>
              <blockquote>{ref.text}</blockquote></details>
            {index > 0 && <button aria-label="取消固定" onClick={() => pin(ref)}><PinOff size={15} /></button>}
          </div>
        })}
      </div>
      {stale && <p className="cx-error">固定资料已改变，请在原文中重新选择。</p>}
      <div className="cx-fields">
        <label className="cx-field">故事日期<input value={input.date} onChange={e => brief({ date: e.target.value })} placeholder="年 / 年-月 / 年-月-日" /></label>
        <label className="cx-field">视角<PersonSelect catalog={catalog} value={input.pov} empty="未指定" change={pov => brief({ pov })} /></label>
      </div>
      {input.date && !calendarId(input.date) && <p className="cx-error">使用 YYYY、YYYY-MM 或 YYYY-MM-DD。</p>}
      <label className="cx-field">不可改变的条件<textarea rows={2} maxLength={2000} placeholder="固定结局、事实或人物边界" value={input.constraint} onChange={e => brief({ constraint: e.target.value })} /></label>
      <label className="cx-field">想探索的方向<textarea rows={2} maxLength={2000} placeholder="希望出现怎样的选择或互动？" value={input.direction} onChange={e => brief({ direction: e.target.value })} /></label>
      <div className="cx-inline">
        <button className="cx-btn cx-primary" disabled={stale || (Boolean(input.date) && !calendarId(input.date)) || work.jobs.length >= 6}
          onClick={() => { choose(''); setAll(false); enqueue(input) }}><GitBranch size={16} />构思三条路线</button>
        <button className="cx-btn" disabled={stale} onClick={() => { setAll(false); insert(makeRoute(input, null, catalog.version)) }}><Plus size={15} />手写</button>
      </div>
      <p className="cx-muted">构思和审校将向已保存的 B 模型发送选段、前序试演、人物卡、世界设定和共有事件。每次两次请求，可能计费。</p>
      {work.jobs.map((job, i) => <div className="cx-job" key={job.id} role="status">
        <b>{job.input.scene} · 第 {job.input.anchor + 1} 格</b>
        <p>{job.status === 'failed' ? job.error : job.status === 'running' ? progress : '队列 ' + (i + 1)}</p>
        <div className="cx-inline">
          {job.status === 'failed' && job.version === catalog.version && <button className="cx-link" onClick={() => changeJob(job.id, { status: 'queued' })}>重试</button>}
          <button className="cx-link" onClick={() => cancel(job.id)}>{job.status === 'failed' ? '移除' : '取消'}</button>
        </div>
      </div>)}
      <AgentPanel busy={busy} />
    </aside>
    <section className="cx-paper">
      <div className="cx-row">
        <h2>路线对照</h2>
        <div className="cx-filter">
          <button aria-pressed={!all} onClick={() => setAll(false)}>当前位置</button>
          <button aria-pressed={all} onClick={() => setAll(true)}>全部 {work.routes.length}</button>
        </div>
      </div>
      {list.length ? <>
        <div className="cx-options">{list.map(item => <button key={item.id} onClick={() => choose(item.id)} aria-pressed={item.id === current.id}>
          <small>{item.saved ? '已采纳' : item.origin === 'model' ? '模型草稿' : '手写草稿'} · {item.beats.length} 格</small>
          <b>{item.title || '无标题'}</b>
          <p>{item.beats[0]?.text || '等待写入第一格'}</p>
          {item.review.length > 0 && <small>审校提出 {item.review.length} 项</small>}
        </button>)}</div>
        <p className="cx-muted">起点 · {findNode(catalog.nodes, 'scene:' + current.scene)?.title} / {work.routes.find(r => r.id === current.parentId)?.title || '原文'} 第 {current.anchor + 1} 格</p>
        <RouteEditor key={current.id} {...{ catalog, nav, locked, saved }} route={current} patch={edit} duplicate={copy}
          stale={staleRoute(current, work.routes, catalog.nodes)} canRebase={!stale} />
      </> : <div className="cx-empty">
        <GitBranch size={36} /><h3>在这里比较不同走向</h3>
        <p>从一段原文开始，手写一格对白或让模型提出三种选择。试演时，可以在任意一句再接出分支。</p>
      </div>}
    </section>
  </div>
}
