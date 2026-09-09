import { zipSync, unzipSync, strToU8, strFromU8 } from 'fflate'
import { SESSION_KEY, CHAT_KEY, OPENING_KEY, ARCHIVE_KEY, validateImport } from './client.mjs'
import { cleanLabel } from './dialogue.mjs'

const MAX_BYTES = 10 * 1024 * 1024
const PROGRESS = /^chestnut-dialogue-progress-v2:[a-z0-9-]+:(zh|en)(:[a-z0-9-]+)?$/
const bad = (cause) => { throw new Error(`对话档案未处理：narrative/archive — ${cause}`) }
const string = (value, max = 100000) => typeof value === 'string' && value.length <= max
const array = (value, max) => Array.isArray(value) && value.length <= max
const read = (storage, key, fallback) => JSON.parse(storage.getItem(key) || JSON.stringify(fallback))
const unique = (items) => [...new Map(items.map((item) => [JSON.stringify(item), item])).values()]

function messages(value) {
  if (!array(value, 4000)) bad('讨论记录格式无效或过长。')
  return value.map((item) => {
    if (!item || !['user', 'assistant'].includes(item.role) || !string(item.text)) bad('讨论记录缺少角色或文字。')
    if (item.details !== undefined && !string(item.details, 600000)) bad('讨论建议文字过长或格式错误。')
    return { role: item.role, text: item.text, ...(item.emotion && ['neutral','happy','focused','tired','uncertain','sincerely','indifference'].includes(item.emotion) ? {emotion:item.emotion} : {}), ...(item.details ? { details: item.details } : {}), ...(item.sectionTitle ? {sectionTitle:cleanLabel(item.sectionTitle,'',80)} : {}), ...(item.placeholder ? {placeholder:cleanLabel(item.placeholder,'',100)} : {}) }
  })
}

export function validateArchive(value) {
  if (!value || value.format !== 'chestnut-dialogue' || value.version !== 1 || !array(value.characters, 200) || !array(value.sessions, 500) || !array(value.discussions, 200) || !array(value.openings, 400) || !array(value.progress, 5000)) bad('ZIP 内容不是受支持的对话档案。')
  const characters = value.characters.map((item) => {
    if (!item || !/^[a-z0-9][a-z0-9-]{0,63}$/.test(item.id) || !string(item.name, 80)) bad('人物索引格式无效。')
    return { id: item.id, name: item.name }
  })
  const sessions = value.sessions.map((session) => validateImport(session, characters, true))
  if (new Set(sessions.map((s) => s.id)).size !== sessions.length || sessions.some((s) => new Set(s.turns.map((t) => t.id)).size !== s.turns.length)) bad('存档或剧情标识重复。')
  const discussions = value.discussions.map((item) => ({ messages: messages(item?.messages) }))
  const openings = value.openings.map((item) => {
    if (!item || !/^[a-z0-9-]+:(zh|en)$/.test(item.id) || !array(item.transcript, 4000)) bad('固定对话记录格式无效。')
    const transcript = item.transcript.map((line) => {
      if (!line || !string(line.speaker, 80) || !string(line.text, 8000)) bad('固定对话台词格式无效。')
      return { speaker: line.speaker, text: line.text }
    })
    return { id: item.id, transcript }
  })
  const position = (entry) => {
    if (!entry || !string(entry.node, 200) || !Number.isInteger(entry.line) || entry.line < 0) bad('阅读位置格式无效。')
    const offsets={}
    for (const key of ['offset','end']) if (entry[key]!==undefined) {
      if (!Number.isInteger(entry[key]) || entry[key]<0 || entry[key]>100000) bad('阅读分页位置无效。')
      offsets[key]=entry[key]
    }
    if (offsets.end!==undefined && offsets.end<(offsets.offset || 0)) bad('阅读分页范围无效。')
    return { node: entry.node, line: entry.line, ...offsets }
  }
  const progress = value.progress.map((item) => {
    if (!item || !PROGRESS.test(item.key) || !array(item.value?.history, 1000)) bad('阅读进度键或历史无效。')
    return { key: item.key, value: { ...position(item.value), history: item.value.history.map(position) } }
  })
  return { format: 'chestnut-dialogue', version: 1, characters, sessions, discussions, openings, progress }
}

