import test from 'node:test'
import assert from 'node:assert/strict'
import { zipSync, strToU8 } from 'fflate'
import { collectArchive, encodeArchive, decodeArchive, mergeArchive } from '../lib/narrative/archive.mjs'
import { SESSION_KEY, SETTINGS_KEY, CHAT_KEY, OPENING_KEY, ARCHIVE_KEY } from '../lib/narrative/client.mjs'

function storageFixture() {
  const values = new Map()
  return {
    get length() { return values.size }, key: (i) => [...values.keys()][i],
    getItem: (key) => values.has(key) ? values.get(key) : null,
    setItem: (key, value) => values.set(key, value), removeItem: (key) => values.delete(key),
  }
}
const catalog = [{ id: 'alpha', name: '甲' }, { id: 'beta', name: '乙' }]
const session = { version: 1, id: 'session-one', createdAt: '2026-09-07T00:00:00Z', viewpointId: 'alpha', characterId: 'beta', opening: [{ speaker: '甲', text: '开场记录' }], initialTime: '', cursor: 0, turns: [{ id: 'episode-one', title: '旧时的对话', action: '询问', beats: [{ text: '回答', speaker: '乙', expression: 'EMPTY', background: '', bgm: 'none' }], choices: [{ label: '继续', action: '继续' }] }] }
const progressKey = 'chestnut-dialogue-progress-v2:beta:zh:episode-one'
const position = { node: 'beat-0', line: 0, history: [] }

function populated() {
  const storage = storageFixture()
  storage.setItem(SESSION_KEY, JSON.stringify([session]))
  storage.setItem(CHAT_KEY, JSON.stringify([{ id: 'message-one', role: 'assistant', text: '尚未确认', details: '候选建议全文' }]))
  storage.setItem(OPENING_KEY, JSON.stringify({ 'alpha:zh': { transcript: session.opening } }))
  storage.setItem(progressKey, JSON.stringify(position))
  storage.setItem(SETTINGS_KEY, JSON.stringify({ apiKey: 'NEVER_EXPORT_KEY', baseURL: 'https://private.invalid' }))
  storage.setItem('chestnut-narrative-credentials-v1', 'NEVER_EXPORT_TOKEN')
  return storage
}

test('standalone ZIP round-trips all dialogue types and excludes settings and credentials', () => {
  const archive = collectArchive(populated(), catalog)
  const restored = decodeArchive(encodeArchive(archive))
  assert.deepEqual(restored, archive)
  assert.equal(restored.sessions[0].turns[0].beats[0].text, '回答')
  assert.equal(restored.discussions[0].messages[0].details, '候选建议全文')
  assert.equal(restored.openings[0].transcript[0].text, '开场记录')
  assert.equal(restored.progress[0].key, progressKey)
  assert.ok(!JSON.stringify(restored).includes('NEVER_EXPORT'))
  assert.ok(!JSON.stringify(restored).includes('private.invalid'))
})

test('ZIP imports merge into browser cache and preserve a conflicting future and its progress', () => {
  const storage = populated()
  const archive = collectArchive(storage, catalog)
  archive.sessions[0].turns[0].beats[0].text = '另一个未来'
  mergeArchive(storage, archive, catalog)
  const merged = JSON.parse(storage.getItem(SESSION_KEY))
  assert.equal(merged.length, 2)
  assert.equal(merged[0].turns[0].beats[0].text, '回答')
  assert.equal(merged[1].turns[0].beats[0].text, '另一个未来')
  assert.notEqual(merged[1].id, merged[0].id)
  assert.deepEqual(JSON.parse(storage.getItem(`chestnut-dialogue-progress-v2:beta:zh:${merged[1].turns[0].id}`)), position)
  assert.equal(collectArchive(storage, catalog).discussions.length, 1)
  assert.match(storage.getItem(SETTINGS_KEY), /NEVER_EXPORT_KEY/)
})

test('import works for an archive-only character and does not need a project file', () => {
  const archive = collectArchive(populated(), catalog)
  const storage = storageFixture()
  mergeArchive(storage, archive, [])
  const restored = collectArchive(storage, [])
  assert.equal(restored.characters[0].name, '甲')
  assert.equal(restored.sessions.length, 1)
})

test('identical ZIP import does not duplicate sessions or discussions', () => {
  const storage = populated(), archive = collectArchive(storage, catalog)
  mergeArchive(storage, archive, catalog)
  mergeArchive(storage, archive, catalog)
  const restored = collectArchive(storage, catalog)
  assert.equal(restored.sessions.length, 1)
  assert.equal(restored.discussions.length, 1)
})

test('malformed ZIP, unexpected paths and inflated payloads are rejected before cache writes', () => {
  assert.throws(() => decodeArchive(new Uint8Array([1, 2, 3])), /ZIP/)
  assert.throws(() => decodeArchive(zipSync({ '../.env': strToU8('bad') })), /未知文件/)
  assert.throws(() => decodeArchive(zipSync({ 'history.json': new Uint8Array(10 * 1024 * 1024 + 1) })), /超过10MB/)
  const archive = collectArchive(populated(), catalog)
  archive.progress[0].key = SETTINGS_KEY
  assert.throws(() => mergeArchive(storageFixture(), archive, catalog), /阅读进度/)
})

test('quota failure rolls back a partially applied import', () => {
  const storage = populated(), archive = collectArchive(storage, catalog)
  const originalSessions = storage.getItem(SESSION_KEY)
  const set = storage.setItem
  let thrown = false
  storage.setItem = (key, value) => {
    if (key === ARCHIVE_KEY && !thrown) { thrown = true; throw new Error('QuotaExceeded') }
    set(key, value)
  }
  assert.throws(() => mergeArchive(storage, archive, catalog), /空间不足/)
  assert.equal(storage.getItem(SESSION_KEY), originalSessions)
  assert.equal(storage.getItem(ARCHIVE_KEY), null)
})
