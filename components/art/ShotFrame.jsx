import { useEffect, useState } from 'react'
import { ChevronsLeftRight, Columns2, Maximize2, Pause, Play, Scan, X } from 'lucide-react'
import LayeredCharacterPuppet from '../LayeredCharacterPuppet'
import { DEFAULT_ASSETS, EXPRESSIONS, backgroundFor, castFor, directedGaze, paletteFor, portraitFor } from '../../lib/art/catalog.mjs'
import styles from '../../styles/art-review.module.css'

function Artwork({ scene, assets, playback, onAvailable, local }) {
  const [loaded, setLoaded] = useState('')
  const [portrait, setPortrait] = useState('')
  const [rig, setRig] = useState({ code: 'loading' })
  const [allowMotion, setAllowMotion] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const url = local?.url || backgroundFor(assets.background).url || scene.media
  const src = portraitFor(assets.characterId, assets.expression)
  const animated = src && assets.motion !== 'still'
  const alt = src && castFor(assets.characterId).title + ' · ' + EXPRESSIONS[assets.expression]
  const available = loaded === url && (!src || (animated ? rig.code === 'ready' : portrait === src))
  const error = loaded === 'error' || (!animated && src && portrait === 'error')
  const motionError = animated && ['error', 'reduced-motion', 'unsupported'].includes(rig.code)

  useEffect(() => { onAvailable?.(available) }, [available, onAvailable])
  const retry = () => {
    setAttempt(x => x + 1)
    setRig({ code: 'loading' })
    setLoaded('')
    setPortrait('')
  }

  return <>
    <img key={url + attempt} className={styles.backdrop} src={url} alt={local ? '临时参考图' : scene.title + ' · ' + backgroundFor(assets.background).title}
      draggable="false" onLoad={() => setLoaded(url)} onError={() => setLoaded('error')} />
    {src && <div className={styles.actor} data-position={assets.placement} data-framing={assets.framing}>
      {animated ? <LayeredCharacterPuppet key={assets.characterId + attempt} characterId={assets.characterId}
        src={src} alt={alt} speaking={assets.motion === 'speaking'} allowReducedMotion={allowMotion}
        onStatus={setRig} playback={{ ...playback, gazeAt: directedGaze(assets.gaze) }} /> :
        <img key={src + attempt} src={src} alt={alt} draggable="false" onLoad={() => setPortrait(src)} onError={() => setPortrait('error')} />}
    </div>}
    {(error || motionError) && <div className={styles.mediaWarning} role="status">
      <span>{error ? '画面不完整，art/preview — 原图未载入，请检查素材或本地连接。' : rig.message}</span>
      {motionError && rig.code === 'reduced-motion'
        ? <button type="button" onClick={() => setAllowMotion(true)}>仅在此处启用动画</button>
        : <button type="button" onClick={retry}>重新载入</button>}
    </div>}
  </>
}

function referenceFor(track, assets) {
  if (track === 'background') {
    const background = paletteFor(assets.background) ? 'hero' : assets.background === 'scene' ? 'sky-cyan' : 'scene'
    return { assets: { ...assets, background }, label: backgroundFor(background).title }
  }
  if (track === 'cg') return { assets: { ...DEFAULT_ASSETS, background: assets.background }, label: '空镜' }
  if (track === 'assembly') return { assets: { ...assets, placement: 'center', framing: 'wide' }, label: '居中全景' }
  const neutral = track === 'expression' && assets.motion === 'still'
  return { assets: { ...assets, expression: neutral ? 'neutral' : assets.expression },
    label: neutral ? '平静原画' : '静态原画' }
}

export function ShotFrame({ scene, assets, reference, playback, guides, onAvailable }) {
  const [split, setSplit] = useState(50)
  const comparison = reference?.version ? reference.assets : { ...(reference?.assets || assets), motion: 'still' }
  return <div className={styles.frame} style={{ '--split': split + '%' }}>
    <Artwork scene={scene} assets={assets} playback={playback} onAvailable={onAvailable} />
    {reference && <>
      <div className={styles.reference}>
        <Artwork scene={scene} assets={comparison} playback={playback} local={reference.local} />
      </div>
      <span className={styles.leftTag}>A · {reference.label}</span>
      <span className={styles.rightTag}>B · 当前镜头</span>
      <input className={styles.slider} type="range" min="0" max="100" step="1" aria-label="对照分界线"
        value={split} onChange={event => setSplit(event.target.value)} />
      <span className={styles.divider}><ChevronsLeftRight size={19} /></span>
    </>}
    {guides && <span className={styles.guides} aria-hidden="true" />}
  </div>
}

export default function ShotViewer({ scene, assets, track, compare, setCompare, open, covered }) {
  const [paused, setPaused] = useState(false)
  const [playbackRate, setRate] = useState(1)
  const [guides, setGuides] = useState(false)
  const moving = assets.motion !== 'still' || Boolean(compare?.version && compare.assets.motion !== 'still')
  const reference = compare === 'source' ? referenceFor(track, assets) : compare

  useEffect(() => { if (!moving) setPaused(false) }, [moving])
  useEffect(() => {
    const url = compare?.local?.url
    return () => { if (url) URL.revokeObjectURL(url) }
  }, [compare])

  return <section className={styles.viewer} aria-label="镜头预览">
    <ShotFrame scene={scene} assets={assets} reference={reference} guides={guides}
      playback={{ paused: paused || covered, playbackRate }} />
    <div className={styles.toolbar}>
      <button type="button" aria-pressed={Boolean(compare)} onClick={() => setCompare(compare ? null : 'source')}>
        {compare ? <X size={16} /> : <Columns2 size={16} />}{compare ? '结束对照' : '对照'}
      </button>
      <button type="button" aria-label="构图参考线" title="构图参考线" aria-pressed={guides}
        onClick={() => setGuides(!guides)}><Scan size={17} /></button>
      <span className={styles.toolbarGap} title={scene.title}>{scene.title}</span>
      {moving && <>
        <button type="button" onClick={() => setPaused(!paused)} aria-pressed={paused}>
          {paused ? <Play size={15} /> : <Pause size={15} />}{paused ? '继续' : '暂停'}
        </button>
        <select aria-label="播放速度" value={playbackRate} onChange={e => setRate(Number(e.target.value))}>
          {[1, 0.5, 0.25].map(n => <option value={n} key={n}>{n}×</option>)}
        </select>
      </>}
      <button type="button" title="放大预览" aria-label="放大预览" onClick={open}><Maximize2 size={16} /></button>
    </div>
  </section>
}
