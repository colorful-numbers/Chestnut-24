import test from 'node:test'
import assert from 'node:assert/strict'
import { connections, dateLabel, keyOf, matches, neighbors, publishedNodes, termMatcher, termEvidence, timeline } from '../lib/atlas.mjs'
import { frameState, parentTrail } from '../lib/story-play.mjs'
import { auditLibrary, checkContinuity, coverage } from '../lib/studio/continuity.mjs'
import { calendarId, lineRef } from '../lib/studio/forms.mjs'
import { activeRoutes, branchInput, emptyWork, restoreWork } from '../lib/studio/drafts.mjs'
import { initialShot, lineShots, resolveShot, reviseShot, validateShot } from '../lib/story-shots.mjs'

const first = { kind: 'scene', id: 'one', title: 'One', time: '2142.12.12 dusk', lines: ['Alpha', 'Beta'] }
const second = { kind: 'scene', id: 'two', title: 'Two', time: '2142.12.12 06:30', lines: ['Gamma'] }
const memory = { kind: 'memory', id: 's:2142XXXX', title: 'Personal', characters: ['s'], knownOn: '2142-07', time: '2142', lines: ['Personal thought'] }
const catalog = { nodes: [first, second, memory], people: [{ id: 's', name: '苏', fields: { birthYear: '2120', watch: '舒', aliases: '小苏' } }],
  world: { threads: '钥匙 | 开门 | 2142', forbidden: '笔记本' } }

test('per-frame staging reuses local artwork and suspends its override when the original paragraph changes', () => {
  const actor = reviseShot(initialShot(null), 'characterId', 'qi')
  const toned = reviseShot(actor, 'light', 'sunset')
  assert.equal(resolveShot(null, null, null, toned).light, 'sunset')
  assert.equal(reviseShot(toned, 'characterId', '').light, 'sunset')
  assert.throws(() => validateShot({ ...toned, light: 'url(unknown)' }), /光色/)
  const still = reviseShot(reviseShot(toned, 'motion', 'idle'), 'characterId', 'new-oc')
  assert.equal(still.motion, 'still')
  assert.throws(() => reviseShot(still, 'motion', 'speaking'))
  assert.equal(resolveShot(null, null, null, still, [{ id: 'new-oc', mainCg: 'blob:test' }]).portraitUrl, 'blob:test')
  const shot = reviseShot(reviseShot(actor, 'motion', 'speaking'), 'gaze', 'left')
  const records = { one: { 1: { text: 'Beta', shot } } }
  assert.deepEqual(lineShots(records, first), [null, shot])
  assert.deepEqual(lineShots(records, { ...first, lines: ['Alpha','changed'] }), [null, null])
  const visual = resolveShot(null, { speaker: 'another' }, null, shot)
  assert.equal(visual.characterId, 'qi')
  assert.equal(visual.animated, true)
  assert.equal(reviseShot(shot, 'characterId', '').motion, 'still')
  assert.throws(() => validateShot({ ...shot, seconds: -1 }))
  assert.throws(() => validateShot({ ...shot, background: 'sky-cyan' }))
})

test('locale-specific metadata retains time differences instead of assigning a fabricated common instant', () => {
  const story = { id: 'example', time: '2150 dusk', zh: { title: '甲', time: '2150 dusk' }, en: { title: 'A', time: '2150 18:21' } }
  const [zh] = publishedNodes([story], [], [])
  const [en] = publishedNodes([story], [], [], 'en')
  assert.equal(zh.time, story.zh.time)
  assert.equal(zh.otherTime, story.en.time)
  assert.equal(en.time, story.en.time)
})

test('term lookup finds the longest exact aliases, removes ambiguity and keeps the original bytes', () => {
  const a = { aliases: ['归档', 'store', 's.o', '无效'] }
  const b = { aliases: ['归档室', '无效', '档'] }
  const source = '到归档室归档，【档】。 STORE restored s.o sxo 【无效】'
  const tokens = termMatcher([a, b])(source)
  assert.deepEqual(tokens.map(token => token.term).filter(Boolean), [b, a, b, a, a])
  assert.equal(tokens.map(token => token.text).join(''), source)
  assert.deepEqual(termMatcher([])('没有词条'), [{ text: '没有词条' }])
})

test('the public atlas strips private metadata and generated graphs and links both directions', () => {
  const nodes = publishedNodes(
    [{ id: 'test', zh: { title: 'Test', article: ['TERM'] }, private: 'SECRET' }],
    [{ slug: 'a', aliases: ['term'], zh: { title: 'Term', body: 'Body' }, meta: 'SECRET' }],
    [{ id: 'a', locales: { zh: { title: 'Hero', body: 'Bio', graph: 'SECRET' } } }])
  assert.ok(!JSON.stringify(nodes).includes('SECRET'))
  const edges = connections(nodes)
  const phrases = termEvidence([...nodes, { ...memory, lines: ['term PRIVATE'] }])
  assert.deepEqual(phrases.get('a'), [{ node: nodes[0], index: 0, text: 'TERM' }])
  assert.equal(neighbors(nodes, edges, 'scene:test')[0].node.id, 'a')
  assert.equal(neighbors(nodes, edges, 'term:a')[0].node.id, 'test')
  assert.equal(neighbors(nodes, edges, 'term:a')[0].label, '提及本词')
  assert.equal(matches(nodes[0], 'teST term'), true)
})

