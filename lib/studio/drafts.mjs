import { lineRef, sourceKey, blankBeat } from './forms.mjs'
import { parentTrail } from '../story-play.mjs'
import { findNode } from '../atlas.mjs'

export const WORK_KEY = 'chestnut-studio-v1'
export const emptyWork = () => ({ pins: [], sheets: {}, shots: {}, routes: [], prompts: {}, jobs: [] })
export function restoreWork(raw) {
  if (!raw) return emptyWork()
  const parsed = JSON.parse(raw)
  if (!parsed || !['pins', 'routes', 'jobs'].every(key => Array.isArray(parsed[key])) ||
    !parsed.prompts || !parsed.sheets) throw new Error('本地草稿格式异常，未覆盖原数据。')
  return { ...parsed, jobs: parsed.jobs.map(job => ({ ...job, status: 'failed', error: '页面已重载，请核对后手动重试。' })) }
}

export function branchInput(nav, work) {
  const { scene } = nav.play
  const parent = nav.branch
  const trail = parentTrail(work.routes, parent)
  const at = trail[0]?.anchor ?? nav.frame
  const ref = lineRef(scene, at)
  const refs = [ref, ...work.pins.filter(pin => sourceKey(pin) !== sourceKey(ref))]
  const key = [scene.id, parent?.id || '', nav.frame].join('/')
  const form = work.prompts[key] || {}
  const input = {
    scene: scene.id, anchor: nav.frame, parentId: parent?.id || '', refs,
    date: form.date ?? parent?.date ?? '', pov: form.pov ?? parent?.pov ?? '',
    constraint: form.constraint ?? parent?.constraint ?? '', direction: form.direction || '',
    // Follow only the path the reader has actually seen. Later lines from
    // a parent and the other choices at that fork are alternate futures.
    parent: trail.length ? trail.flatMap((route, depth) =>
      route.beats.slice(0, (trail[depth + 1]?.anchor ?? nav.frame) + 1)
        .map(({ speaker, text, expression }) => ({ speaker, text, expression }))) : null,
  }
  return { key, input }
}

export function makeRoute(input, suggestion, version) {
  return {
    id: crypto.randomUUID(), scene: input.scene, parentId: input.parentId, anchor: input.anchor,
    date: input.date, pov: input.pov, constraint: input.constraint, direction: input.direction, refs: input.refs,
    title: suggestion?.title || '未命名分支', beats: suggestion?.beats || [blankBeat()],
    evidence: suggestion?.evidence || [], inference: suggestion?.inference || '', review: suggestion?.review || [],
    origin: suggestion ? 'model' : 'author', version, kind: 'event', owner: input.pov || '',
  }
}

export function staleRoute(route, routes, nodes) {
  const chain = parentTrail(routes, route)
  const head = chain[0]
  return !head || Boolean(head.parentId) || head.refs?.[0]?.key !== 'scene:' + head.scene ||
    head.refs[0].index !== head.anchor || chain.some((item, i) =>
      item.scene !== head.scene || (i && !chain[i - 1].beats[item.anchor]) ||
      item.refs.some(ref => findNode(nodes, ref.key)?.lines[ref.index] !== ref.text))
}

export function activeRoutes(routes, nodes) {
  return routes.filter(route => !staleRoute(route, routes, nodes) &&
    parentTrail(routes, route).every(item => !item.archived && item.beats.length &&
      item.title.trim() && item.beats.every(beat => beat.text.trim())))
}
