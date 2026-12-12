import { ArrowRight, GitBranch, Pencil, Play } from 'lucide-react'
import { parentTrail } from '../../lib/story-play.mjs'
import { Strip } from './MapViews'
import { resolveShot } from '../../lib/story-shots.mjs'
import ShotLight, { Backdrop } from './ShotLight'

// Each branch has exactly one incoming choice. Group siblings by the
// paragraph/beat they leave, so an alternative never looks like a sequel.
export default function Paths({ scenes, scene, routes, people, local, go, select, cursor, art }) {
  const localRoutes = routes.filter(item => item.scene === scene.id)
  const active = localRoutes.find(item => item.id === cursor.branch)
  const chain = parentTrail(localRoutes, active)
  const lanes = [null, ...chain]
  const choose = (branch, frame, view) => go({ view, scene: scene.id, branch: branch?.id, frame, focus: '' }, true)
  return <div className="cx-paths">
    <div className="cx-row">
      <h2>《{scene.title}》</h2>
      <span className="cx-muted">{scene.lines.length} 段原文 · {localRoutes.length} 条路线</span>
    </div>
    <Strip scenes={scenes} active={scene.id} select={item => select(item, 'paths')} />
    <p className="cx-muted">{localRoutes.length ? '从任意一格试演，选择下方的路线展开后续。没有选择时沿当前行阅读。'
      : local ? '点选任意一格试演，或从这一格开始写新的选择。' : '点选任意一格，开始阅读原文。'}</p>
    {lanes.map((route, depth) => {
      const list = route ? route.beats : scene.lines.map(text => ({ text }))
      const branch = route?.id || ''
      const selected = chain[depth]?.anchor ?? Number(cursor.frame || 0)
      return <section className="cx-paper cx-lane" key={branch || 'source'}>
        <div className="cx-row">
          <h3>{route ? <><GitBranch size={16} />{route.title}</> : '原文'}</h3>
          <div className="cx-inline">
            {route && local && <button className="cx-link" onClick={() => go({ view: 'write', edit: route.id, branch: route.parentId, frame: route.anchor, focus: '' }, true)}>
              <Pencil size={14} />编辑分支</button>}
            <button className="cx-link" onClick={() => choose(route, selected, 'board')}>回到试演 <ArrowRight size={15} /></button>
          </div>
        </div>
        <div className="cx-shots">
          {list.map((beat, index) => {
            const person = people.find(item => item.id === beat.speaker)
            const visual = resolveShot(art, beat, person, route ? beat.shot : art?.shots?.[index], people)
            const choices = localRoutes.filter(item => item.parentId === branch && item.anchor === index)
            return <div className="cx-shot" key={index} data-active={selected === index}>
              <button className="cx-frame" onClick={() => choose(route, index, 'board')}>
                <div>
                  <ShotLight light={visual.light}>
                    <Backdrop visual={visual} scene={scene} />
                    {visual.portraitUrl && <img className="cx-miniature" src={visual.portraitUrl} alt="" data-place={visual.placement} data-size={visual.framing} />}
                  </ShotLight>
                  <span><Play size={14} />{String(index + 1).padStart(2, '0')}</span>
                </div>
                <b>{person?.name || (route ? '旁白' : '原文')}</b>
                <p>{beat.text}</p>
              </button>
              <div className="cx-forks">
                {choices.map(choice => <button key={choice.id} aria-pressed={chain[depth]?.id === choice.id}
                  onClick={() => choose(choice, 0, 'paths')}><GitBranch size={14} />{choice.title}</button>)}
                {local && <button className="cx-link" onClick={() => choose(route, index, 'write')}>＋ 从此分支</button>}
              </div>
            </div>
          })}
        </div>
      </section>
    })}
  </div>
}
