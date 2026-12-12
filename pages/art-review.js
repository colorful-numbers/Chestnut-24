import Head from 'next/head'
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, CheckCheck, Clapperboard, Download, Upload } from 'lucide-react'
import ArtChoices from '../components/art/ArtChoices'
import { Inspector, TrackList, Versions } from '../components/art/Inspector'
import ReviewDialog from '../components/art/ReviewDialog'
import ShotViewer from '../components/art/ShotFrame'
import useReview from '../components/art/useReview'
import { decodeReview, encodeReview, mergeReview } from '../lib/art/archive.mjs'
import { approveVersion, archiveOldVersions, previewTrack, revise } from '../lib/art/review.mjs'
import { MAX_BYTES, invalid } from '../lib/art/schema.mjs'
import { getSideStories } from '../lib/sideStories'
import { allowStudio } from '../lib/studio/access.mjs'
import styles from '../styles/art-review.module.css'

export function getServerSideProps({ req, res, query }) {
  if (!allowStudio(req, res)) return { notFound: true }
  const scenes = getSideStories().map(({ id, zh, time, media }) => ({ id, title: zh.title, time, media }))
  const active = query.scene ? scenes.findIndex(scene => scene.id === query.scene) : 0
  if (!scenes[active]) return { notFound: true }
  return { props: { scenes, active } }
}

export default function ArtReview({ scenes, active }) {
  return <ReviewRoom key={scenes[active].id} scenes={scenes} scene={scenes[active]} />
}