test('dates retain authored precision and distinct event, recollection and shared-term connections', () => {
  assert.equal(dateLabel('2283XXXX'), '2283')
  assert.equal(dateLabel('228306XX'), '2283.06')
  assert.equal(dateLabel('index'), '')
  assert.equal(calendarId('2283-06'), '228306XX')
  assert.equal(calendarId('2200-02-29'), '')
  assert.equal(calendarId('2400-02-29'), '24000229')
  assert.equal(calendarId('2283-02-30'), '')
  const groups = timeline(catalog.nodes)
  assert.deepEqual(groups.map(([day]) => day), ['2142', '2142.12.12'])
  assert.deepEqual(groups[1][1].map(item => item.time), [first.time, second.time])
  const nodes = [...catalog.nodes, { kind: 'cast', id: 's', title: '苏', lines: [] },
    { kind: 'event', id: 'marker', title: 'Marker', characters: ['s'], lines: ['../sideStories/one/zh.md'], time: '2142.12.12' }]
  const links = connections(nodes)
  assert.equal(neighbors(nodes, links, 'memory:s:2142XXXX')[0].reason, '记录归属')
  assert.equal(neighbors(nodes, links, 'scene:one').find(i => i.node.id === 'marker').reason, '原文引用')
})

test('one watched name and one overdue payoff trigger exactly two findings without changing the source', () => {
  const before = JSON.stringify(catalog)
  const branch = { date: '2142', beats: [{ text: '舒在门口等。' }] }
  assert.deepEqual(checkContinuity(branch, catalog).map(i => i.code), ['name', 'thread'])
  assert.equal(JSON.stringify(catalog), before)
  assert.deepEqual(coverage(catalog), { sources: 3, monitoredPeople: 1, terms: 1, threads: 1 })
})

test('a library pass separates alternatives, variants, missing evidence and late payoffs from established events', () => {
  const source = { ...first, otherTime: '2142.12.12 18:21', sources: ['term:removed'] }
  const snapshot = { ...catalog, nodes: [source, memory, { ...second, time: '2143', lines: ['开门'] }] }
  const route = { id: 'd', date: '2142', title: 'D', beats: [{ text: '舒开门' }] }
  const report = auditLibrary(snapshot, [route])
  assert.equal(report.latest, 2143)
  assert.deepEqual(report.findings.map(item => item.code), ['variant', 'source', 'thread', 'name'])
  assert.equal(report.findings.at(-1).route, 'd')
  assert.equal(report.findings[0].target, 'scene:one')
  assert.equal(auditLibrary(snapshot).findings.filter(item => item.code === 'thread').length, 1)
})

test('stale evidence suspends children and leaves the draft history available for re-anchoring', () => {
  const a = { id: 'a', scene: first.id, anchor: 1, parentId: '', title: 'A', refs: [lineRef(first, 1), lineRef(memory, 0)], beats: [{ text: 'a' }] }
  const b = { ...a, id: 'b', parentId: 'a', anchor: 0, refs: [lineRef(first, 1)] }
  const routes = [a,b]
  assert.deepEqual(activeRoutes(routes, catalog.nodes), routes)
  assert.deepEqual(activeRoutes(routes, [first]), [])
  assert.equal(routes.length, 2)
})

test('age, forbidden term, uncertain knowledge, point of view and stale quotes are separate checks', () => {
  const branch = { date: '2142', pov: 't', refs: [lineRef(memory, 0), { key: keyOf(first), index: 0, text: 'Changed' }],
    beats: [{ text: '苏心想，我今年才17岁。笔记本上写着开门。' }] }
  assert.deepEqual(checkContinuity(branch, catalog).map(i => i.code), ['date', 'knowledge', 'stale', 'era', 'pov', 'age'])
  assert.deepEqual(checkContinuity({ ...branch, date: '2142-07-01', pov: 's', refs: [lineRef(memory, 0)],
    beats: [{ text: '小苏今年21岁。开门。' }] }, catalog), [])
})

test('playback forks only at the selected line and rolls back to its parent without losing alternatives', () => {
  const a = { id: 'a', scene: first.id, anchor: 1, parentId: '', beats: [{ text: 'a' }, { text: 'b' }] }
  const b = { ...a, id: 'b' }, c = { ...a, id: 'c', parentId: 'a', anchor: 0 }
  const routes = [a,b,c]
  assert.deepEqual(frameState(first, routes).choices, [])
  assert.deepEqual(frameState(first, routes, { frame: 1 }).choices, [a,b])
  assert.deepEqual(frameState(first, routes, { branch: 'c' }).previous, { branch: 'a', frame: 0 })
  assert.deepEqual(parentTrail(routes, c), [a,c])
  assert.equal(frameState(second, routes, { branch: 'c', frame: 33 }).beat.text, 'Gamma')
  const work = { ...emptyWork(), routes, pins: [lineRef(first, 1), lineRef(memory, 0)] }
  const { input } = branchInput({ branch: c, frame: 0, play: { scene: first } }, work)
  assert.deepEqual(input.refs, work.pins)
  assert.deepEqual(input.parent.map(beat => beat.text), ['a', 'a'])
  const next = branchInput({ branch: c, frame: 1, play: { scene: first } }, work)
  assert.deepEqual(next.input.parent.map(beat => beat.text), ['a', 'a', 'b'])
  const restored = restoreWork(JSON.stringify({ ...work, jobs: [{ status: 'running' }] }))
  assert.equal(restored.jobs[0].status, 'failed')
  assert.deepEqual(restored.routes, routes)
})
