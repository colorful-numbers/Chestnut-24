import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { documents, validId, saveDocument, saveSheet, fail } from '../narrative/store.mjs'
import { studioCatalog } from './catalog.mjs'
import { checkContinuity } from './continuity.mjs'
import { calendarId, characterFields, scriptText, threadList, worldFields } from './forms.mjs'
import { characterId, checkVersion, cleanBeats, field, storyInput } from './validation.mjs'

// A restart intentionally invalidates uncommitted previews.
const previewKey = randomBytes(32)
const stamp = value => createHmac('sha256', previewKey).update(JSON.stringify(value)).digest('hex')
const pretty = value => JSON.stringify(value, null, 2) + '\n'

function sheetChange(input, files) {
  const isWorld = input.kind === 'world'
  if (!isWorld && (!validId(input.id) || /^(con|prn|aux|nul|com\d|lpt\d)$/i.test(input.id))) fail('人物标识请用小写字母、数字和连字符。', 422)
  const path = isWorld ? 'world.json' : 'characters/' + input.id + '/profile.json'
  const before = files.get(path)
  const old = JSON.parse(before?.content || '{}')
  const fields = Object.fromEntries((isWorld ? worldFields : characterFields).map(([key]) =>
    [key, field(input.fields?.[key] ?? '', key === 'name' ? 80 : key === 'summary' ? 600 : 4000, key === 'name')]))
  if (isWorld) {
    if (threadList(fields.threads).some(item => !item.valid)) fail('伏笔格式应为 线索 | 回收关键词 | 期限年份。', 422)
    return { path, content: pretty({ ...old, ...fields }) }
  }
  if (input.create && [...files.keys()].some(key => key.startsWith('characters/' + input.id + '/'))) {
    fail('人物标识已在使用，请选择已有角色或换一个标识。', 409)
  }
  const { name, summary, ...studio } = fields
  if (studio.birthYear && !/^\d{4}$/.test(studio.birthYear)) fail('出生年份只能填写四位数字或留空。', 422)
  return { path, content: pretty({ mainCg: '', ...old, id: input.id, name, summary, studio: { ...old.studio, ...studio } }) }
}

function sceneChange(input, catalog, files) {
  const info = storyInput(input, catalog)
  const id = calendarId(info.date)
  if (!id) fail('正式记录需要作者确认的年、月或日。时间未知时请保留草稿。', 422)
  const title = field(input.title, 100, true)
  if (/[\r\n]/.test(title)) fail('标题请写在一行内。', 422)
  const beats = cleanBeats(input.beats, catalog)
  const owner = input.kind === 'memory' ? characterId(input.owner, catalog) : ''
  const knownOn = owner ? field(input.knownOn || info.date, 10, true) : ''
  if (owner && !calendarId(knownOn)) fail('请核对人物知晓日期。', 422)
  const path = owner ? 'characters/' + owner + '/memory/' + id + '.md' : 'events/' + id + '.md'
  const before = files.get(path)
  const people = [...new Set(beats.map(beat => beat.speaker).filter(Boolean))]
  const header = owner ? 'knownOn: ' + knownOn : 'status: confirmed\ncharacters: [' + people.join(', ') + ']'
  const start = before ? before.content + '\n\n## ' : '---\n' + header + '\n---\n# '
  const sources = Array.from(new Set(['scene:' + info.scene, ...info.refs.map(ref => ref.key)]))
  const body = scriptText(beats, catalog.people)
  if (body.includes('<!-- atlas:')) fail('台词中不能包含内部引用标记。', 422)
  const warnings = checkContinuity({ ...info, beats }, catalog)
  if (owner && knownOn < info.date.slice(0, knownOn.length)) warnings.push({
    code: 'early', message: '人物知晓日期早于这段经历，请核对日期和时间精度。', at: 0,
  })
  if (owner && before && catalog.nodes.find(node => node.path === path)?.knownOn !== knownOn) {
    fail('同日已有记忆，知晓时间与本次选择不同。请先核对原记录的知晓范围，以免提前透露后续经历。', 409)
  }
  if (before) warnings.push({ code: 'append', message: '同日已有记录。将保留原文与原有时间、参与人等元数据，在末尾追加一节。', at: 0 })
  if (input.review?.length) {
    if (!Array.isArray(input.review) || input.review.length > 10) fail('审阅记录格式无效。', 422)
    for (const note of input.review) warnings.push({ code: 'review', message: field(note, 800), at: 0 })
  }
  return { path, warnings, content: start + title + '\n\n' + body + '\n\n<!-- atlas: ' + sources.join(',') + ' -->\n' }
}

export function reviewChange(body, published) {
  const docs = documents()
  const catalog = studioCatalog(published, docs)
  checkVersion(body?.version, catalog)
  const files = new Map(docs.map(doc => [doc.path, doc]))
  const input = body.input
  const sheet = ['profile', 'world'].includes(input?.kind)
  if (!sheet && !['event', 'memory'].includes(input?.kind)) fail('不支持这种保存目标。', 422)
  const proposed = sheet ? sheetChange(input, files) : sceneChange(input, catalog, files)
  const before = files.get(proposed.path)
  const preview = { ...proposed, original: before?.content || '', revision: before?.revision ?? null }
  if (preview.content === preview.original) fail('内容没有变化。', 422)
  if (preview.content.length > 100000 || preview.content.split('\n').length >= 1000) fail('文档过长，请拆分后再试。', 422)
  const token = stamp([body.version, input, preview])
  if (body.action === 'preview') return { ...preview, token }
  if (body.action !== 'save' || body.confirm !== true || !/^[0-9a-f]{64}$/.test(body.token || '') ||
    !timingSafeEqual(Buffer.from(token), Buffer.from(String(body.token)))) {
    fail('请重新预览并明确确认这份修改。', 409)
  }
  if (preview.warnings?.length && body.reviewed !== true) fail('请先处理或明确接受核对项。', 409)
  const saved = (sheet ? saveSheet : saveDocument)(preview.path, preview.content, preview.revision)
  return { path: saved.path, revision: saved.revision, length: preview.content.length }
}
