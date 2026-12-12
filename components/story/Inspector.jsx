import Link from 'next/link'
import { ArrowUpRight, BookOpen, GitBranch, Pin, PinOff } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { keyOf, typeNames } from '../../lib/atlas.mjs'
import { lineRef, sourceKey } from '../../lib/studio/forms.mjs'

export default function Inspector({ node, related, visit, scene, frame, local, go, branch, line }) {
  const original = node.kind === 'scene'
  const selected = useRef(null)
  useEffect(() => {
    const active = selected.current
    if (active) active.parentElement.scrollTop = active.offsetTop - active.parentElement.offsetTop - 8
  }, [node, frame, branch, line])
  const start = index => go({ view: 'write', scene: node.id, frame: index, branch: '', focus: '' })
  return <aside className="cx-paper cx-inspector">
    <div className="cx-row">
      <span className="cx-kicker">{typeNames[node.kind]}　{node.time || node.kicker}</span>
      {node.href && <Link className="cx-link" href={node.href + (original ? '#line-' + (frame + 1) : '')}>
        {original ? '阅读全文' : node.kind === 'cast' ? '进入对话' : '查看词条'}<ArrowUpRight size={15} />
      </Link>}
    </div>
    <h2>{node.title}</h2>
    {local && node.otherTime && <p className="cx-warning">时间待核对 · 中文原稿 {node.time}，英文版本 {node.otherTime}。保留各自的标记。</p>}
    {node.kind === 'term' && <p className="cx-muted">{node.aliases.join(' / ')}</p>}
    {node.path && <small className="cx-path">{node.path}</small>}
    <div className="cx-lines">
      {node.lines.map((text, i) => {
        const ref = lineRef(node, i)
        const pinned = local?.pins.some(item => sourceKey(item) === sourceKey(ref))
        const active = original ? i === frame : line === i + 1
        return <div key={i} className="cx-line" data-active={active} ref={active ? selected : null}>
          {original ? <button className="cx-excerpt" aria-pressed={active} onClick={() => go({ scene: node.id, frame: i, focus: '', branch: '', view: 'board' })}>
            <small>{String(i + 1).padStart(2, '0')}</small>{text}
          </button> : <p className="cx-excerpt">{text}</p>}
          {local && <div className="cx-source-actions">
            <button title={pinned ? '取消固定' : '固定原文'} aria-label={(pinned ? '取消固定第' : '固定第') + (i + 1) + '段'} aria-pressed={pinned} onClick={() => local.pin(ref)}>
              {pinned ? <PinOff size={15} /> : <Pin size={15} />}
            </button>
            {original && <button title="从这段开始写分支" aria-label={'从第' + (i + 1) + '段开始写分支'} onClick={() => start(i)}><GitBranch size={15} /></button>}
          </div>}
        </div>
      })}
      {!node.lines.length && <p className="cx-muted">{node.kind === 'cast' ? '人物简介尚未填写。' : '尚无正文。'}</p>}
    </div>
    {local && node.kind === 'cast' && <button className="cx-btn" onClick={() => go({ view: 'bible', sheet: node.id })}>编辑人物卡</button>}
    <div className="cx-connections">
      <div className="cx-row"><h3>相关线索</h3>
        <button className="cx-link" onClick={() => go({ view: 'graph', focus: keyOf(node) })}>查看关联图</button></div>
      <div className="cx-links">
        {related.map(({ node: other, label }) => <button key={keyOf(other)} onClick={() => visit(other)}>
          <small>{typeNames[other.kind]} · {label}</small>{other.title}
        </button>)}
        {!related.length && <span className="cx-muted">暂未发现关联</span>}
      </div>
    </div>
    {!original && <button className="cx-link" onClick={() => go({ view: 'board', focus: '' })}><BookOpen size={15} /> 返回《{scene.title}》</button>}
  </aside>
}
