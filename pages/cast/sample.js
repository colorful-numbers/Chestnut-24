import Head from 'next/head'
import Link from 'next/link'
import { useCallback, useRef, useState } from 'react'
import Navbar from '../navbar'
import LayeredCharacterPuppet from '../../components/LayeredCharacterPuppet'
import { MOODS, moodFromExpression } from '../../lib/puppet/motion.mjs'
import styles from '../../styles/puppet-sample.module.css'

const STATES = [
  ['neutral', '平静'], ['happy', '开心'], ['sincerely', '真诚'],
  ['focused', '专注'], ['tired', '疲倦'], ['uncertain', '疑惑'], ['indifference', '淡然'],
].map(([id,label]) => ({id,label,mood:moodFromExpression(id)}))
const PARAMETERS = [
  ['lid','眼睑开度'], ['smile','嘴角'], ['browLift','眉毛高度'],
  ['browAngle','眉毛角度'], ['tilt','头部倾斜'], ['drop','头部高度'],
]

// This route has no narrative loader, provider requests or story-storage effects.
export default function PuppetSamplePage() {
  const [target, setTarget] = useState(STATES[0])
  const [previous, setPrevious] = useState('平静')
  const [playbackRate, setPlaybackRate] = useState(1)
  const [paused, setPaused] = useState(false)
  const [followPointer, setFollowPointer] = useState(true)
  const [handFollowPointer, setHandFollowPointer] = useState(true)
  const [speaking, setSpeaking] = useState(false)
  const [zoom, setZoom] = useState(false)
  const [allowReducedMotion, setAllowReducedMotion] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [status, setStatus] = useState({code:'loading',message:'正在初始化动画渲染器…'})
  const [frame, setFrame] = useState(null)
  const reportAt = useRef(0)
  const painted = useCallback(value => {
    const now = performance.now()
    if (now-reportAt.current < 90) return
    reportAt.current = now
    setFrame(value)
  }, [])
  const choose = state => {
    setPrevious(frame && !settled ? '当前中间姿态' : target.label)
    setTarget(state)
  }
  const settled = frame?.mood === target.mood && PARAMETERS.every(([key]) =>
    Math.abs(frame.pose[key]-MOODS[target.mood][key]) < 0.002)
  const ready = status.code === 'ready'
  const transition = !ready ? '等待模型' : paused ? '已暂停在当前姿态' : settled ? '已到达目标' : '正在过渡'

  return <div className="info-site character-route">
    <Head><title>Artifact101 · 表情过渡测试</title><meta name="robots" content="noindex" /></Head>
    <Navbar />
    <main className={`character-display character-display--open character-display--modal ${styles.sample}`}>
      <div className={`character-stage ${styles.stage}`}>
        <Link className="character-stage__back" href="/cast">返回角色列表</Link>
        <div className={`${styles.viewport} ${zoom ? styles.zoom : ''}`}>
          <LayeredCharacterPuppet key={attempt} characterId="artifact101"
            src={`/characters/artifact101/expression-${target.id}.png`} alt="作品101分层动画模型"
            fallback={false} allowReducedMotion={allowReducedMotion} speaking={speaking}
            playback={{playbackRate,paused,followPointer,handFollowPointer}} onFrame={painted} onStatus={setStatus} />
          {!ready && <div className={styles.unavailable} role="status">{status.message}</div>}
        </div>
        <section className={`dialog-window ${styles.panel}`} aria-label="动画测试控制">
          <div className="dialog-window__speaker"><span>作品101</span><strong>Live2D 动画样本</strong></div>
          <h1>表情过渡测试</h1>
          <p>选择下一种表情；过渡中可再次选择。使用慢速和暂停观察中间姿态。</p>
          <p>移动指针：眼睛跟随目标，抬起的右手转腕并弯伸手指。</p>
          <p className={styles.transition} aria-live="polite" data-transition={settled ? 'settled' : 'moving'}>
            {previous} → {target.label} · {transition}
          </p>
          <div className={`dialog-choices ${styles.choices}`} aria-label="下一表情状态">
            {STATES.map(state => <button type="button" key={state.id} disabled={!ready}
              aria-pressed={target.id === state.id} onClick={() => choose(state)}>{state.label}</button>)}
          </div>
          <div className={styles.playback}>
            <label>播放速度<select value={playbackRate} onChange={e => setPlaybackRate(Number(e.target.value))}>
              <option value="1">1× 正常</option><option value="0.5">0.5×</option>
              <option value="0.25">0.25×</option><option value="0.1">0.1× 慢放</option>
            </select></label>
            <button type="button" disabled={!ready} aria-pressed={paused} onClick={() => setPaused(value => !value)}>{paused ? '继续动画' : '暂停动画'}</button>
            <label><input type="checkbox" checked={zoom} onChange={e => setZoom(e.target.checked)} />放大面部</label>
            <label><input type="checkbox" checked={followPointer} onChange={e => setFollowPointer(e.target.checked)} />视线跟随指针</label>
            <label><input type="checkbox" checked={handFollowPointer} onChange={e => setHandFollowPointer(e.target.checked)} />手势跟随指针</label>
            <label><input type="checkbox" checked={speaking} onChange={e => setSpeaking(e.target.checked)} />测试说话口型</label>
          </div>
          <p className={styles.status} role="status" data-renderer-status={status.code}>
            {ready && paused ? '模型已载入，动画已暂停在当前姿态。' : status.message}
          </p>
          {status.code === 'reduced-motion' && <button type="button" onClick={() => setAllowReducedMotion(true)}>在此页启用动画测试</button>}
          {status.code === 'error' && <button type="button" onClick={() => {setStatus({code:'loading',message:'正在重新载入模型…'});setFrame(null);setAttempt(value=>value+1)}}>重新载入模型</button>}
          {frame && <details className={styles.metrics}>
            <summary>实际绘制参数</summary>
            <table><thead><tr><th>参数</th><th>当前值</th><th>目标值</th></tr></thead>
              <tbody>{PARAMETERS.map(([key,label]) => <tr key={key}><th>{label}</th>
                <td data-pose={key}>{frame.pose[key].toFixed(3)}</td><td>{MOODS[target.mood][key].toFixed(3)}</td>
              </tr>)}</tbody>
            </table>
            <p>眨眼开度 {frame.pose.eyeOpen.toFixed(3)} · 发束位移 {frame.pose.hair.toFixed(3)}</p>
            <p>视线 X <span data-pose="lookX">{frame.pose.lookX.toFixed(3)}</span> / Y <span data-pose="lookY">{frame.pose.lookY.toFixed(3)}</span></p>
            <p>抬臂 <span data-pose="armReach">{frame.pose.armReach.toFixed(3)}</span> · 转腕 <span data-pose="wristTurn">{frame.pose.wristTurn.toFixed(3)}</span> · 指弯 <span data-pose="fingerCurl">{frame.pose.fingerCurl.toFixed(3)}</span></p>
            <output data-pose="time">动画时间 {frame.pose.time.toFixed(3)} s</output>
          </details>}
          <div className={styles.resources}>
            <a href="/characters/models/artifact101/model.json" target="_blank" rel="noreferrer">骨骼与图层清单</a>
            <a href="/source/live2d/artifact101/layers-contact.png" target="_blank" rel="noreferrer">27 层分解图</a>
          </div>
          <small>共用角色页的 Canvas 骨骼渲染器。表情改变参数；此页仅加载一张模型纹理。</small>
        </section>
      </div>
    </main>
  </div>
}
