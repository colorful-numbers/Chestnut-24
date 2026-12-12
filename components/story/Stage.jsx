import dynamic from 'next/dynamic'
import { useEffect, useState } from 'react'
import { ArrowLeft, ArrowRight, ChevronRight, GitBranch, Maximize, Minimize, Pause, Play, RotateCcw } from 'lucide-react'
import { frameState, parentTrail } from '../../lib/story-play.mjs'
import { directedGaze } from '../../lib/art/catalog.mjs'
import { resolveShot } from '../../lib/story-shots.mjs'
import { pageForOffset } from '../../lib/narrative/dialogue.mjs'
import useDialoguePages from '../narrative/useDialoguePages'
import ShotLight, { Backdrop } from './ShotLight'
import { useMotion } from '../SiteEffects'
import useStageFocus from './useStageFocus'

const Puppet = dynamic(() => import('../LayeredCharacterPuppet'), { ssr: false })
const number = value => String(value).padStart(2, '0')

export default function Stage({ scene, routes = [], people, art, shots = art?.shots, cursor, move, nextScene, previousScene, draft = false }) {
  const { branch, beat, frame, count, choices, previous, next } = frameState(scene, routes, cursor)
  const [auto, setAuto] = useState(false)
  const { enabled } = useMotion()
  const { stage, toggle, expanded, setExpanded } = useStageFocus()
  const focusLabel = expanded ? '退出专注阅读' : '专注阅读'
  const [{ location, offset }, setPosition] = useState({})
  const here = [scene.id, branch?.id || '', frame].join('/')
  const { textRef, pages } = useDialoguePages(beat.text, true, true)
  const part = location === here ? pageForOffset(pages, offset) : 0
  const caption = pages[part]?.text || beat.text
  const last = part >= pages.length - 1
  const setPart = index => setPosition({ location: here, offset: pages[index].start })
  const jump = target => { setPosition({}); move(target) }
  const actor = people.find(person => person.id === beat.speaker)
  const visual = resolveShot(art, beat, actor, branch ? beat.shot : shots?.[frame], people)
  const { portraitUrl: portrait, characterId: actorId } = visual
  const trail = parentTrail(routes, branch)
  const canAdvance = Boolean(!last || next || (!branch && nextScene))
  const forward = () => !last ? setPart(part + 1) : next ? jump(next) : !branch && nextScene?.()
  const back = () => part ? setPart(part - 1) : previous ? jump(previous) : previousScene?.()
  const atChoice = last && choices.length > 0
  useEffect(() => {
    const pause = () => { if (document.hidden) setAuto(false) }
    document.addEventListener('visibilitychange', pause)
    return () => document.removeEventListener('visibilitychange', pause)
  }, [])
  useEffect(() => {
    if (!auto) return
    if (atChoice || !canAdvance) { setAuto(false); return }
    const timer = setTimeout(forward, visual.seconds ? visual.seconds * 1000 : Math.max(2400, Array.from(caption).length * 205))
    return () => clearTimeout(timer)
  }, [auto, here, caption, part, atChoice, canAdvance, visual.seconds])
  const select = action => { setAuto(false); action() }
  const navigate = event => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return
    if (event.key === 'ArrowLeft') {
      event.preventDefault()
      select(back)
    } else if (['ArrowRight', 'Enter', ' '].includes(event.key)) {
      event.preventDefault()
      if (atChoice) event.currentTarget.nextElementSibling?.querySelector('button')?.focus()
      else if (canAdvance) select(forward)
    }
  }
  return <section ref={stage} className="cx-stage" aria-label={expanded ? '专注阅读' : '试演'}
    role={expanded ? 'dialog' : undefined} aria-modal={expanded || undefined}>
    <div className="cx-screen" role="group" tabIndex={0} aria-keyshortcuts="ArrowLeft ArrowRight Space"
      aria-label="播放画面，左右键翻页，空格继续" onKeyDown={navigate}
      data-advance={canAdvance && !atChoice} onClick={event => {
        if (event.target.closest('button, input, a') || window.getSelection()?.toString()) return
        if (canAdvance && !atChoice) select(forward)
      }}>
      <ShotLight light={visual.light}>
        <Backdrop key={visual.backgroundUrl || scene.id} visual={visual} scene={scene} />
        {portrait && <div className="cx-actor" data-place={visual.placement || 'center'} data-size={visual.framing || 'wide'}>
          {enabled && visual.animated && portrait.startsWith('/characters/' + actorId + '/expression-')
            ? <Puppet key={actorId} characterId={actorId} src={portrait} alt={people.find(p => p.id === actorId)?.name || ''} speaking={visual.motion === 'speaking'}
                playback={{ gazeAt: directedGaze(visual.gaze) }} />
            : <img src={portrait} alt={people.find(p => p.id === actorId)?.name || ''} />}
        </div>}
      </ShotLight>
      {!visual.light && !visual.backgroundUrl && !portrait &&
        <div key={scene.id} aria-hidden="true" className="cx-exposure" />}
      <div className="cx-slate">
        <span>{scene.time}{portrait?.startsWith('blob:') && ' · 临时立绘'}</span>
        <span>{branch ? (draft ? '草稿试演' : '分支') : '原文'}　{number(frame + 1)} / {number(count)}</span>
      </div>
      <div className="cx-caption">
        <div>{actor?.name || (branch ? branch.title : scene.title)}
          {pages.length > 1 && <small>{part + 1} / {pages.length} 页</small>}</div>
        <p aria-live="polite" ref={textRef}>{caption}</p>
      </div>
    </div>
    {atChoice && <div className="cx-choices" aria-label="选择后续路线">
      {choices.map(choice => <button key={choice.id} type="button" onClick={() => select(() => jump({ branch: choice.id, frame: 0 }))}>
        <GitBranch size={15} />{choice.title}<ChevronRight size={15} />
      </button>)}
      {canAdvance && <button type="button" onClick={() => select(forward)}>沿当前路线继续 <ChevronRight size={15} /></button>}
    </div>}
    <div className="cx-transport">
      <button title="前一格" aria-label="前一格" disabled={!part && !previous && !previousScene} onClick={() => select(back)}><ArrowLeft size={18} /></button>
      <button disabled={!canAdvance || atChoice} aria-label={auto ? '暂停' : '自动播放'} onClick={() => setAuto(value => !value)}>
        {auto ? <Pause size={16} /> : <Play size={16} />}
      </button>
      <input aria-label="分镜进度" type="range" min={0} max={Math.max(0, count - 1)} value={frame} disabled={count < 2}
        onChange={e => select(() => jump({ branch: branch?.id, frame: Number(e.target.value) }))} />
      <button title="回到片段开头" aria-label="回到片段开头" onClick={() => select(() => jump({ frame: 0 }))}><RotateCcw size={16} /></button>
      <button aria-label="后一格" title="后一格" disabled={!canAdvance || atChoice} onClick={() => select(forward)}><ArrowRight size={18} /></button>
      <button ref={toggle} title={focusLabel} aria-label={focusLabel} aria-pressed={expanded}
        onClick={() => setExpanded(value => !value)}>{expanded ? <Minimize size={18} /> : <Maximize size={18} />}</button>
    </div>
    {branch && <nav className="cx-trail" aria-label="分支路径">
      {last && !next && !atChoice && <button onClick={() => select(() => jump({ branch: branch.parentId, frame: branch.anchor }))}>回到上次选择</button>}
      <button onClick={() => select(() => jump({ frame: trail[0].anchor }))}>回到原文</button>
      {trail.map((item, i) => <button key={item.id} onClick={() => select(() => jump({ branch: item.id, frame: trail[i + 1]?.anchor || 0 }))}>
        <ChevronRight size={14} /> {item.title}
      </button>)}
    </nav>}
  </section>
}
