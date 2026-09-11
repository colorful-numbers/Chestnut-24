import Head from 'next/head'
import Link from 'next/link'
import { useCallback, useRef, useState } from 'react'
import Navbar from '../navbar'
import LayeredCharacterPuppet from '../../components/LayeredCharacterPuppet'
import { MOODS, moodFromExpression } from '../../lib/puppet/motion.mjs'
import { FINGERS } from '../../lib/puppet/gestures.mjs'
import { PUPPET_RIGS } from '../../lib/puppetRigs'
import styles from '../../styles/puppet-sample.module.css'

const STATES = [
  ['neutral', '平静'], ['happy', '开心'], ['sincerely', '真诚'],
  ['focused', '专注'], ['tired', '疲倦'], ['uncertain', '疑惑'], ['indifference', '淡然'], ['surprised','惊讶'],
].map(([id,label]) => ({id,label,mood:moodFromExpression(id)}))
const PARAMETERS = [
  ['lid','眼睑开度'], ['smile','嘴角'], ['jawOpen','情绪张口'], ['pupilScale','瞳孔大小'], ['irisScale','虹膜大小'], ['browLift','眉毛高度'],
  ['browAngle','眉毛角度'], ['tilt','头部倾斜'], ['drop','头部高度'],
  ...['left','right'].flatMap(side=>[
    ...['ElbowX','ElbowY','WristX','WristY','HandAngle','HandScale','HandYaw'].map((key,i)=>[
      side+key,`${side==='left' ? '画面左' : '画面右'}${['肘 X','肘 Y','腕 X','腕 Y','手掌转角','手掌大小','朝向（掌心 1 / 侧面 0 / 手背 -1）'][i]}`]),
    ...FINGERS.map((finger,i)=>[`${side}${finger[0].toUpperCase()}${finger.slice(1)}Curl`,
      `${side==='left' ? '左' : '右'}${['拇指','食指','中指','无名指','小指'][i]}`]),
  ]),
]
const POSE_LABELS={neutral:'右手靠近发梢，左臂垂下',happy:'双手抬起，食指和小指伸展',open:'双手在胸前合拢',focused:'右手靠近下巴，左臂横放',tired:'左手靠近脸颊，右臂横放',uncertain:'双臂向下，双手靠拢',reserved:'右手靠近脸侧，左臂横放'}
const MODEL=PUPPET_RIGS.artifact101