export function collectArchive(storage, catalog) {
  const extra = read(storage, ARCHIVE_KEY, { characters: [], discussions: [], openings: [] })
  const characters = new Map(extra.characters.map((c) => [c.id, c]))
  catalog.forEach((c) => characters.set(c.id, { id: c.id, name: c.locales?.zh.title || c.name || c.id }))
  const current = messages(read(storage, CHAT_KEY, []))
  const openings = Object.entries(read(storage, OPENING_KEY, {})).map(([id, record]) => ({ id, transcript: record.transcript }))
  const progress = []
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i)
    if (PROGRESS.test(key)) progress.push({ key, value: read(storage, key, null) })
  }
  return validateArchive({ format: 'chestnut-dialogue', version: 1, characters: [...characters.values()], sessions: read(storage, SESSION_KEY, []), discussions: unique([...extra.discussions, ...(current.length ? [{ messages: current }] : [])]), openings: unique([...extra.openings, ...openings]), progress })
}

export function encodeArchive(value) {
  const clean = validateArchive(value)
  const history = strToU8(JSON.stringify(clean))
  if (history.length > MAX_BYTES) bad('对话超过10MB，请分批保留较早的存档。')
  return zipSync({ 'manifest.json': strToU8(JSON.stringify({ format: clean.format, version: 1, createdAt: new Date().toISOString(), history: 'history.json' })), 'history.json': history }, { level: 6 })
}

export function decodeArchive(bytes) {
  if (!bytes?.length || bytes.length > MAX_BYTES) bad('ZIP 文件为空或超过10MB。')
  try {
    let total = 0, count = 0
    const files = unzipSync(bytes, { filter: (file) => {
      total += file.originalSize
      if (!['manifest.json', 'history.json'].includes(file.name) || ++count > 2 || total > MAX_BYTES) bad('ZIP 包含未知文件或解压内容超过10MB。')
      return true
    } })
    if (count !== 2 || !files['manifest.json'] || !files['history.json']) bad('ZIP 缺少清单或对话数据。')
    const manifest = JSON.parse(strFromU8(files['manifest.json']))
    if (manifest.format !== 'chestnut-dialogue' || manifest.version !== 1 || manifest.history !== 'history.json') bad('ZIP 清单版本不受支持。')
    return validateArchive(JSON.parse(strFromU8(files['history.json'])))
  } catch (error) {
    if (error.message?.includes('narrative/archive')) throw error
    bad('ZIP 损坏或对话格式不正确；缓存保持不变。')
  }
}

export function mergeArchive(storage, incoming, catalog) {
  const imported = validateArchive(incoming)
  const existing = collectArchive(storage, catalog)
  const merged = [...existing.sessions]
  const episodeIds = new Map()
  for (const session of imported.sessions) {
    const old = merged.find((s) => s.id === session.id)
    if (old && JSON.stringify(old) === JSON.stringify(session)) continue
    if (old) {
      session.id = crypto.randomUUID()
      session.turns = session.turns.map((turn) => {
        const id = crypto.randomUUID()
        episodeIds.set(turn.id, id)
        return { ...turn, id }
      })
    }
    merged.push(session)
  }
  const characters = [...new Map([...existing.characters, ...imported.characters].map((c) => [c.id, c])).values()]
  const writes = new Map([
    [SESSION_KEY, JSON.stringify(merged)],
    [ARCHIVE_KEY, JSON.stringify({ characters, discussions: unique([...existing.discussions, ...imported.discussions]), openings: unique([...existing.openings, ...imported.openings]) })],
  ])
  for (const item of imported.progress) {
    const parts = item.key.split(':')
    if (episodeIds.has(parts[3])) parts[3] = episodeIds.get(parts[3])
    const key = parts.join(':')
    if (storage.getItem(key) === null) writes.set(key, JSON.stringify(item.value))
  }
  // Imports only touch this allowlisted browser cache; roll back a partial quota failure.
  const before = new Map([...writes.keys()].map((key) => [key, storage.getItem(key)]))
  try { for (const [key, value] of writes) storage.setItem(key, value) }
  catch {
    for (const [key, value] of before) { if (value === null) storage.removeItem(key); else storage.setItem(key, value) }
    bad('浏览器空间不足，导入未完成；请先下载现有对话。')
  }
  return { sessions: imported.sessions.length, discussions: imported.discussions.length }
}
