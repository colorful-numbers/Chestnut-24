import {
  DEFAULT_ASSETS, FRAMING, GAZE, MOTION, PLACEMENT, TRACKS, backgroundFor, castFor, trackFor,
} from './catalog.mjs'

export const NOTE_LIMIT = 800
export const CREDIT_LIMIT = 180
export const MAX_VERSIONS = 400
export const MAX_BYTES = 2 * 1024 * 1024

export function invalid(reason) {
  throw new Error('未处理美术记录，art/review — ' + reason)
}

export const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value)
const bounded = (text, max) => typeof text === 'string' && text.length <= max
const validDate = value => bounded(value, 24) && Number.isFinite(Date.parse(value))
  && new Date(value).toISOString() === value

export function checkSceneId(value) {
  if (!bounded(value, 100) || !/^[a-z0-9][a-z0-9_-]*$/.test(value) || Object.hasOwn(Object.prototype, value))
    invalid('镜头编号无效。')
  return value
}

export function checkAssets(assets, { allowStill = false } = {}) {
  // A cast card may have an approved still without a layered rig. This
  // exception applies only to stage direction, never to rig approvals.
  const still = allowStill && typeof assets?.characterId === 'string' && /^[a-z0-9][a-z0-9-]{0,63}$/.test(assets.characterId)
    && !castFor(assets.characterId) && assets.expression === 'neutral' && assets.motion === 'still'
  if (!isObject(assets) || !backgroundFor(assets.background)
    || (!still && !castFor(assets.characterId)?.expressions.includes(assets.expression))
    || ![MOTION, GAZE, PLACEMENT, FRAMING].every((list, i) => {
      const option = assets[['motion', 'gaze', 'placement', 'framing'][i]]
      return typeof option === 'string' && Object.hasOwn(list, option)
    })
    || (!assets.characterId && (assets.motion !== 'still' || assets.placement !== 'center' || assets.framing !== 'wide'))
    || (assets.motion === 'still' && assets.gaze !== 'camera')) {
    invalid('包含未知素材、视线、表情或不兼容的构图。')
  }
  return Object.fromEntries(Object.keys(DEFAULT_ASSETS).map(key => [key, assets[key]]))
}

export function checkNotes(meta) {
  if (!isObject(meta) || !Number.isInteger(meta.stage) || meta.stage < 0 || meta.stage > 2
    || !bounded(meta.credit, CREDIT_LIMIT) || !bounded(meta.notes, NOTE_LIMIT))
    invalid('请检查工序、来源与批注长度。')
  return { stage: meta.stage, credit: meta.credit, notes: meta.notes }
}

function checkVersion(item) {
  if (!isObject(item) || !trackFor(item.track) || !validDate(item.at)
    || !['version', 'approval', 'import', 'backup'].includes(item.kind))
    invalid('版本缺少有效的工序或时间。')
  return {
    at: item.at, kind: item.kind, track: item.track,
    assets: checkAssets(item.assets), ...checkNotes(item),
  }
}

export function checkReview(value) {
  if (!isObject(value) || !isObject(value.tracks) || !Array.isArray(value.versions)
    || !(value.updatedAt === '' || validDate(value.updatedAt))) invalid('审片单格式不完整。')
  if (value.versions.length > MAX_VERSIONS) invalid('版本数超过 400，请先导出并归档旧版。')
  const assets = checkAssets(value.assets)
  const versions = value.versions.map(checkVersion)
  const tracks = {}
  for (const { id, requires, fields } of TRACKS) {
    const entry = value.tracks[id]
    const meta = checkNotes(entry)
    if (typeof entry.approved !== 'boolean') invalid('工序状态无效。')
    if (entry.approved) {
      const approved = versions.some(item => item.track === id && item.kind === 'approval'
        && fields.every(key => item.assets[key] === assets[key])
        && item.notes === meta.notes && item.credit === meta.credit && item.stage === meta.stage)
      if (!approved || requires.some(other => !tracks[other].approved) || (id === 'background' && assets.background === 'none'))
        invalid('缺少对应的审片记录或前置工序。')
    }
    tracks[id] = { ...meta, approved: entry.approved }
  }
  return { assets, tracks, versions, updatedAt: value.updatedAt }
}

export function parseJSON(input) {
  if (typeof input !== 'string') invalid('审片单需要 JSON 文本。')
  try { return JSON.parse(input) }
  catch { invalid('JSON 文件损坏，请选择完整的审片单。') }
}
