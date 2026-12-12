import { useEffect, useRef, useState } from 'react'
import { Check, ImageOff, ImagePlus, RotateCcw } from 'lucide-react'
import {
  CAST, EXPRESSIONS, FRAMING, GAZE, LOCAL_BACKGROUNDS, MOTION, PLACEMENT, STUDIES,
  backgroundFor, castFor, portraitFor,
} from '../../lib/art/catalog.mjs'
import { REFERENCE_TYPES, openReference } from '../../lib/art/reference.mjs'
import styles from '../../styles/art-review.module.css'

function Choice({ active, label, image, icon, onClick }) {
  return <button className={styles.choice} type="button" aria-pressed={active} onClick={onClick}>
    <span className={styles.swatch}>
      {image ? <img src={image} alt="" draggable="false" /> : icon}
      {active && <span className={styles.tick}><Check size={14} /></span>}
    </span>
    <span>{label}</span>
  </button>
}

function Options({ label, items, selected, onChange }) {
  return <div className={styles.options} role="group" aria-label={label}>
    <span>{label}</span>
    {Object.entries(items).map(([key, value]) => <button key={key} type="button"
      aria-pressed={selected === key} onClick={() => onChange(key)}>{value}</button>)}
  </div>
}

function LocalReference({ compare, setCompare }) {
  const input = useRef(null)
  const sequence = useRef(0)
  const [message, setMessage] = useState('')
  useEffect(() => () => { sequence.current++ }, [])
  async function choose(e) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    const request = ++sequence.current
    setMessage('正在本机检查图片…')
    try {
      const local = await openReference(file)
      if (sequence.current !== request) return URL.revokeObjectURL(local.url)
      setCompare({ local, label: '临时参考图' })
      setMessage('')
    } catch (error) {
      if (sequence.current === request) setMessage(error.message?.includes('art/reference') ? error.message
        : '无法对照参考图，art/reference — 浏览器无法读取所选文件。')
    }
  }
  return <div className={styles.local}>
    <input hidden type="file" ref={input} aria-label="选择本地背景参考图" accept={REFERENCE_TYPES.join(',')} onChange={choose} />
    <button type="button" className={styles.secondary} onClick={() => input.current?.click()}>
      <ImagePlus size={15} />{compare?.local ? '更换参考图' : '本地参考图'}
    </button>
    <span role="status">{message || (compare?.local
      ? compare.local.width + ' × ' + compare.local.height + ' · 仅作对照，结束后释放图片。'
      : 'PNG、JPEG 或 WebP，最大 8 MB。仅供对照，不保存、不上传。')}</span>
  </div>
}

export default function ArtChoices({ scene, assets, track, edit, selectTrack, compare, setCompare }) {
  const actor = castFor(assets.characterId)
  const background = backgroundFor(assets.background)
  if (track === 'background') return <section className={styles.choices}>
    <div className={styles.splitTitle}>
      <h2>色彩研究</h2>
      <select value={LOCAL_BACKGROUNDS.includes(background) ? background.id : ''}
        aria-label="本地背景库" onChange={e => edit({ background: e.target.value })}>
        <option value="" disabled>更多背景</option>
        {LOCAL_BACKGROUNDS.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
      </select>
    </div>
    <div className={styles.gallery} role="group" aria-label="色彩方案">
      {STUDIES.map(item => <Choice key={item.id} active={background.id === item.id}
        label={item.title} image={item.id === 'scene' ? scene.media : item.url}
        icon={<RotateCcw size={22} />} onClick={() => edit({ background: item.id })} />)}
    </div>
    <p className={styles.caption}>{background.note || '三张色稿以同一幅主视觉为底图，选择只影响本机试映。'}</p>
    <LocalReference compare={compare} setCompare={setCompare} />
  </section>

  if (track === 'cg') return <section className={styles.choices}>
    <h2>选择出镜角色</h2>
    <div className={styles.gallery} data-count="3" role="group" aria-label="出镜角色">
      {CAST.map(item => <Choice key={item.id} active={item.id === actor.id} label={item.title}
        image={item.id && '/characters/' + item.id + '/' + item.id + '-main-cg.png'}
        icon={<ImageOff size={24} />} onClick={() => edit({ characterId: item.id })} />)}
    </div>
    <p className={styles.caption}>此处用角色主视觉选角，试映使用对应的分层立绘。更换角色会重置表情和动作。</p>
  </section>

  if (!actor.id) return <section className={styles.choices}>
    <h2>空镜</h2>
    <p className={styles.caption}>当前镜头保留背景画面。可直接以空镜送审，也可先添加出镜角色。</p>
    <button type="button" className={styles.secondary} onClick={() => selectTrack('cg')}>选择角色 CG</button>
  </section>

  if (track === 'expression') return <section className={styles.choices}>
    <h2>{actor.title} · 表情原画</h2>
    <div className={styles.gallery} data-count={actor.expressions.length} data-kind="expression" role="group" aria-label="表情">
      {actor.expressions.map(id => <Choice key={id} active={id === assets.expression}
        label={EXPRESSIONS[id]} image={portraitFor(actor.id, id)} onClick={() => edit({ expression: id })} />)}
    </div>
    <p className={styles.caption}>切换表情可检查眼神、口型和手势。开启对照可同时查看静态原画。</p>
  </section>

  if (track === 'animation') return <section className={styles.choices}>
    <h2>{actor.title} · 动作调度</h2>
    <Options label="动作" items={MOTION} selected={assets.motion} onChange={motion => edit({ motion })} />
    {assets.motion !== 'still' && <Options label="视线" items={GAZE} selected={assets.gaze} onChange={gaze => edit({ gaze })} />}
    <p className={styles.caption}>暂停或慢放可检查过渡。说话模式模拟口型，不请求模型，也不播放语音。</p>
  </section>

  return <section className={styles.choices}>
    <h2>构图与景别</h2>
    <Options label="景别" items={FRAMING} selected={assets.framing} onChange={framing => edit({ framing })} />
    <Options label="站位" items={PLACEMENT} selected={assets.placement} onChange={placement => edit({ placement })} />
    <p className={styles.caption}>打开预览下方的参考线，可检查主体在 16:9 画面中的位置。</p>
  </section>
}
