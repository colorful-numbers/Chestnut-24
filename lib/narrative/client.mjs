import { readResultStream } from './stream.mjs'
import { cleanLabel, DEFAULT_PLACEHOLDER } from './dialogue.mjs'

export const SESSION_KEY = 'chestnut-narrative-sessions-v1'
export const SETTINGS_KEY = 'chestnut-narrative-settings-v1'
export const CHAT_KEY = 'chestnut-narrative-editor-chat-v1'
export const OPENING_KEY = 'chestnut-narrative-openings-v1'
export const ARCHIVE_KEY = 'chestnut-narrative-archive-v1'
const SECRET_KEY = 'chestnut-narrative-credentials-v1'

// A reader build may replace a local build at the same browser origin.
// Never reuse the author's session credential for a public request.
export function readSettings(canEdit = true) {
  try {
    const scope = canEdit ? '' : '-reader'
    const { baseURL, modelA, modelB } = JSON.parse(localStorage.getItem(SETTINGS_KEY + scope) || '{}')
    const { apiKey } = JSON.parse(sessionStorage.getItem(SECRET_KEY + scope) || '{}')
    return { baseURL: canEdit ? baseURL : '', modelA, modelB, apiKey }
  } catch { return {} }
}

export function writeSettings(value, canEdit = true) {
  const { apiKey, baseURL, modelA, modelB } = value
  const scope = canEdit ? '' : '-reader'
  localStorage.setItem(SETTINGS_KEY + scope, JSON.stringify({ baseURL: canEdit ? baseURL : '', modelA, modelB }))
  sessionStorage.setItem(SECRET_KEY + scope, JSON.stringify({ apiKey }))
}

export async function request(url, { settings = {}, ...body } = {}, method = 'POST', signal, onProgress) {
  let response
  try {
    response = await fetch(url, {
      method, signal,
      headers: { 'Content-Type': 'application/json', ...(onProgress ? { Accept:'application/x-ndjson' } : {}) },
      ...(method !== 'GET' ? { body: JSON.stringify({ ...body, settings: { baseURL: settings.baseURL, apiKey: settings.apiKey, modelA: settings.modelA, modelB: settings.modelB } }) } : {}),
    })
  } catch (error) {
    if (error.name === 'AbortError') throw new Error('生成已取消：narrative/request — 当前故事保持原状。')
    throw new Error('操作未完成：narrative/request — 网络连接失败，请重试。')
  }
  if (response.ok && response.headers?.get('content-type')?.includes('application/x-ndjson')) {
    try { return await readResultStream(response.body,onProgress,signal) }
    catch (error) {
      if (signal?.aborted) throw new Error('生成已取消：narrative/request — 当前故事保持原状。')
      throw error
    }
  }
  const value = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(value.error || `操作未完成：narrative/request — 服务返回HTTP ${response.status}。`)
  return value
}

export function readSessions() {
  const value = JSON.parse(localStorage.getItem(SESSION_KEY) || '[]')
  if (!Array.isArray(value) || value.some((s) => !s || s.version !== 1 || typeof s.id !== 'string' || !Array.isArray(s.turns) || !Array.isArray(s.opening) || !Number.isInteger(s.cursor) || s.cursor < -1 || s.cursor >= s.turns.length || s.turns.some((t) => !t || !Array.isArray(t.beats) || !t.beats.length || !Array.isArray(t.choices)))) throw new Error('无法载入存档：narrative/storage — 存档格式不正确。')
  return value
}

export function saveSession(session) {
  const list = readSessions().filter((item) => item.id !== session.id)
  localStorage.setItem(SESSION_KEY, JSON.stringify([session, ...list]))
}

export function historyOf(session) {
  return session.turns.slice(0, session.cursor + 1).flatMap((turn) => [
    { speaker: '玩家', text: turn.action }, ...turn.beats.map(({ speaker, text }) => ({ speaker, text })),
  ])
}

