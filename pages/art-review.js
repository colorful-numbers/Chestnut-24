import Head from 'next/head'
import Link from 'next/link'
import { useState } from 'react'
import styles from '../styles/art-review.module.css'

const candidates = [
  { id: 'sky-cyan', title: '01 / 晴空青蓝', note: '偏明亮的蓝色与琥珀光。新增了云团，构图仍需修正。' },
  { id: 'golden-hour', title: '02 / 金色时分', note: '暖金色光线与蓝色阴影。保留了部分前景，但建筑细节发生变化。' },
  { id: 'ocean-dusk', title: '03 / 海蓝暮色', note: '深蓝与淡紫色玻璃光。整体偏饱和，需要进一步收敛。' },
]

export default function ArtReview() {
  const [selected, setSelected] = useState('')
  const [notes, setNotes] = useState('')
  const download = () => {
    const result = { project: 'chestnut-24', study: '2026-11-27', candidate: selected,
      notes, status: selected === 'none' ? 'request-another-pass' : 'selected-for-refinement',
      appliedToSite: false }
    const url = URL.createObjectURL(new Blob([JSON.stringify(result, null, 2)], { type: 'application/json' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'chestnut-art-selection.json'
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  return (
    <main className={styles.review}>
      <Head><title>色彩研究 / 栗世界</title><meta name="robots" content="noindex" /></Head>
      <header><Link href="/">返回栗世界</Link><p>ART DIRECTION / 2026.11.27</p>
        <h1>先选择光，再细化世界。</h1>
        <p>三张本地生成的色彩草案。选择只用于下一轮细化，不会替换网站中的正式素材。</p>
      </header>
      <fieldset className={styles.choices}><legend>选择下一轮的色彩方向</legend>
        {candidates.map(candidate => (
          <label key={candidate.id} className={styles.card}>
            <input type="radio" name="art-direction" value={candidate.id}
              checked={selected === candidate.id} onChange={() => setSelected(candidate.id)} />
            <h2>{candidate.title}</h2>
            <img src={`/source/imagegen/color-studies-20261127/${candidate.id}.webp`}
              alt={candidate.title} width="1344" height="768" loading="lazy" />
            <p>{candidate.note}</p>
          </label>
        ))}
        <label className={styles.reject}><input type="radio" name="art-direction" value="none"
          checked={selected === 'none'} onChange={() => setSelected('none')} /> 都不选，再做一轮</label>
      </fieldset>
      <section className={styles.selection}>
        <label htmlFor="art-notes">希望保留或调整的部分</label>
        <textarea id="art-notes" value={notes} onChange={event => setNotes(event.target.value)} rows={4} />
        <button type="button" disabled={!selected} onClick={download}>下载选择记录</button>
        <p>下载后将记录交给下一轮创作。关闭页面前请下载；此页面不上传或保存你的选择。</p>
      </section>
    </main>
  )
}
