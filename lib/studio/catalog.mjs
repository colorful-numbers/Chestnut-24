import { documents, mediaFor, profiles, revisionOf } from '../narrative/store.mjs'
import { dateLabel, keyOf } from '../atlas.mjs'
import { actorFields, characterFields, worldFields } from './forms.mjs'

function fieldValues(raw, schema) {
  return Object.fromEntries(schema.map(([key]) => [key, typeof raw?.[key] === 'string' ? raw[key] : '']))
}

function privateRecord(doc) {
  const event = /^events\/([^/]+)\.md$/.exec(doc.path)
  const memory = /^characters\/([^/]+)\/memory\/([^/]+)\.md$/.exec(doc.path)
  if (!event && !memory) return []
  const header = doc.content.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/)
  const body = doc.content.slice(header?.[0].length || 0)
  const title = body.match(/^# (.+)$/m)?.[1]?.trim()
  const knownOn = header?.[1].match(/^known(?:On|At):\s*["']?([0-9-]+)/m)?.[1] || ''
  const date = memory?.[2] || event[1]
  const participants = header?.[1].match(/^characters:\s*\[(.*?)\]/m)?.[1] || ''
  const sources = Array.from(body.matchAll(/^<!-- atlas: ([a-z0-9:,-]+) -->$/gim), m => m[1].split(',')).flat()
  return [{
    kind: event ? 'event' : 'memory', id: memory ? memory[1] + ':' + date : date,
    time: dateLabel(date), knownOn, path: doc.path, title: title || date, sources,
    characters: memory ? [memory[1]] : participants.split(',').map(value => value.trim().replace(/^["']|["']$/g, '')).filter(Boolean),
    lines: body.replace(/^# .+$/m, '').replace(/^<!-- atlas: .+ -->$/gm, '').split(/\r?\n\s*\r?\n/).map(line => line.trim()).filter(Boolean),
  }]
}

export function studioCatalog(published, docs = documents()) {
  const files = new Map(docs.map(doc => [doc.path, doc]))
  const world = fieldValues(JSON.parse(files.get('world.json')?.content || '{}'), worldFields)
  const people = profiles().map(profile => {
    const doc = files.get('characters/' + profile.id + '/profile.json')
    const raw = JSON.parse(doc?.content || '{}')
    const fields = fieldValues({ ...raw.studio, name: raw.name, summary: raw.summary }, characterFields)
    const mainCg = profile.mainCg || published.find(n => n.kind === 'cast' && n.id === profile.id)?.media || ''
    return { ...profile, mainCg, fields, hasProfile: Boolean(doc), expressions: mediaFor(profile.id).expressions.filter(src => src !== 'EMPTY') }
  })
  const rules = worldFields.filter(([key]) => world[key]).map(([id, title]) => ({
    kind: 'rule', id, title, path: 'world.json', lines: [world[id]],
  }))
  const nodes = [...published, ...docs.flatMap(privateRecord), ...rules]
  const version = revisionOf(JSON.stringify([published, docs.map(doc => [doc.path, doc.revision]).sort()]))
  return { version, people, world, nodes }
}

export function contextForActor(id, docs) {
  const world = JSON.parse(docs.find(doc => doc.path === 'world.json')?.content || '{}')
  const profile = JSON.parse(docs.find(doc => doc.path === 'characters/' + id + '/profile.json')?.content || '{}')
  return {
    common: typeof world.common === 'string' ? world.common : '',
    character: fieldValues(profile.studio, actorFields.map(key => [key])),
  }
}

export function resolveReferences(refs, catalog) {
  const nodes = new Map(catalog.nodes.map(node => [keyOf(node), node]))
  if (!Array.isArray(refs) || refs.length < 1 || refs.length > 12) return null
  const seen = new Set()
  const items = []
  for (const ref of refs) {
    const node = nodes.get(ref?.key)
    const index = ref?.index
    if (!node || !Number.isInteger(index) || index < 0 || index >= node.lines.length || node.lines[index] !== ref.text) return null
    const key = ref.key + '#' + index
    if (seen.has(key)) return null
    seen.add(key)
    items.push({ key: ref.key, index, title: node.title, type: node.kind, time: node.time || '', text: node.lines[index] })
  }
  return items
}
