import { Archive, Check, ChevronRight, CircleCheck, Eye, Film, Frame, History, Image, RotateCcw, Save, Smile, UserRound } from 'lucide-react'
import { TRACKS, describeTrack, provenance, trackFor } from '../../lib/art/catalog.mjs'
import { approvalBlocker, artStatus, canRestore, reopenTrack, restoreVersion, saveVersion } from '../../lib/art/review.mjs'
import { CREDIT_LIMIT, NOTE_LIMIT } from '../../lib/art/schema.mjs'
import styles from '../../styles/art-review.module.css'

const ICONS = { background: Image, cg: UserRound, expression: Smile, animation: Film, assembly: Frame }
const TYPES = { approval: '已通过', version: '留版', import: '导入', backup: '备份' }

export function TrackList({ review, track, selectTrack }) {
  const status = artStatus(review)
  return <section className={styles.trackList}>
    <div className={styles.splitTitle}>
      <h2>制作进度</h2>
      <span className={styles.counter}>{status.ready && <CircleCheck size={15} />}{status.approved} / {status.total} 已通过</span>
    </div>
    <div className={styles.meter} aria-hidden="true">
      {TRACKS.map(item => <span key={item.id} data-approved={review.tracks[item.id].approved} />)}
    </div>
    {TRACKS.map(({ id, title, steps }) => {
      const Icon = ICONS[id]
      const meta = review.tracks[id]
      return <button key={id} type="button" className={styles.track} onClick={() => selectTrack(id)}
        aria-pressed={track === id} data-approved={meta.approved}>
        <Icon size={17} /><strong>{title}</strong>
        <span className={styles.value}>{describeTrack(id, review.assets)}</span>
        <span className={styles.stage}>{meta.approved ? <><Check size={13} />通过</> : steps[meta.stage]}</span>
        <ChevronRight size={14} />
      </button>
    })}
  </section>
}

export function Inspector({ scene, review, track, edit, change, preview }) {
  const { title, steps } = trackFor(track)
  const meta = review.tracks[track]
  const reason = approvalBlocker(review, track)
  return <section className={styles.inspector}>
    <div className={styles.splitTitle}>
      <h2>{title}</h2>
      {meta.approved ? <button type="button" className={styles.textButton} onClick={() =>
        change(old => reopenTrack(old, track), title + '已重新开放，相关工序需重新送审。')}>
        <RotateCcw size={13} />重新送审</button> :
        <select aria-label="当前工序" value={meta.stage} onChange={e => edit({ stage: Number(e.target.value) })}>
          {steps.map((step, i) => <option key={step} value={i}>{i + 1} / 3 · {step}</option>)}
        </select>}
    </div>
    <p className={styles.provenance}>{provenance(track, review.assets, scene)}</p>
    <label className={styles.field}>来源与署名
      <input maxLength={CREDIT_LIMIT} value={meta.credit} placeholder="作者、授权或工作流编号"
        onChange={e => edit({ credit: e.target.value })} />
    </label>
    <label className={styles.field}>审片批注
      <textarea rows={3} maxLength={NOTE_LIMIT} value={meta.notes} placeholder="需保留的细节、偏差或返工意见"
        onChange={e => edit({ notes: e.target.value })} />
    </label>
    <div className={styles.actions}>
      <button type="button" className={styles.secondary} onClick={() =>
        change(old => saveVersion(old, track), title + '已保存为一个本机版本，可在下方对照。')}>
        <Save size={15} />留一版</button>
      <button type="button" className={styles.primary} onClick={preview}>
        <Eye size={16} />{meta.approved || reason ? '查看预览' : '预览并审核'}</button>
    </div>
    {reason && <p className={styles.caption}>{reason}</p>}
    {meta.approved && <p className={styles.caption}>已通过。修改此项将撤回相关工序的通过状态。</p>}
  </section>
}

export function Versions({ review, track, change, compare, setCompare, archive }) {
  const list = review.versions.filter(item => item.track === track)
  return <details className={styles.history}>
    <summary><History size={16} />版本记录 <small>{list.length}</small></summary>
    {!list.length && <p className={styles.caption}>点击「留一版」后，即可对照或恢复本工序。</p>}
    <div className={styles.versionList}>
      {[...list].reverse().map((item, i) => {
        const label = 'V' + (list.length - i)
        const available = canRestore(review, item)
        const active = compare?.version?.at === item.at && compare?.label === label
        return <article key={list.length - i} className={styles.version}>
          <strong>{label} · {describeTrack(track, item.assets)}</strong>
          <span>{TYPES[item.kind]} · {new Date(item.at).toLocaleString('zh-CN', { hour12: false })}</span>
          {item.credit && <p>{item.credit}</p>}
          {item.notes && <p>{item.notes}</p>}
          <div className={styles.actions}>
            <button type="button" className={styles.textButton} aria-pressed={active}
              onClick={() => setCompare(active ? null : { version: item, assets: item.assets, label })}>
              {active ? '结束对照' : '对照此版'}
            </button>
            <button type="button" className={styles.textButton} disabled={!available} onClick={() => {
              if (change(old => restoreVersion(old, item), '已恢复此工序，变更前的版本保留在记录中。')) setCompare(null)
            }}>恢复此版</button>
          </div>
          {!available && <p>请先切换至对应角色。</p>}
        </article>
      })}
    </div>
    {review.versions.length > TRACKS.length && <button type="button" className={styles.secondary}
      onClick={archive}><Archive size={14} />归档本镜头旧版</button>}
  </details>
}
