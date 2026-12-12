import fs from 'node:fs'
import path from 'node:path'
import { BACKGROUNDS, MOTION, GAZE, FRAMING, PLACEMENT, castFor } from '../art/catalog.mjs'
import { fail, revisionOf, validId } from '../narrative/store.mjs'
import { field } from './validation.mjs'
import { scriptText } from './forms.mjs'
import { validateShot } from '../story-shots.mjs'
import { staleRoute } from './drafts.mjs'

export const rights = '© 2026 Colorful numbers Lab. All rights reserved.'
const format = 'chestnut-screening/1'
const check = value => { if (!value) fail('放映包包含不完整或未批准的内容，请重新导出。', 422) }
const exact = (s, n = 100) => { check(typeof s === 'string' && s.length <= n && !!s.trim()); return s }
const pick = (allowed, value) => { check(typeof value === 'string' && Object.hasOwn(allowed, value)); return value }
function shot(value) {
  if (!value) return null
  try { return validateShot(value) }
  catch { fail('镜头调度只能使用原分镜和已发布的本地素材。', 422) }
}
function portrait(url, id) {
  if (!url) return ''
  check(validId(id) && typeof url === 'string' && url.startsWith('/characters/' + id + '/') &&
    /^\/characters\/[a-z0-9-]+\/[a-z0-9_.-]+\.(?:png|webp|jpe?g)$/i.test(url))
  return url
}

// This projection is the only export path. No notes, prompts, private records,
// input references, endpoint credentials or model review messages cross it.
function project(input) {
  check(input?.format === format && ['review', 'reader'].includes(input.audience))
  const { scene, routes, art } = input
  check(validId(scene?.id) && /^\/story-media\/[a-zA-Z0-9_-]+\.(png|webp|jpe?g)$/.test(scene.media))
  check(Array.isArray(scene.lines) && scene.lines.length > 0 && scene.lines.length <= 500)
  const source = { kind: 'scene', id: scene.id, title: exact(scene.title, 200), time: field(scene.time || '', 100),
    media: scene.media, lines: scene.lines.map(line => exact(line, 20000)) }
  check(Array.isArray(input.people) && input.people.length <= 100)
  const people = input.people.map(person => {
    check(validId(person.id))
    return { id: person.id, name: exact(person.name, 80), mainCg: portrait(person.mainCg, person.id) }
  })
  const known = id => people.some(person => person.id === id)
  const stage = raw => {
    const checked = shot(raw)
    if (checked?.characterId) {
      const person = people.find(item => item.id === checked.characterId)
      if (!person || (!castFor(person.id) && !person.mainCg)) {
        fail('所选人物尚无可发布的立绘。临时立绘只在本机试演，请调整镜头或关闭逐格调度。', 422)
      }
    }
    return checked
  }
  const shots = input.shots || []
  check(Array.isArray(shots) && (!shots.length || shots.length === source.lines.length))
  check(Array.isArray(routes) && routes.length <= 80)
  const counts = new Map([['', source.lines.length]])
  const choices = routes.map(item => {
    check(validId(item.id) && !counts.has(item.id) && item.scene === source.id && counts.has(item.parentId))
    check(Number.isInteger(item.anchor) && item.anchor >= 0 && item.anchor < counts.get(item.parentId))
    check(Array.isArray(item.beats) && item.beats.length > 0 && item.beats.length <= 40)
    const beats = item.beats.map(beat => {
      check(beat.speaker === '' || known(beat.speaker))
      return { text: exact(beat.text, 1200), speaker: beat.speaker, expression: portrait(beat.expression, beat.speaker), shot: stage(beat.shot) }
    })
    counts.set(item.id, beats.length)
    return { id: item.id, scene: source.id, parentId: item.parentId, anchor: item.anchor, title: exact(item.title), beats }
  })
  let visual = null
  if (art) {
    check(!art.characterId || known(art.characterId))
    check(BACKGROUNDS.some(bg => bg.url === art.backgroundUrl && !bg.url.startsWith('/api/')))
    visual = {
      backgroundUrl: art.backgroundUrl, characterId: art.characterId || '', portraitUrl: portrait(art.portraitUrl, art.characterId),
      animated: art.animated === true, placement: pick(PLACEMENT, art.placement), framing: pick(FRAMING, art.framing || 'wide'),
      gaze: pick(GAZE, art.gaze || 'camera'), motion: pick(MOTION, art.motion || 'still'),
    }
  }
  return { format, audience: input.audience, created: exact(input.created, 32), rights, credit: field(input.credit || '', 500),
    scene: source, people, routes: choices, art: visual, shots: shots.map(stage) }
}

