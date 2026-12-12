import { useEffect, useRef, useState } from 'react'
import { SlidersHorizontal } from 'lucide-react'
import { EXPRESSIONS, FRAMING, GAZE, LOCAL_BACKGROUNDS, MOTION, PLACEMENT, castFor } from '../../lib/art/catalog.mjs'
import { initialShot, LIGHTS, reviseShot } from '../../lib/story-shots.mjs'
import { openReference, REFERENCE_TYPES } from '../../lib/art/reference.mjs'

function PortraitTrial({ person, trial, setTrial }) {
  const [error, report] = useState('')
  const counter = useRef(0)
  useEffect(() => () => { counter.current++ }, [])
  const load = async event => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    const task = ++counter.current
    report('')
    try {
      const { url } = await openReference(file)
      if (counter.current !== task) URL.revokeObjectURL(url)
      else setTrial(person.id, url)
    } catch (err) { if (counter.current === task) report(err.message) }
  }
  return <div className="cx-audit">
    <label className="cx-field">试用本机立绘<input type="file" accept={REFERENCE_TYPES.join(',')} onChange={load} /></label>
    <p className="cx-muted">{person.name} · {trial ? '临时立绘试演中' : person.mainCg ? '使用已有立绘' : '暂缺立绘'}。
      临时图片仅在当前工作室页面显示，不会上传、备份或导出。支持 8 MB 以内 PNG、JPEG 或 WebP。</p>
    {trial && <button className="cx-link" onClick={() => { counter.current++; setTrial(person.id, '') }}>移除临时立绘</button>}
    {error && <p role="alert" className="cx-error">{error}</p>}
  </div>
}

export default function Direction({ scene, frame, branch, art, work, update, people, trials, setTrial }) {
  const beat = branch?.beats[frame]
  const old = work.shots?.[scene.id]?.[frame]
  const mismatch = !branch && old && old.text !== scene.lines[frame]
  const override = branch ? beat?.shot : mismatch ? null : old?.shot
  const shot = override || initialShot(art, beat)
  const actor = castFor(shot.characterId)
  const subject = people.find(person => person.id === shot.characterId)
  const subjects = [['', '空镜'], ...people.map(person => [person.id, person.name])]
  const save = value => update(prev => {
    if (branch) return { ...prev, routes: prev.routes.map(item => item.id !== branch.id ? item : {
      ...item, beats: item.beats.map((line, i) => i === frame ? { ...line, shot: value } : line),
    }) }
    const changes = { ...prev.shots?.[scene.id] }
    if (value) changes[frame] = { text: scene.lines[frame], shot: value }
    else delete changes[frame]
    return { ...prev, shots: { ...prev.shots, [scene.id]: changes } }
  })
  const choice = (title, key, options, disabled = false) => <label className="cx-field">{title}
    <select value={shot[key] ?? 'original'} disabled={disabled} onChange={e => save(reviseShot(shot, key, e.target.value))}>
      {Object.entries(options).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
    </select></label>
  return <details className="cx-direction">
    <summary><SlidersHorizontal size={15} /> 第 {frame + 1} 格 · 镜头调度 {override ? ' · 已暂存' : ''}</summary>
    {mismatch && <p className="cx-warning">对应原文已改变，旧调度已暂停。调整本格以重新绑定。</p>}
    <div className="cx-fields">
      {choice('画面人物', 'characterId', Object.fromEntries(subjects))}
      {choice('背景', 'background', { scene: '原分镜', ...Object.fromEntries(LOCAL_BACKGROUNDS.map(item => [item.id, item.title])) })}
      {choice('光色', 'light', Object.fromEntries(Object.entries(LIGHTS).map(([key, value]) => [key, value.title])))}
      {choice('表情', 'expression', Object.fromEntries((actor?.expressions || ['neutral']).map(key => [key, EXPRESSIONS[key]])), !actor?.id)}
      {choice('动作', 'motion', MOTION, !actor?.id)}
      {choice('站位', 'placement', PLACEMENT, !subject)}
      {choice('景别', 'framing', FRAMING, !subject)}
      {choice('视线', 'gaze', GAZE, shot.motion === 'still')}
      <label className="cx-field">每页秒数 · 0 随字数
        <input type="number" min={0} max={60} step={1} value={shot.seconds}
          onChange={e => save(reviseShot(shot, 'seconds', Math.round(Math.min(60, Math.max(0, Number(e.target.value) || 0)))))} /></label>
    </div>
    {subject && !actor && <PortraitTrial key={subject.id} person={subject} trial={trials.get(subject.id)} setTrial={setTrial} />}
    <div className="cx-row">
      <p className="cx-muted">仅调整这一格的演出，原文与说话人不变。</p>
      <button className="cx-link" disabled={!override && !mismatch} onClick={() => save(null)}>恢复场景默认</button>
    </div>
  </details>
}