function ReviewRoom({ scenes, scene }) {
  const { ready, review, problem, feedback, change, setFeedback, reload } = useReview(scene.id)
  const [track, setTrack] = useState('background')
  const [compare, setCompare] = useState(null)
  const [dialog, setDialog] = useState(null)
  const input = useRef(null)
  const strip = useRef(null)
  const assets = review.assets
  useEffect(() => {
    const nav = strip.current
    const selected = nav?.querySelector('[aria-current="page"]')
    if (selected) nav.scrollLeft = selected.offsetLeft - nav.offsetLeft - (nav.clientWidth - selected.clientWidth) / 2
  }, [scene.id])

  function selectTrack(id) {
    setTrack(id)
    setCompare(null)
    setFeedback('')
  }

  function open(type, extra = {}) {
    setFeedback('')
    setDialog({ type, track, review, original: review, ...extra })
  }

  function confirm() {
    if (dialog.type === 'reload') {
      reload()
      setDialog(null)
      return
    }
    const success = change(old => {
      if (old !== dialog.original) invalid('另一窗口更新了此镜头，请重新预览。')
      if (dialog.type === 'approve') return approveVersion(old, track, dialog.preview)
      if (dialog.type === 'archive') return archiveOldVersions(old)
      if (dialog.type === 'import') return dialog.review
      return old
    }, {
      approve: '本项已通过，已保留审片版本。', import: '本机草案已导入，需重新预览才能通过。',
      archive: '已精简本镜头历史，当前工作稿及通过版本已保留。',
    }[dialog.type])
    if (success) {
      setDialog(null)
      setCompare(null)
    }
  }

  function download() {
    try {
      const blob = new Blob([encodeReview(scene.id, review)], { type: 'application/json' })
      const link = document.createElement('a')
      const url = URL.createObjectURL(blob)
      link.href = url
      link.download = 'chestnut-art-' + scene.id + '.json'
      link.click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
      setFeedback('已请求下载本镜头的审片单，含素材选择、来源和批注，不含图片。')
      return true
    } catch (error) {
      setFeedback(error.message?.includes('art/review') ? error.message : '审片单未导出，art/export — 浏览器无法创建下载文件。')
      return false
    }
  }

  async function readFile(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    try {
      if (file.size > MAX_BYTES) invalid('请选用不超过 2 MB 的 JSON 审片单。')
      const incoming = decodeReview(scene.id, await file.text())
      open('import', { review: mergeReview(review, incoming), paletteOnly: incoming.paletteOnly })
    } catch (error) {
      setFeedback(error.message?.includes('art/review') ? error.message : '审片单未导入，art/import — 无法读取所选文件。')
    }
  }

  const edit = patch => change(old => revise(old, track, patch))
  const preview = () => open('approve', { preview: previewTrack(review, track) })
  const protect = event => {
    if (problem) {
      event.preventDefault()
      setFeedback('请先导出未保存的审片单，再载入本机版本或离开。')
    }
  }

  return <main className={styles.review} lang="zh-CN">
    <Head>
      <title>{scene.title} · 美术审片室 · 栗世界</title>
      <meta name="robots" content="noindex,nofollow,noarchive" />
    </Head>
    <header className={styles.header}>
      <div className={styles.bar}>
        <Link href={'/studio?scene=' + encodeURIComponent(scene.id) + '&view=board'} prefetch={false}
          onClick={protect} className={styles.back}><ArrowLeft size={16} />分镜台</Link>
        <h1><Clapperboard size={21} />美术审片室</h1>
        <div className={styles.tools}>
          <span className={styles.saveState}>
            {ready && !problem && <CheckCheck size={16} />}
            {!ready ? '正在读取' : problem ? '未存入本机' : review.updatedAt ? '已存入本机' : '本机自动保存'}
          </span>
          <input hidden ref={input} type="file" accept=".json,application/json" onChange={readFile} aria-label="选择美术审片单" />
          <button type="button" className={styles.secondary} onClick={() => input.current?.click()} disabled={!ready}>
            <Upload size={15} />导入</button>
          <button type="button" className={styles.primary} onClick={download} disabled={!ready}>
            <Download size={15} />导出审片单</button>
        </div>
      </div>
    </header>
    <div className={styles.sheet}>
      <nav ref={strip} className={styles.strip} aria-label="切换镜头">
        {scenes.map((item, index) => <Link key={item.id} href={'/art-review?scene=' + encodeURIComponent(item.id)}
          prefetch={false} scroll={false} onClick={protect} aria-current={scene.id === item.id ? 'page' : undefined}>
          <img src={item.media} alt="" draggable="false" />
          <span>
            <small>{String(index + 1).padStart(2, '0')} · {item.time || '未定年'}</small>
            <strong>{item.title}</strong>
          </span>
        </Link>)}
      </nav>
      {problem && <div className={styles.problem} role="alert">
        <span>{problem}</span><button type="button" className={styles.secondary} onClick={() => open('reload')}>载入本机版本</button>
      </div>}
      {feedback && !dialog && <div className={styles.feedback} role="status">{feedback}
        <button type="button" className={styles.textButton} onClick={() => setFeedback('')}>关闭</button></div>}
      {ready ? <div className={styles.workbench}>
        <div className={styles.main}>
          <ShotViewer scene={scene} assets={assets} track={track} compare={compare} setCompare={setCompare} covered={Boolean(dialog)}
            open={() => open('inspect')} />
          <ArtChoices scene={scene} assets={assets} track={track} edit={edit} selectTrack={selectTrack}
            compare={compare} setCompare={setCompare} />
        </div>
        <aside className={styles.sidebar} aria-label="工序与批注">
          <TrackList review={review} track={track} selectTrack={selectTrack} />
          <Inspector scene={scene} review={review} track={track} edit={edit} change={change} preview={preview} />
          <Versions key={track} review={review} track={track} change={change} compare={compare} setCompare={setCompare}
            archive={() => { if (download()) open('archive') }} />
        </aside>
      </div> : <p className={styles.loading} role="status">正在读取本机审片记录…</p>}
      <footer className={styles.footer}>审片单保存在此浏览器。导出可备份选择与版本。所有预览均不会自动发布或修改原稿。</footer>
    </div>
    {dialog && <ReviewDialog scene={scene} dialog={dialog} cancel={() => setDialog(null)} accept={confirm} error={feedback} />}
  </main>
}
