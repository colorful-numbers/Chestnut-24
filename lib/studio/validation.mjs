import { fail, validId } from '../narrative/store.mjs'
import { resolveReferences } from './catalog.mjs'
import { calendarId } from './forms.mjs'

export function field(value, limit, required = false) {
  if (typeof value !== 'string' || value.length > limit || value.includes('\0') || (required && !value.trim())) {
    fail('请检查内容是否完整、长度是否超出限制。', 422)
  }
  return value.trim()
}

export function characterId(value, catalog) {
  if (!validId(value) || !catalog.people.some(person => person.id === value)) fail('人物已变化，请重新选择。', 422)
  return value
}

export function storyInput(input, catalog) {
  const refs = resolveReferences(input?.refs, catalog)
  if (!refs) fail('请重新固定 1 至 12 段未被改动的原文。', 409)
  const date = field(input.date ?? '', 10)
  if (date && !calendarId(date)) fail('请按 YYYY、YYYY-MM 或 YYYY-MM-DD 填写真实存在的日期。', 422)
  const scene = catalog.nodes.find(node => node.kind === 'scene' && node.id === input.scene)
  if (!scene) fail('请先选择分镜。', 422)
  if (refs[0].key !== 'scene:' + scene.id || (!input.parentId && refs[0].index !== input.anchor)) {
    fail('分支起点与第一段依据不一致，请重新选择原文。', 409)
  }
  return {
    refs, date, pov: input.pov ? characterId(input.pov, catalog) : '', scene: scene.id,
    constraint: field(input.constraint ?? '', 2000), direction: field(input.direction ?? '', 2000),
  }
}

export function cleanBeats(beats, catalog, limit = 40) {
  if (!Array.isArray(beats) || !beats.length || beats.length > limit) {
    fail(limit === 40 ? '每个分支需要 1 至 40 个镜头。' : '前序路线过长。请从较早的镜头分支，或手写后续。', 422)
  }
  return beats.map(beat => {
    const speaker = beat?.speaker ? characterId(beat.speaker, catalog) : ''
    const person = catalog.people.find(item => item.id === speaker)
    const expression = beat?.expression || ''
    if (expression && !person?.expressions.includes(expression)) fail('表情素材不在角色的可用清单中。', 422)
    return { speaker, text: field(beat?.text, 1200, true), expression }
  })
}

export function checkVersion(version, catalog) {
  if (version !== catalog.version) fail('资料已变更，请重新载入并核对原文。当前操作没有写入。', 409)
}
