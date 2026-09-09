import { fail, isEditableDocument, validId, validEventId, validMemoryId } from './store.mjs'

export function editorChanges(result, documents) {
  if (!Array.isArray(result.suggestions) || result.suggestions.length > 5) fail('修改未准备：narrative/editor — 模型需提供最多五项明确的修改。', 422)
  const source = new Map(documents.map((doc) => [doc.path, doc]))
  const changes = result.suggestions.map((item) => {
    if (!item || typeof item.content !== 'string' || item.content.length > 100000 || item.content.split('\n').length >= 1000 || typeof item.reason !== 'string' || item.reason.length > 2000) fail('修改未准备：narrative/editor — 候选正文或修改说明格式无效。', 422)
    const base = { content: item.content, reason: item.reason }
    if (!item.kind || item.kind === 'document') {
      const before = source.get(item.path)
      if (!before || !isEditableDocument(item.path)) fail('修改未准备：narrative/editor — 候选文件不在已有可编辑故事范围内。', 422)
      return { ...base, kind: 'document', path: item.path, revision: before.revision, original: before.content }
    }
    if (!(item.kind === 'event' ? validEventId(item.id) : item.kind === 'memory' ? validMemoryId(item.id) : validId(item.id))) fail('修改未准备：narrative/editor — 新内容的标识无效。', 422)
    if (item.kind === 'character' && typeof item.name === 'string' && item.name.trim() && item.name.length <= 80 && !source.has(`characters/${item.id}/profile.json`)) return { ...base, kind: 'character', id: item.id, name: item.name, original: '' }
    const target = item.kind === 'event' ? `events/${item.id}.md` : item.kind === 'memory' && validId(item.characterId) && source.has(`characters/${item.characterId}/profile.json`) ? `characters/${item.characterId}/memory/${item.id}.md` : ''
    if (!target || source.has(target)) fail('修改未准备：narrative/editor — 新人物、事件或正式剧情的目标无效或已存在。', 422)
    return { ...base, kind: item.kind, id: item.id, ...(item.kind === 'memory' ? { characterId: item.characterId } : {}), path: target, original: '' }
  })
  const preference = source.get('preferences.md')
  if (result.preferenceSuggestion && preference && !changes.some((c) => c.path === preference.path)) changes.push({ kind: 'document', path: preference.path, content: `${preference.content.trim()}\n\n${result.preferenceSuggestion}\n`, reason: '本次讨论形成的写作偏好，等待确认。', original: preference.content, revision: preference.revision })
  const targets = changes.map((c) => c.path || `characters/${c.id}/profile.json`)
  if (new Set(targets).size !== targets.length) fail('修改未准备：narrative/editor — 同一文件出现多份候选，请合并后再预览。', 422)
  return changes
}
