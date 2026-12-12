import { useEffect, useRef, useState } from 'react'
import { Check, X } from 'lucide-react'
import { DEFAULT_ASSETS, TRACKS, describeTrack, provenance, trackFor } from '../../lib/art/catalog.mjs'
import { approvalBlocker } from '../../lib/art/review.mjs'
import { ShotFrame } from './ShotFrame'
import styles from '../../styles/art-review.module.css'

function previewAssets(track, assets) {
  if (track === 'background') return { ...DEFAULT_ASSETS, background: assets.background }
  if (track === 'cg') return { ...DEFAULT_ASSETS, background: assets.background, characterId: assets.characterId }
  if (track === 'expression') return { ...assets, motion: 'still' }
  return assets
}

export default function ReviewDialog({ scene, dialog, cancel, accept, error }) {
  const { type, review, track } = dialog
  const ref = useRef(null)
  const [available, setAvailable] = useState(false)
  const [cgLoaded, setCgLoaded] = useState(false)
  const [cgFailed, setCgFailed] = useState(false)
  const approving = type === 'approve'
  const assets = approving ? previewAssets(track, review.assets) : review.assets
  const needsCg = approving && track === 'cg' && assets.characterId
  const blocked = approving && approvalBlocker(review, track)
  const meta = review.tracks[track]
  const hasMedia = !['archive', 'reload'].includes(type)
  const title = {
    approve: trackFor(track).title + ' · 审片', inspect: '镜头试映', import: '核对导入内容',
    archive: '归档旧版本', reload: '载入本机版本',
  }[type]
  const action = {
    approve: !blocked && !meta.approved && '通过此项', import: '作为草案导入',
    archive: '保留当前审片结果并归档', reload: '舍弃未保存修改并载入',
  }[type]

  useEffect(() => {
    const node = ref.current
    node.showModal()
    return () => node.close()
  }, [])

  return <dialog className={styles.dialog} ref={ref} aria-labelledby="art-dialog-title" onCancel={cancel}>
    <div className={styles.splitTitle}>
      <h2 id="art-dialog-title">{title} · {scene.title}</h2>
      <button type="button" aria-label="关闭" className={styles.secondary} onClick={cancel}><X size={18} /></button>
    </div>
    {hasMedia && <>
      <ShotFrame scene={scene} assets={assets} onAvailable={setAvailable} />
      {type === 'import' && <p className={styles.caption}>
        {dialog.paletteOnly ? '旧版色彩记录只会修改本镜头的色稿与批注。' : '将导入本镜头的素材选择、批注和历史版本。'}
        导入项需重新送审，当前修改会备份到版本记录。
      </p>}
      <div className={styles.summary}>
        {needsCg && <img src={provenance(track, assets, scene)} alt="角色主视觉"
          onLoad={() => setCgLoaded(true)} onError={() => setCgFailed(true)} />}
        <div>
          {TRACKS.filter(item => !approving || track === item.id).map(({ id, title }) => <p key={id}>
            <strong>{title} · {describeTrack(id, assets)}</strong>
            {type !== 'inspect' && <>
              <span>{provenance(id, assets, scene)}</span>
              {review.tracks[id].credit && <span>{review.tracks[id].credit}</span>}
              {review.tracks[id].notes && <span>{review.tracks[id].notes}</span>}
            </>}
          </p>)}
        </div>
      </div>
      {approving && <p className={styles.caption}>{blocked || (meta.approved ? '本项已通过。' :
        '通过后将保存此版本，供本机分镜台预览。不会替换公开素材。')}</p>}
      {cgFailed && <p role="alert">无法通过角色审核，art/preview — 未载入角色主视觉。</p>}
    </>}
    {type === 'archive' && <p className={styles.caption}>请确认已导出并保存本镜头的审片单。归档会移除本机旧版，只保留草稿及各项当前通过的版本。可从导出的文件重新导入。</p>}
    {type === 'reload' && <p className={styles.caption}>重新载入会丢弃此页面尚未保存的修改。请先导出要保留的审片单。</p>}
    {error && <p role="alert" className={styles.caption}>{error}</p>}
    <div className={styles.actions}>
      <button type="button" className={styles.secondary} onClick={cancel}>{action ? '取消' : '返回'}</button>
      {action && <button type="button" className={styles.primary}
        disabled={approving && (!available || (needsCg && !cgLoaded))} onClick={accept}><Check size={16} />{action}</button>}
    </div>
  </dialog>
}
