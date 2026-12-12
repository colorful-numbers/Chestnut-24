import { validateShot } from '../story-shots.mjs'
import { characterFields, worldFields } from './forms.mjs'

export const MAX_BACKUP_SIZE = 12 * 1024 * 1024
const format = 'chestnut-workshop/1'
const check = value => {
  if (!value) throw new Error('备份格式有误，或包含无法识别的镜头、引用或路线。原草稿保持不变。')
}
const id = value => typeof value === 'string' && /^[a-z0-9][a-z0-9-]{0,63}$/.test(value) && !Object.hasOwn(Object.prototype, value)
const plain = value => value && typeof value === 'object' && !Array.isArray(value)
function str(value, limit = 4000) {
  check(typeof value === 'string' && !value.includes('\0') && value.length <= limit)
  return value
}
function objectOf(raw, validKey, convert) {
  check(plain(raw))
  return Object.fromEntries(Object.entries(raw).map(([key, item]) => {
    check(validKey(key))
    return [key, convert(item, key)]
  }))
}
function pick(raw, names) {
  check(plain(raw))
  return Object.fromEntries(names.filter(name => Object.hasOwn(raw, name)).map(name => [name, str(raw[name], 100000)]))
}
function ref(value) {
  check(plain(value) && Number.isSafeInteger(value.index) && value.index >= 0 && /^(scene|cast|event|memory|rule|term):[a-zA-Z0-9:_-]+$/.test(value.key))
  return { key: str(value.key, 180), index: value.index, text: str(value.text, 100000) }
}
function beat(value) {
  check(plain(value) && (value.speaker === '' || id(value.speaker)))
  const expression = str(value.expression || '', 250)
  if (expression) check(expression.startsWith('/characters/' + value.speaker + '/') && /^\/characters\/[a-z0-9-]+\/expression-[a-z0-9-]+\.(?:png|webp)$/.test(expression))
  return { speaker: value.speaker, expression, text: str(value.text, 1200), ...(value.shot ? { shot: validateShot(value.shot) } : {}) }
}
function route(value) {
  check(plain(value) && id(value.id) && id(value.scene) && (value.parentId === '' || id(value.parentId)))
  check(Array.isArray(value.beats) && value.beats.length > 0 && value.beats.length <= 40)
  check(Array.isArray(value.refs) && value.refs.length > 0 && value.refs.length <= 12)
  check(Array.isArray(value.evidence) && value.evidence.every(n => Number.isInteger(n) && n > 0 && n <= value.refs.length))
  check(Array.isArray(value.review) && value.review.length <= 10)
  check(Number.isSafeInteger(value.anchor) && value.anchor >= 0)
  const result = {
    ...pick(value, ['date', 'pov', 'owner', 'knownOn', 'direction', 'constraint', 'version', 'inference']),
    id: value.id, scene: value.scene, parentId: value.parentId, anchor: value.anchor,
    title: str(value.title, 100), origin: value.origin === 'model' ? 'model' : 'author',
    kind: value.kind === 'memory' ? 'memory' : 'event',
    refs: value.refs.map(ref), evidence: value.evidence, review: value.review.map(item => str(item, 800)), beats: value.beats.map(beat),
  }
  // A receipt isn't authority. The export API verifies the actual document.
  if (value.saved) {
    const { path, revision, length } = value.saved
    check(/^(?:events|characters\/[a-z0-9-]+\/memory)\/[0-9X]{8}\.md$/.test(path) && /^[a-f0-9]{64}$/.test(revision))
    check(length === undefined || (Number.isSafeInteger(length) && length > 0 && length <= 100000))
    result.saved = { path: str(path, 150), revision: str(revision, 64), ...(length ? { length } : {}) }
  }
  return result
}

// Project every field on both sides of a file transfer. Restoring a draft
// never imports provider settings, sends a queued request or writes a file.
export function privateBackup(work) {
  check(plain(work) && Array.isArray(work.routes) && Array.isArray(work.pins) && work.pins.length <= 11)
  const routes = work.routes.map(route)
  const map = new Map(routes.map(item => [item.id, item]))
  check(map.size === routes.length)
  const visited = new Set()
  for (const item of routes) {
    const chain = new Set()
    let cursor = item
    while (cursor.parentId && !visited.has(cursor)) {
      const parent = map.get(cursor.parentId)
      check(!chain.has(cursor) && parent && parent.scene === cursor.scene && cursor.anchor < parent.beats.length)
      chain.add(cursor)
      cursor = parent
    }
    for (const member of chain) visited.add(member)
  }
  const pins = work.pins.map(ref)
  const sheets = objectOf(work.sheets, key => ['@world', '@new'].includes(key) || id(key), (sheet, key) => {
    const schema = key === '@world' ? worldFields : characterFields
    const fields = pick(sheet.fields || {}, schema.map(([name]) => name))
    return { ...pick(sheet, ['id']), ...(Object.keys(fields).length ? { fields } : {}) }
  })
  const prompts = objectOf(work.prompts, key => /^[a-z0-9-]+\/[a-z0-9-]*\/\d+$/.test(key),
    item => pick(item, ['date', 'pov', 'direction', 'constraint']))
  const shots = objectOf(work.shots || {}, id, frames => objectOf(frames, key => /^\d+$/.test(key),
    record => ({ text: str(record.text, 100000), shot: validateShot(record.shot) })))
  return { format, routes, pins, sheets, prompts, shots }
}

export function readBackup(text) {
  check(typeof text === 'string' && text.length <= MAX_BACKUP_SIZE)
  let parsed
  try { parsed = JSON.parse(text) } catch { check(false) }
  check(parsed?.format === format)
  const { routes, pins, sheets, prompts, shots } = privateBackup(parsed)
  return { routes, pins, sheets, prompts, shots, jobs: [] }
}
