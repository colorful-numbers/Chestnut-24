import { ArrowDown, ArrowUp, Copy, Eye, Plus, Trash2 } from 'lucide-react'
import { findNode } from '../../lib/atlas.mjs'
import { checkContinuity } from '../../lib/studio/continuity.mjs'
import { blankBeat } from '../../lib/studio/forms.mjs'
import { EXPRESSIONS } from '../../lib/art/catalog.mjs'
import Preview from './Preview'

export function PersonSelect({ catalog, value, change, empty = '旁白' }) {
  return <select value={value} onChange={e => change(e.target.value)}>
    <option value="">{empty}</option>
    {catalog.people.map(person => <option key={person.id} value={person.id}>{person.name}</option>)}
  </select>
}

function expressionName(path) {
  const key = path.split('/').pop().replace(/^expression-/, '').split('.')[0]
  return EXPRESSIONS[key] || key
}

export default function RouteEditor({ route, patch, catalog, nav, saved, duplicate, locked, stale, canRebase }) {
  const { beats } = route
  const warnings = checkContinuity(route, catalog)
  const valid = beats.length > 0 && beats.every(beat => beat.text.trim()) && route.title.trim()
  const changeBeat = (index, change) => patch({ beats: beats.map((beat, i) => index === i ? { ...beat, ...change } : beat) })
  const shift = (index, by) => {
    const list = [...beats]
    const moved = list.splice(index, 1)[0]
    list.splice(index + by, 0, moved)
    patch({ beats: list })
  }
  const preview = () => nav.go({ branch: route.id, frame: 0, scene: route.scene, focus: '', view: 'board' }, true)
  return <div className="cx-route-edit">
    <div className="cx-row">
      <h2>镜头与台词</h2>
      <div className="cx-inline">
        {!stale && <button className="cx-btn" onClick={() => duplicate()}><Copy size={15} />另存一版</button>}
        <button className="cx-btn cx-primary" disabled={!valid || stale} onClick={preview}><Eye size={15} />试演</button>
      </div>
    </div>
    {locked && <p className="cx-warning">{route.saved ? '已写入本地记录。' : '已有后续选择，当前版本已锁定。'} 另存一版后可继续修改。</p>}
    <fieldset disabled={locked}>
      <label className="cx-field">选择文案<input value={route.title} maxLength={100} onChange={e => patch({ title: e.target.value })} /></label>
      {beats.map((beat, i) => {
        const actor = catalog.people.find(item => item.id === beat.speaker)
        return <div className="cx-beat" key={i}>
          <div className="cx-row">
            <strong>{String(i + 1).padStart(2, '0')}</strong>
            <label><span className="cx-sr">说话人</span>
              <PersonSelect value={beat.speaker} catalog={catalog} change={speaker => changeBeat(i, { speaker, expression: '' })} /></label>
            {actor?.expressions.length > 0 && <label><span className="cx-sr">表情</span>
              <select value={beat.expression} onChange={e => changeBeat(i, { expression: e.target.value })}>
                <option value="">默认立绘</option>
                {actor.expressions.map(src => <option value={src} key={src}>{expressionName(src)}</option>)}
              </select></label>}
            <div className="cx-inline">
              <button title="上移" aria-label="上移" disabled={!i} onClick={() => shift(i, -1)}><ArrowUp size={15} /></button>
              <button title="下移" aria-label="下移" disabled={i + 1 === beats.length} onClick={() => shift(i, 1)}><ArrowDown size={15} /></button>
              <button title="移除这格" aria-label="移除这格" disabled={beats.length < 2}
                onClick={() => { if (!beat.text || window.confirm('移除这格台词？')) patch({ beats: beats.filter((_, n) => i !== n) }) }}><Trash2 size={15} /></button>
            </div>
          </div>
          <textarea rows={2} maxLength={1200} aria-label={'第' + (i + 1) + '格'} value={beat.text} placeholder="输入台词或旁白"
            onChange={e => changeBeat(i, { text: e.target.value })} />
        </div>
      })}
      <button className="cx-link" disabled={beats.length >= 40} onClick={() => patch({ beats: [...beats, blankBeat()] })}><Plus size={16} />新镜头</button>
      <div className="cx-fields">
        <label className="cx-field">故事日期<input placeholder="YYYY 或 YYYY-MM-DD" value={route.date} onChange={e => patch({ date: e.target.value })} /></label>
        <label className="cx-field">叙述视角<PersonSelect catalog={catalog} empty="未指定" value={route.pov} change={pov => patch({ pov })} /></label>
      </div>
    </fieldset>
    <div className="cx-audit">
      <h3>依据与核对</h3>
      {route.constraint && <p><b>固定约束</b>　{route.constraint}</p>}
      {route.refs.map((ref, index) => <details key={index}>
        <summary>{route.evidence.includes(index + 1) ? '模型引用' : '固定原文'} {index + 1} · {findNode(catalog.nodes, ref.key)?.title || ref.key}</summary>
        <blockquote>{ref.text}</blockquote>
      </details>)}
      {route.inference && <p><b>初稿推断</b>　{route.inference}</p>}
      {route.review.map((issue, i) => <p className="cx-warning" key={i}>初稿审校 · {issue}</p>)}
      {warnings.map((item, i) => <div key={i} className="cx-warning">
        {item.at > 0 ? '第 ' + item.at + ' 格 · ' : ''}{item.message}
        {item.source && findNode(catalog.nodes, item.source) && <button className="cx-link" onClick={() => nav.visit(findNode(catalog.nodes, item.source))}>查看依据</button>}
      </div>)}
      {!warnings.length && <p className="cx-muted">已配置的规则未发现冲突。动机、因果与实际知情范围仍需作者判断。</p>}
      {stale && <div className="cx-warning">本路线或前序路线的依据已改变，已暂停试演与导出。选择新起点及固定段落后，可仅复制台词与镜头。旧的推断与审校留在原版。
        <button className="cx-link" disabled={!canRebase} onClick={() => duplicate(true)}>以当前位置和固定段落建立副本</button>
      </div>}
    </div>
    {!route.saved && !stale && valid && <>
      <div className="cx-fields">
        <label className="cx-field">采纳为
          <select value={route.kind} onChange={e => patch({ kind: e.target.value })}>
            <option value="event">共有事件</option><option value="memory">个人记忆</option>
          </select></label>
        {route.kind === 'memory' && <label className="cx-field">记录归属
          <PersonSelect value={route.owner} change={owner => patch({ owner })} catalog={catalog} empty="选择人物" /></label>}
        {route.kind === 'memory' && <label className="cx-field">人物知晓日期
          <input value={route.knownOn || ''} placeholder={route.date || '默认与故事日期相同'} onChange={e => patch({ knownOn: e.target.value })} /></label>}
      </div>
      {route.kind === 'memory' && <p className="cx-muted">留空沿用故事日期。角色从知晓日期起才可使用这段记忆，故事时间未定时不会提供给角色。</p>}
      <Preview input={route} version={catalog.version} label="预览正式记录" onSaved={result => {
        saved(result); patch({ saved: { path: result.path, revision: result.revision, length: result.length } })
      }} />
    </>}
    {route.saved && <p className="cx-path">已采纳 · {route.saved.path}</p>}
  </div>
}
