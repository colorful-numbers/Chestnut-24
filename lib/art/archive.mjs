import { TRACKS, paletteFor } from './catalog.mjs'
import { newReview, revise } from './review.mjs'
import { MAX_BYTES, checkNotes, checkReview, checkSceneId, invalid, parseJSON } from './schema.mjs'

const project = 'chestnut-24'
const study = '2026-11-27'
const format = 'chestnut-art-review'

export function encodeReview(sceneId, value) {
  const review = checkReview(value)
  const candidate = paletteFor(review.assets.background)
  const json = JSON.stringify({
    project, format, version: 1, sceneId: checkSceneId(sceneId),
    study, candidate, notes: review.tracks.background.notes,
    status: candidate === 'none' ? 'request-another-pass' : candidate ? 'selected-for-refinement' : 'unselected',
    appliedToSite: false, review,
  })
  if (new TextEncoder().encode(json).length > MAX_BYTES) invalid('单个镜头的导出文件超过 2 MB。')
  return json
}

export function decodeReview(sceneId, text) {
  checkSceneId(sceneId)
  if (!text || typeof text !== 'string' || new TextEncoder().encode(text).length > MAX_BYTES)
    invalid('请选择不超过 2 MB 的美术审片单。')
  const value = parseJSON(text)
  if (value?.project !== project || value.appliedToSite !== false) invalid('请选择栗世界本地美术审片单。')
  if (!value.format && value.study === study && !value.review && !value.sceneId && paletteFor(value.candidate)) {
    const review = revise(newReview(), 'background', { background: value.candidate, notes: value.notes })
    return { review, paletteOnly: true }
  }
  if (value.format !== format || value.version !== 1) invalid('审片单版本不受支持。')
  if (value.sceneId !== sceneId) invalid('审片单属于另一镜头，请切换到原镜头再导入。')
  return { review: checkReview(value.review), paletteOnly: false }
}

// Imports preserve the former working copy. File-supplied approvals never
// authorize a scene here, including copies exported from another browser.
export function mergeReview(local, incoming, at = new Date().toISOString()) {
  const base = checkReview(local)
  const input = checkReview(incoming.review)
  const next = incoming.paletteOnly ? revise(base, 'background', {
    background: input.assets.background, notes: input.tracks.background.notes,
  }, at) : input
  const tracks = { ...next.tracks }
  const versions = [...base.versions]
  for (const { id } of TRACKS) {
    if (incoming.paletteOnly && id !== 'background') continue
    if (base.updatedAt) versions.push({
      track: id, at, kind: 'backup', assets: base.assets, ...checkNotes(base.tracks[id]),
    })
    tracks[id] = { ...tracks[id], approved: false }
  }
  if (incoming.paletteOnly) tracks.assembly = { ...tracks.assembly, approved: false }
  for (const item of input.versions) versions.push({ ...item, kind: 'import' })
  const unique = new Map(versions.map(item => [JSON.stringify(item), item]))
  return checkReview({ ...next, updatedAt: at, tracks, versions: [...unique.values()] })
}
