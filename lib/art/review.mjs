import { DEFAULT_ASSETS, TRACKS, backgroundFor, paletteFor, portraitFor, trackFor } from './catalog.mjs'
import { checkAssets, checkNotes, checkReview, checkSceneId, invalid, isObject, parseJSON } from './schema.mjs'

export const ART_REVIEW_KEY = 'chestnut-art-review-v1'
const now = () => new Date().toISOString()
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)

export function newReview() {
  return {
    assets: { ...DEFAULT_ASSETS },
    tracks: Object.fromEntries(TRACKS.map(({ id }) => [id, { stage: 0, credit: '', notes: '', approved: false }])),
    versions: [], updatedAt: '',
  }
}

export function artStatus(review) {
  const approved = TRACKS.filter(track => review.tracks[track.id].approved).length
  return {
    approved, total: TRACKS.length, ready: approved === TRACKS.length,
    palette: paletteFor(review.assets.background), updatedAt: review.updatedAt,
  }
}

// Only the active track's choices can change. A cast change discards the old
// actor's expression and directions. Invalidate every dependent approval.
export function revise(review, id, patch, at = now()) {
  const track = trackFor(id)
  if (!track || !isObject(patch)) invalid('无法识别要修改的工序。')
  const old = review.assets
  const next = { ...old }
  for (const key of track.fields) if (Object.hasOwn(patch, key)) next[key] = patch[key]
  if (old.characterId !== next.characterId) {
    next.expression = 'neutral'
    next.motion = next.characterId ? 'idle' : 'still'
    next.gaze = 'camera'
    if (!next.characterId) Object.assign(next, { placement: 'center', framing: 'wide' })
  }
  if (next.motion === 'still') next.gaze = 'camera'
  const assets = checkAssets(next)
  const meta = checkNotes({ ...review.tracks[id], ...patch })
  if (same(assets, old) && same(meta, checkNotes(review.tracks[id]))) return review
  return reopenTrack({ ...review, assets, tracks: { ...review.tracks, [id]: meta } }, id, at)
}

export function reopenTrack(review, id, at = now()) {
  if (!trackFor(id)) invalid('无法识别要重新审片的工序。')
  const tracks = { ...review.tracks, [id]: { ...review.tracks[id], approved: false } }
  for (const other of TRACKS) {
    if (other.requires.includes(id)) tracks[other.id] = { ...tracks[other.id], approved: false }
  }
  return { ...review, tracks, updatedAt: at }
}

export function approvalBlocker(review, id) {
  if (id === 'background' && review.assets.background === 'none') return '等待下一轮色稿，暂不能通过。'
  const pending = trackFor(id).requires.filter(key => !review.tracks[key].approved)
  return pending.length ? '请先通过' + pending.map(key => trackFor(key).title).join('、') + '。' : ''
}

export function previewTrack(review, id) {
  if (!trackFor(id)) invalid('找不到要预览的工序。')
  return { track: id, assets: review.assets, ...checkNotes(review.tracks[id]), updatedAt: review.updatedAt }
}

function snapshot(review, id, kind, at) {
  return { at, kind, track: id, assets: review.assets, ...checkNotes(review.tracks[id]) }
}

export function saveVersion(review, id, at = now()) {
  const item = snapshot(review, id, 'version', at)
  return checkReview({ ...review, updatedAt: at, versions: [...review.versions, item] })
}

export function approveVersion(review, id, preview, at = now()) {
  if (!same(preview, previewTrack(review, id))) invalid('镜头已变更，请重新预览。')
  const reason = approvalBlocker(review, id)
  if (reason) invalid(reason)
  const tracks = { ...review.tracks, [id]: { ...review.tracks[id], approved: true } }
  const item = snapshot(review, id, 'approval', at)
  return checkReview({ ...review, tracks, updatedAt: at, versions: [...review.versions, item] })
}

export function canRestore(review, item) {
  return !['animation', 'expression', 'assembly'].includes(item.track)
    || item.assets.characterId === review.assets.characterId
}

export function restoreVersion(review, item, at = now()) {
  if (!review.versions.includes(item) || !canRestore(review, item))
    invalid('当前角色与历史版本不符，请先恢复对应的角色 CG。')
  const changed = revise(review, item.track, { ...item.assets, ...checkNotes(item) }, at)
  if (changed === review) return review
  return checkReview({ ...changed, versions: [...review.versions, snapshot(review, item.track, 'backup', at)] })
}

// Keep one matching approval per active track when the user explicitly
// archives a large collection. The downloaded backup retains all versions.
export function archiveOldVersions(review, at = now()) {
  const keep = TRACKS.filter(({ id }) => review.tracks[id].approved).map(({ id }) =>
    [...review.versions].reverse().find(item => item.kind === 'approval' && item.track === id))
  return checkReview({ ...review, versions: keep, updatedAt: at })
}

function loadBook(storage) {
  const raw = storage.getItem(ART_REVIEW_KEY)
  if (raw === null) return {}
  const record = parseJSON(raw)
  if (!isObject(record)) invalid('浏览器中的美术索引格式无效，请保留原记录。')
  return record
}

function selectReview(book, sceneId) {
  checkSceneId(sceneId)
  return Object.hasOwn(book, sceneId) ? checkReview(book[sceneId]) : newReview()
}

export function loadReview(sceneId, storage = window.localStorage) {
  return selectReview(loadBook(storage), sceneId)
}

export function persistReview(sceneId, next, expected, storage = window.localStorage) {
  const book = loadBook(storage)
  if (!same(selectReview(book, sceneId), checkReview(expected)))
    invalid('另一窗口更新了该镜头。请先导出当前记录，再重新载入本机版本。')
  const review = checkReview(next)
  storage.setItem(ART_REVIEW_KEY, JSON.stringify({ ...book, [sceneId]: review }))
  return review
}

function readOnly(sceneId, storage) {
  if (!storage && typeof window === 'undefined') return newReview()
  try { return loadReview(sceneId, storage) }
  catch { return newReview() }
}

export function readArtStatus(sceneId, storage) {
  return artStatus(readOnly(sceneId, storage))
}

export function readApprovedArt(sceneId, storage) {
  const { assets, tracks } = readOnly(sceneId, storage)
  const characterId = tracks.cg.approved ? assets.characterId : ''
  const expression = characterId && tracks.expression.approved ? assets.expression : ''
  const motion = characterId && tracks.animation.approved ? assets.motion : 'still'
  return {
    backgroundUrl: tracks.background.approved ? backgroundFor(assets.background).url : '',
    characterId, expression, portraitUrl: portraitFor(characterId, expression || 'neutral'),
    animated: motion !== 'still', motion, gaze: motion !== 'still' ? assets.gaze : 'camera',
    placement: tracks.assembly.approved ? assets.placement : 'center',
    framing: tracks.assembly.approved ? assets.framing : 'wide',
  }
}
