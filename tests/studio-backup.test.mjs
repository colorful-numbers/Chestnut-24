import assert from 'node:assert/strict'
import test from 'node:test'
import { emptyWork, makeRoute } from '../lib/studio/drafts.mjs'
import { privateBackup, readBackup } from '../lib/studio/backup.mjs'
import { initialShot } from '../lib/story-shots.mjs'

function example() {
  const ref = { key: 'scene:demo', index: 0, text: 'A' }
  const route = makeRoute({ scene: 'demo', date: '2190', pov: '', direction: '', constraint: '', refs: [ref], anchor: 0, parentId: '' }, null, 'draft')
  route.beats[0].text = 'Line'
  route.saved = { path: 'events/2190XXXX.md', revision: 'f'.repeat(64), length: 150 }
  return {
    ...emptyWork(), routes: [route, { ...route, id: 'second', parentId: route.id }], pins: [ref],
    prompts: { 'demo//0': { direction: 'Draft' } },
    sheets: { '@world': { fields: { common: 'A' } }, '@new': { id: 'char', fields: { name: 'B' } } },
    shots: { demo: { 0: { shot: initialShot(null), text: ref.text } } },
  }
}

test('private browser round-trip preserves draft-only choices, approved receipts and staging without importing jobs or keys', () => {
  const work = example()
  const tainted = structuredClone(work)
  tainted.settings = { apiKey: 'NEVER_INCLUDE' }
  tainted.routes[0].secret = 'NEVER_INCLUDE'
  tainted.shots.demo[0].shot.secret = 'NEVER_INCLUDE'
  tainted.jobs.push({ status: 'queued', settings: tainted.settings })
  const encoded = JSON.stringify(privateBackup(tainted))
  assert.doesNotMatch(encoded, /NEVER_INCLUDE|apiKey|jobs|settings/)
  assert.deepEqual(readBackup(encoded), work)
})

test('private backup rejects a forged reference, non-local image, cyclic or missing parent and prototype keys', () => {
  for (const edit of [
    record => { record.routes[0].refs[0].key = 'https://unknown' },
    record => { record.routes[0].beats[0].expression = 'https://unknown/pic.png' },
    record => { record.routes[0].parentId = 'second' },
    record => { record.routes[1].parentId = 'missing' },
    record => { record.sheets.constructor = {} },
    record => { record.format = 'other' },
  ]) {
    const record = privateBackup(example())
    edit(record)
    assert.throws(() => readBackup(JSON.stringify(record)), /备份格式/)
  }
  assert.throws(() => readBackup('{'))
})
