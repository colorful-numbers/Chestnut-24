import { useMemo, useState } from 'react'
import { Download } from 'lucide-react'
import { request, download } from '../../lib/narrative/client.mjs'
import { parentTrail } from '../../lib/story-play.mjs'
import Stage from '../story/Stage'
import Backup from './Backup'

export default function Publish({ nav, workshop, ready }) {
  const { catalog, work } = workshop
  const { scene, routes, art } = nav.play
  const [audience, setAudience] = useState('review')
  const [selection, setSelection] = useState([])
  const [credit, setCredit] = useState('')
  const [visual, setVisual] = useState(false)
  const [includeShots, setIncludeShots] = useState(false)
  const [preview, setPreview] = useState(null)
  const [cursor, move] = useState({ frame: 0 })
  const [message, setMessage] = useState('')
  const [approved, approve] = useState(false)
  const available = routes.filter(route => route.scene === scene.id)
  const chosen = useMemo(() => {
    const items = new Map()
    available.filter(route => selection.includes(route.id)).forEach(route => {
      for (const item of parentTrail(available, route)) items.set(item.id, item)
    })
    return Array.from(items.values())
  }, [routes, selection, scene.id])
  const hasShots = art?.shots?.some(Boolean) || chosen.some(route => route.beats.some(beat => beat.shot))
  const input = { scene: scene.id, audience, credit,
    routes: includeShots ? chosen : chosen.map(route => ({ ...route, beats: route.beats.map(({ shot, ...beat }) => beat) })),
    art: visual && ready ? art : null, shots: includeShots ? art.shots : [] }
  const fingerprint = JSON.stringify([catalog.version, input])
  const bundle = preview?.fingerprint === fingerprint ? preview.bundle : null
  const toggle = id => {
    if (selection.includes(id)) setSelection(selection.filter(key => key !== id))
    else setSelection([...selection, id])
  }
  const prepare = async () => {
    setMessage('正在核对镜头和素材…')
    approve(false); setPreview(null)
    try {
      const value = await request('/api/studio/release', { version: catalog.version, input })
      move({ frame: 0 })
      setPreview({ fingerprint, bundle: value })
      setMessage('')
    } catch (err) { setMessage(err.message) }
  }
  return <div className="cx-grid">
    <section className="cx-paper">
      <div className="cx-row">
        <h2>制作放映包</h2>
        <select aria-label="选择片段" value={scene.id} onChange={event => nav.go({ scene: event.target.value, frame: 0, branch: '', focus: '' })}>
          {nav.scenes.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
        </select>
      </div>
      <div className="cx-filter">
        <button aria-pressed={audience === 'review'} onClick={() => setAudience('review')}>内部审阅</button>
        <button aria-pressed={audience === 'reader'} onClick={() => {
          setAudience('reader')
          setSelection(selection.filter(id => parentTrail(available, available.find(item => item.id === id)).every(item => item.saved)))
        }}>读者版</button>
      </div>
      <p className="cx-muted">{audience === 'review' ? '允许选入未采纳草稿。导出的 JSON 含明文台词，请仅放在受保护的服务器配置中。' : '只可选择已采纳且与本地记录一致的路线。导出后需要构建读者版才会对外显示。'}</p>
      <h3>《{scene.title}》 · 选择分支</h3>
      <div className="cx-checks">
        {available.map(route => {
          const included = chosen.includes(route)
          const required = included && !selection.includes(route.id)
          const pending = audience === 'reader' && parentTrail(available, route).some(item => !item.saved)
          return <label key={route.id}><input type="checkbox" disabled={required || pending}
            checked={included} onChange={() => toggle(route.id)} />{route.title}
            <small>{required ? '前序路线' : pending && route.saved ? '前序未采纳' : route.saved ? '已采纳' : '草稿'}</small></label>
        })}
        {!available.length && <p className="cx-muted">仅包含原文。写完一个分支后，可在此选入。</p>}
        <label><input type="checkbox" disabled={!ready} checked={visual && ready} onChange={event => setVisual(event.target.checked)} />
          使用终审通过的本地镜头{!ready && '（待完成审片）'}</label>
        {hasShots && <label><input type="checkbox" checked={includeShots} onChange={e => setIncludeShots(e.target.checked)} />
          加入逐格调度（将覆盖对应镜头的默认演出）</label>}
      </div>
      <label className="cx-field">创作与素材署名<textarea value={credit} rows={2} maxLength={500} onChange={event => setCredit(event.target.value)} /></label>
      <button className="cx-btn cx-primary" onClick={prepare}>核对放映内容</button>
      {message && <p className="cx-warning" role="status">{message}</p>}
    </section>
    <div>
      {bundle ? <>
        <Stage {...bundle} cursor={cursor} move={move} draft={audience === 'review'} />
        <div className="cx-paper cx-lower">
          <p>{bundle.rights}　{bundle.credit}</p>
          <p className="cx-path">SHA-256 · {bundle.sha256}</p>
          <label className="cx-confirm"><input type="checkbox" checked={approved} onChange={e => approve(e.target.checked)} />
            确认本次导出包含原文与 {bundle.routes.length} 条所选路线，仅用于{audience === 'review' ? '内部审阅' : '读者发布'}</label>
          <button className="cx-btn cx-primary" disabled={!approved} onClick={() => download(scene.id + '-' + audience + '.json', bundle)}>
            <Download size={16} />下载放映包</button>
        </div>
      </> : <div className="cx-paper">
        <h2>发行边界</h2>
        <p className="cx-muted">放映包只包含片段、选中的路线及其前序、出场人物的公开资料、运行时素材引用和署名。不会导出内部核对意见、人物秘密、未选草稿或连接密钥。</p>
        <p className="cx-muted">下载不会替你上传或发布。内部审阅通过独立密钥进入，只能查看所选版本。</p>
      </div>}
      <Backup workshop={workshop} />
    </div>
  </div>
}