export function download(name, value, type = 'application/json') {
  const url = URL.createObjectURL(new Blob([type === 'application/json' ? JSON.stringify(value, null, 2) : value], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function validateImport(value, catalog, preserveIds = false) {
  const restoredId = (id) => preserveIds && typeof id === 'string' && /^[a-z0-9-]{1,80}$/.test(id) ? id : crypto.randomUUID()
  if (!value || value.version !== 1 || !catalog.some((c) => c.id === value.viewpointId) || !catalog.some((c) => c.id === value.characterId) || !Array.isArray(value.turns) || value.turns.length > 500 || !Array.isArray(value.opening)) throw new Error('无法导入：narrative/storage — 文件不是有效的本项目存档。')
  const turns = value.turns.map((turn) => {
    if (!turn || !Array.isArray(turn.beats) || !turn.beats.length || turn.beats.length > 100 || !Array.isArray(turn.choices) || !turn.choices.length || turn.choices.length > 3 || typeof turn.action !== 'string' || typeof turn.title !== 'string') throw new Error('无法导入：narrative/storage — 剧情结构不完整。')
    for (const beat of turn.beats) {
      if (!beat || typeof beat.text !== 'string' || typeof beat.speaker !== 'string' || !['none', 'main', 'silent'].includes(beat.bgm) || !/^(EMPTY|\/characters\/[a-z0-9-]+\/[a-z0-9.-]+)$/.test(beat.expression || '') || (beat.background && !/^\/characters\/[a-z0-9-]+\/[a-z0-9.-]+$/.test(beat.background))) throw new Error('无法导入：narrative/storage — 台词或资源路径不合法。')
    }
    if (turn.choices.some((c) => !c || typeof c.label !== 'string' || typeof c.action !== 'string')) throw new Error('无法导入：narrative/storage — 选项缺少行动。')
    for (const date of [turn.storyTimeBefore, turn.storyTimeAfter]) if (date && !Number.isFinite(Date.parse(date))) throw new Error('无法导入：narrative/storage — 故事时间不合法。')
    return { id: restoredId(turn.id), title: turn.title, placeholder:cleanLabel(turn.placeholder,DEFAULT_PLACEHOLDER), action: turn.action, elapsedMinutes: Number(turn.elapsedMinutes) || 0, readingMinutes: Number(turn.readingMinutes) || 2, storyTimeBefore: turn.storyTimeBefore || '', storyTimeAfter: turn.storyTimeAfter || '', beats: turn.beats.map(({ text, speaker, expression, background, bgm }) => ({ text, speaker, expression, background, bgm })), choices: turn.choices.map(({ label, action }) => ({ label, action })) }
  })
  if (value.initialTime && !Number.isFinite(Date.parse(value.initialTime))) throw new Error('无法导入：narrative/storage — 起始时间不合法。')
  const cursor = Number.isInteger(value.cursor) && value.cursor >= -1 && value.cursor < turns.length ? value.cursor : turns.length - 1
  const initialScene = value.initialScene && typeof value.initialScene.location === 'string' && /^$|^\/characters\/[a-z0-9-]+\/[a-z0-9.-]+$/.test(value.initialScene.background || '') ? { location: value.initialScene.location, background: value.initialScene.background || '' } : null
  return { version: 1, id: restoredId(value.id), viewpointId: value.viewpointId, characterId: value.characterId, createdAt: preserveIds && Number.isFinite(Date.parse(value.createdAt)) ? value.createdAt : new Date().toISOString(), opening: value.opening.map((e) => ({ speaker: String(e?.speaker || ''), text: String(e?.text || '') })), turns, cursor, initialTime: value.initialTime || '', initialScene }
}

export function rememberOpening(id, transcript, scene) {
  const records = JSON.parse(localStorage.getItem(OPENING_KEY) || '{}')
  const previous = records[id]?.transcript
  if (previous?.length && JSON.stringify(transcript.slice(0, previous.length)) !== JSON.stringify(previous)) {
    const extra = JSON.parse(localStorage.getItem(ARCHIVE_KEY) || '{"characters":[],"discussions":[],"openings":[]}')
    const record = { id, transcript: previous }
    if (!extra.openings.some((item) => JSON.stringify(item) === JSON.stringify(record))) extra.openings.push(record)
    localStorage.setItem(ARCHIVE_KEY, JSON.stringify(extra))
  }
  records[id] = { transcript, scene }
  localStorage.setItem(OPENING_KEY, JSON.stringify(records))
}

export function episodeCharacter(character, turn, tracks) {
  const base = character.locales.zh
  const graph = {}, lines = {}
  turn.beats.forEach((beat, i) => {
    const id = `beat-${i}`
    const last = i === turn.beats.length - 1
    graph[id] = { background: beat.background, bgm: beat.bgm === 'none' ? { id: 'none', src: '' } : tracks[beat.bgm], ...(last ? { choices: turn.choices.map((_, n) => ({ to: `@agent:${n}`, weight: 1 })) } : { next: `beat-${i + 1}` }) }
    const sentences = [beat.text]
    lines[id] = { title: turn.title, speaker: beat.speaker, text: sentences, expressions: sentences.map(() => beat.expression), ...(last ? { choices: turn.choices.map((c) => c.label) } : {}) }
  })
  return { ...character, locales: { zh: { ...base, graph, lines, paginated: true, starterNode: 'beat-0', defaultBackground: turn.beats[0].background, defaultExpressionSrc: turn.beats[0].expression === 'EMPTY' ? '' : turn.beats[0].expression, defaultBgm: tracks[turn.beats[0].bgm] || null } } }
}
