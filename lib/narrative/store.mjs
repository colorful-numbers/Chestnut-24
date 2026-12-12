import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'

export const ROOT = path.join(process.cwd(), 'data', 'narrative')
export const validId = (id) => typeof id === 'string' && /^[a-z0-9][a-z0-9-]{0,63}$/.test(id)
export const validEventId = (id) => validId(id) || (typeof id === 'string' && /^\d{4}(?:\d{2}XX|XXXX)$/.test(id))
export const validMemoryId = (id) => typeof id === 'string' && /^(?:index|\d{8}|\d{6}XX|\d{4}XXXX)$/.test(id)
export const revisionOf = (content) => crypto.createHash('sha256').update(content).digest('hex')

export function fail(message, status = 400) {
  const error = new Error(message)
  error.status = status
  throw error
}

function walk(dir, prefix = '') {
  if (!fs.existsSync(dir)) return []
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (entry.isSymbolicLink()) return []
    const relative = `${prefix}${entry.name}`
    if (entry.isDirectory()) return walk(path.join(dir, entry.name), `${relative}/`)
    if (!/\.(md|json)$/.test(entry.name) || entry.name === 'README.md') return []
    const content = fs.readFileSync(path.join(dir, entry.name), 'utf8')
    return [{ path: relative, content, revision: revisionOf(content) }]
  })
}

export function documents() { return walk(ROOT) }

export function profiles() {
  const dir = path.join(ROOT, 'characters')
  if (!fs.existsSync(dir)) return []
  return fs.readdirSync(dir, { withFileTypes: true }).filter(item => item.isDirectory() && validId(item.name)).flatMap(({ name: id }) => {
    const file = path.join(dir, id, 'profile.json')
    if (fs.existsSync(file) && !fs.lstatSync(file).isFile()) return []
    const profile = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {}
    return [{ id, name: profile.name || id, summary: profile.summary || '', mainCg: profile.mainCg || '' }]
  })
}

export function worldDocuments() {
  return ['definitions', 'sideStories'].flatMap((folder) => walk(path.join(process.cwd(), 'data', folder)).filter((doc) => doc.path.endsWith('/zh.md')).map((doc) => ({ ...doc, path: `${folder}/${doc.path}` })))
}

export function prompt(name) {
  return fs.readFileSync(path.join(ROOT, 'prompts', `${name}.md`), 'utf8')
}