// This route has no narrative loader, provider requests or story-storage effects.
export default function PuppetSamplePage() {
  const [target, setTarget] = useState(STATES[0])
  const [previous, setPrevious] = useState('平静')
  const [playbackRate, setPlaybackRate] = useState(1)
  const [paused, setPaused] = useState(false)
  const [followPointer, setFollowPointer] = useState(true)
  const [speaking, setSpeaking] = useState(false)
  const [zoom, setZoom] = useState(false)
  const [reference, setReference] = useState(false)
  const [handView,setHandView] = useState('auto')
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
  const targetPose={...MOODS[target.mood],...(handView==='auto' ? {} : {leftHandYaw:Number(handView),rightHandYaw:Number(handView)})}
  const settled = frame?.mood === target.mood && PARAMETERS.every(([key]) =>
    Math.abs(frame.pose[key]-targetPose[key]) < 0.002)
  const ready = status.code === 'ready'
  const transition = !ready ? '等待模型' : paused ? '已暂停在当前姿态' : settled ? '已到达目标' : '正在过渡'

  return <div className="info-site character-route">
    <Head><title>Artifact101 · 表情过渡测试</title><meta name="robots" content="noindex" /></Head>
    <Navbar />
    <main className={`character-display character-display--open character-display--modal ${styles.sample}`}>
      <div className={`character-stage ${styles.stage}`}>
        <Link className="character-stage__back" href="/cast">返回角色列表</Link>
        <div className={`${styles.viewport} ${zoom ? styles.zoom : ''} ${reference ? styles.referenceMode : ''}`}>
          <LayeredCharacterPuppet key={attempt} characterId="artifact101"
            src={`/characters/artifact101/expression-${target.id}.png`} alt="作品101分层动画模型"
            fallback={false} allowReducedMotion={allowReducedMotion} speaking={speaking}
            playback={{playbackRate,paused,followPointer,handYaw:handView==='auto' ? undefined : Number(handView)}} onFrame={painted} onStatus={setStatus} />
          {reference && <><img className={styles.referenceImage} src={`/characters/artifact101/expression-${target.id==='surprised' ? 'neutral' : target.id}.png`} alt={`${target.id==='surprised' ? '平静（无惊讶原图）' : target.label}原静态姿态`} />
            <span className={styles.referenceLabel}>原静态姿态</span><span className={styles.modelLabel}>动态模型</span></>}
          {!ready && <div className={styles.unavailable} role="status">{status.message}</div>}
        </div>
        <section className={`dialog-window ${styles.panel}`} aria-label="动画测试控制">
          <div className="dialog-window__speaker"><span>作品101</span><strong>Live2D 动画样本</strong></div>
          <h1>表情过渡测试</h1>
          <p>选择下一种表情；过渡中可再次选择。使用慢速和暂停观察中间姿态。</p>
          <p>{POSE_LABELS[target.mood] || POSE_LABELS.neutral}。双手与十指随情绪过渡；衣物和发饰分别跟随运动。</p>
          <p className={styles.transition} aria-live="polite" data-transition={settled ? 'settled' : 'moving'}>
            {previous} → {target.label} · {transition}
          </p>
          <div className={`dialog-choices ${styles.choices}`} aria-label="下一表情状态">
            {STATES.map(state => <button type="button" key={state.id} disabled={!ready}
              aria-pressed={target.id === state.id} onClick={() => choose(state)}>{state.label}</button>)}
          </div>
          <div className={styles.playback}>
            <label>手部视图<select value={handView} onChange={e=>setHandView(e.target.value)}>
              <option value="auto">跟随情绪</option><option value="1">掌心</option><option value="-1">手背</option><option value="0">侧面</option>
            </select></label>
            <label>播放速度<select value={playbackRate} onChange={e => setPlaybackRate(Number(e.target.value))}>
              <option value="1">1× 正常</option><option value="0.5">0.5×</option>
              <option value="0.25">0.25×</option><option value="0.1">0.1× 慢放</option>
            </select></label>
            <button type="button" disabled={!ready} aria-pressed={paused} onClick={() => setPaused(value => !value)}>{paused ? '继续动画' : '暂停动画'}</button>
            <label><input type="checkbox" checked={zoom} onChange={e => setZoom(e.target.checked)} />放大面部</label>
            <label><input type="checkbox" checked={reference} onChange={e => {setReference(e.target.checked);setZoom(false)}} />对照原立绘</label>
            <label><input type="checkbox" checked={followPointer} onChange={e => setFollowPointer(e.target.checked)} />视线跟随指针</label>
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
                <td data-pose={key}>{frame.pose[key].toFixed(3)}</td><td>{targetPose[key].toFixed(3)}</td>
              </tr>)}</tbody>
            </table>
            <p>眨眼开度 {frame.pose.eyeOpen.toFixed(3)} · 发束位移 {frame.pose.hair.toFixed(3)} · 实际张口 <span data-pose="mouthOpen">{frame.pose.mouthOpen.toFixed(3)}</span></p>
            <p>视线 X <span data-pose="lookX">{frame.pose.lookX.toFixed(3)}</span> / Y <span data-pose="lookY">{frame.pose.lookY.toFixed(3)}</span></p>
            <p>衣物与发饰摆角</p>
            {Object.entries(MODEL.bones).filter(([,bone])=>bone.physics).map(([name])=><div key={name}>{name} <span data-secondary={name}>{(frame.pose[`secondary:${name}`] || 0).toFixed(4)}</span></div>)}
            <output data-pose="time">动画时间 {frame.pose.time.toFixed(3)} s</output>
          </details>}
          <div className={styles.resources}>
            <a href="/characters/models/artifact101/model.json" target="_blank" rel="noreferrer">骨骼与图层清单</a>
            <a href="/source/live2d/artifact101/layers-contact.png" target="_blank" rel="noreferrer">{MODEL.drawOrder.length} 层分解图</a>
          </div>
          <small>共用角色页的 Canvas 骨骼渲染器。表情改变参数；此页仅加载一张模型纹理。</small>
        </section>
      </div>
    </main>
  </div>
}