const recordPath = /^(?:events|characters\/[a-z0-9-]+\/memory)\/\d{4}(?:\d{4}|\d{2}XX|XXXX)\.md$/
function hasSection(content, route, people) {
  const text = scriptText(route.beats, people)
  const section = route.title.trim() + '\n\n' + text + '\n\n<!-- atlas: scene:' + route.scene
  return ['\n# ', '\n## '].some(heading => [',', ' -->'].some(end => content.includes(heading + section + end)))
}

function adopted(route, catalog, docs) {
  const { saved } = route
  const doc = docs.find(item => item.path === saved?.path)
  if (!doc || !recordPath.test(doc.path)) return false
  // A later append on the same date keeps the original approved section
  // intact. Editing any part of the accepted revision invalidates it.
  const size = saved.length ?? doc.content.length
  if (!Number.isSafeInteger(size) || size < 1 || size > doc.content.length) return false
  const accepted = doc.content.slice(0, size)
  if (revisionOf(accepted) !== saved.revision) return false
  return hasSection(accepted, route, catalog.people)
}

// The file checksum only detects corruption. A build from the author's
// checkout separately confirms that selected prose is still adopted.
export function confirmReaderText(bundle, docs, people) {
  const records = docs.filter(doc => recordPath.test(doc.path))
  for (const route of bundle.routes) {
    if (!records.some(doc => hasSection(doc.content, route, people))) {
      fail('路线已变更或未采纳，请在工作室重新核对后导出。', 409)
    }
  }
}

export function prepareRelease(input, catalog, docs, created = new Date().toISOString()) {
  const scene = catalog.nodes.find(n => n.kind === 'scene' && n.id === input.scene)
  const { routes, art } = input
  check(scene && Array.isArray(routes) && routes.length <= 80)
  const cast = new Set([art?.characterId])
  const shots = input.shots || []
  check(Array.isArray(shots))
  for (const entry of shots) if (entry) cast.add(entry.characterId)
  for (const route of routes) {
    check(Array.isArray(route.beats))
    for (const beat of route.beats) {
      cast.add(beat.speaker)
      if (beat.shot) cast.add(beat.shot.characterId)
      if (beat.expression) check(catalog.people.find(person => person.id === beat.speaker)?.expressions.includes(beat.expression))
    }
    if (staleRoute(route, routes, catalog.nodes)) fail('路线的原文依据已有变动，请先核对。', 409)
    if (input.audience === 'reader' && !adopted(route, catalog, docs)) {
      fail('公开路线必须与当前已采纳记录一致。请重新核对或先制作内部审阅包。', 409)
    }
  }
  if (art?.backgroundUrl?.startsWith('/api/')) fail('色稿仅供本地比较。请使用已发布的运行时背景或关闭美术覆盖。', 422)
  const people = catalog.people.filter(person => cast.has(person.id))
  const bundle = project({ format, audience: input.audience, created, credit: input.credit, scene, people, routes, art, shots })
  const json = JSON.stringify(bundle)
  if (Buffer.byteLength(json) > 500000) fail('本次放映包太大，请减少路线数量。', 413)
  return { ...bundle, sha256: revisionOf(json) }
}

export function verifyRelease(input, audience) {
  const bundle = project(input)
  const sha256 = revisionOf(JSON.stringify(bundle))
  check(bundle.audience === audience && sha256 === input.sha256)
  return { ...bundle, sha256 }
}

export function readerPackages(nodes) {
  const marker = path.join(process.cwd(), 'reader-only.json')
  if (!fs.existsSync(marker)) return { routes: [], artwork: {}, credits: {}, rights }
  const packages = JSON.parse(fs.readFileSync(marker, 'utf8')).packages
  const artwork = {}
  const credits = {}
  const routes = []
  for (const raw of packages) {
    const bundle = verifyRelease(raw, 'reader')
    const original = nodes.find(node => node.kind === 'scene' && node.id === bundle.scene.id)
    check(original && original.title === bundle.scene.title && (original.time || '') === bundle.scene.time &&
      JSON.stringify(original.lines) === JSON.stringify(bundle.scene.lines) && original.media === bundle.scene.media)
    for (const person of bundle.people) {
      const cast = nodes.find(node => node.kind === 'cast' && node.id === person.id)
      check(cast && cast.title === person.name && (!person.mainCg || cast.media === person.mainCg))
    }
    if (bundle.art || bundle.shots.length) artwork[original.id] = { ...bundle.art, shots: bundle.shots }
    credits[original.id] = { credit: bundle.credit, sha256: bundle.sha256 }
    routes.push(...bundle.routes)
  }
  return { routes, artwork, credits, rights }
}