function characterRecords(id, storyTime, examples) {
  if (!validId(id)) fail('无法读取角色：narrative/context — 角色标识不合法。')
  const found = profiles().find((item) => item.id === id)
  if (!found) fail('无法读取角色：narrative/context — 角色尚未创建。', 404)
  return documents().filter((doc) => {
    if (!doc.path.startsWith(`characters/${id}/`) || doc.path.endsWith('profile.json')) return false
    if (doc.path.includes('/opening/') !== examples) return false
    const header = doc.content.match(/^---\r?\n([\s\S]*?)\r?\n---/)
    const knownAt = header?.[1]?.match(/^knownAt:\s*(.+)$/m)?.[1]?.trim().replace(/^['"]|['"]$/g, '')
      || (doc.path.includes('/canon/') ? header?.[1]?.match(/^at:\s*(.+)$/m)?.[1]?.trim().replace(/^['"]|['"]$/g, '') : '')
    if (knownAt && (!storyTime || !Number.isFinite(Date.parse(knownAt)) || Date.parse(knownAt) > Date.parse(storyTime))) return false
    const knownOn = header?.[1]?.match(/^knownOn:\s*(.+)$/m)?.[1]?.trim().replace(/^['"]|['"]$/g, '')
    if (knownOn) {
      if (!/^\d{4}(?:-\d{2}(?:-\d{2})?)?$/.test(knownOn) || !storyTime || !Number.isFinite(Date.parse(storyTime))) return false
      const date = new Date(storyTime).toISOString().slice(0, knownOn.length)
      if (date < knownOn) return false
    }
    return true
  })
}

export function characterDocuments(id, storyTime = '') { return characterRecords(id, storyTime, false) }
export function dialogueExamples(id, storyTime = '') { return characterRecords(id, storyTime, true) }

export function scheduledEvents() {
  return documents().filter((doc) => doc.path.startsWith('events/')).flatMap((doc) => {
    const header = doc.content.match(/^---\r?\n([\s\S]*?)\r?\n---/)
    if (!header) return []
    const field = (name) => header[1].match(new RegExp(`^${name}:\\s*(.*)$`, 'm'))?.[1]?.trim().replace(/^['"]|['"]$/g, '') || ''
    if (field('status') !== 'confirmed' || !field('at')) return []
    const at = field('at')
    if (!/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/.test(at) || !Number.isFinite(Date.parse(at))) fail(`无法检查事件：narrative/events — ${doc.path} 需要含时区的ISO时间。`, 422)
    const characters = field('characters').replace(/^\[|\]$/g, '').split(',').map((s) => s.trim().replace(/^['"]|['"]$/g, '')).filter(Boolean)
    return [{ id: path.basename(doc.path, '.md'), at, characters, content: doc.content }]
  })
}

export function mediaFor(id) {
  const dir = path.join(process.cwd(), 'public', 'characters', id)
  const files = fs.existsSync(dir) ? fs.readdirSync(dir) : []
  return {
    expressions: ['EMPTY', ...files.filter((s) => /^expression-.*\.(png|webp|svg)$/.test(s)).map((s) => `/characters/${id}/${s}`)],
    backgrounds: ['', ...files.filter((s) => /^bg-.*\.(png|webp|svg)$/.test(s)).map((s) => `/characters/${id}/${s}`)],
    bgm: ['none', 'main', 'silent'],
  }
}

export const isEditableDocument = (relative) => typeof relative === 'string' && /^(context\.md|preferences\.md|prompts\/(a|b|editor)\.md|events\/(?:[a-z0-9-]+|\d{4}(?:\d{2}XX|XXXX))\.md|characters\/[a-z0-9-]+\/(memory\.md|memory\/(?:index|\d{8}|\d{6}XX|\d{4}XXXX)\.md|opening\/zh\/[a-z0-9-]+\.md|canon\/[a-z0-9-]+\.md))$/.test(relative)

function editablePath(relative, sheet = false) {
  const allowed = sheet ? /^(world\.json|characters\/[a-z0-9][a-z0-9-]{0,63}\/profile\.json)$/.test(relative) : isEditableDocument(relative)
  if (!allowed) {
    fail('无法保存：narrative/files — 目标不在允许编辑的故事文件范围内。')
  }
  const target = path.resolve(ROOT, relative)
  const root = fs.realpathSync(ROOT)
  let parent = path.dirname(target)
  while (!fs.existsSync(parent)) parent = path.dirname(parent)
  const realParent = fs.realpathSync(parent)
  if (realParent !== root && !realParent.startsWith(`${root}${path.sep}`)) fail('无法保存：narrative/files — 目录指向故事库以外的位置。')
  if (fs.existsSync(target) && fs.lstatSync(target).isSymbolicLink()) fail('无法保存：narrative/files — 不允许写入符号链接。')
  return target
}

export function saveDocument(relative, content, revision) {
  return writeRevision(relative, content, revision, false)
}

// Structured files have a separate, preview-only write path in the studio.
export function saveSheet(relative, content, revision) {
  return writeRevision(relative, content, revision, true)
}

function writeRevision(relative, content, revision, sheet) {
  if (typeof content !== 'string' || content.length > 100000) fail('无法保存：narrative/files — 文本为空值或超过100000字符。')
  if (content.split('\n').length >= 1000) fail('无法保存：narrative/files — 单个文档须少于1000行，请按事件拆分。')
  const target = editablePath(relative, sheet)
  const previous = fs.existsSync(target) ? fs.readFileSync(target, 'utf8') : null
  if ((previous === null ? null : revisionOf(previous)) !== revision) fail('修改尚未保存：narrative/files — 文件已被其他编辑更新，请重新载入并比较。', 409)
  fs.mkdirSync(path.dirname(target), { recursive: true })
  // Local revisions are separate from canon and never loaded as story context.
  if (previous !== null) {
    const backup = path.join(process.cwd(), '.narrative-local', 'revisions', `${Date.now()}-${crypto.randomUUID()}.json`)
    fs.mkdirSync(path.dirname(backup), { recursive: true })
    fs.writeFileSync(backup, JSON.stringify({ path: relative, content: previous }), 'utf8')
  }
  const temp = target + '.' + crypto.randomUUID() + '.tmp'
  try {
    fs.writeFileSync(temp, content, { encoding: 'utf8', flag: 'wx', mode: 0o600 })
    fs.renameSync(temp, target)
  } finally {
    if (fs.existsSync(temp)) fs.unlinkSync(temp)
  }
  return { path: relative, content, revision: revisionOf(content) }
}

export function createCharacter(id, name, memory) {
  if (!validId(id) || typeof name !== 'string' || !name.trim() || name.length > 80 || typeof memory !== 'string' || memory.length > 100000) fail('无法添加人物：narrative/characters — 请提供有效标识、姓名与背景文字。')
  if (memory.split('\n').length >= 1000) fail('无法添加人物：narrative/characters — 背景须少于1000行，请按事件拆分。')
  const dir = path.join(ROOT, 'characters', id)
  if (fs.existsSync(dir)) fail('无法添加人物：narrative/characters — 标识已存在，请选择新的标识。', 409)
  fs.mkdirSync(dir)
  fs.writeFileSync(path.join(dir, 'profile.json'), JSON.stringify({ id, name: name.trim(), summary: '', mainCg: '' }, null, 2) + '\n')
  fs.mkdirSync(path.join(dir, 'memory'))
  fs.writeFileSync(path.join(dir, 'memory', 'index.md'), memory)
  return { id, name: name.trim() }
}
