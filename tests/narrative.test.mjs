import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const fixture = fs.mkdtempSync(path.join(os.tmpdir(), 'chestnut-narrative-test-'))
const put = (name, value) => { const file = path.join(fixture, name); fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, value) }
for (const id of ['alpha', 'beta']) {
  put(`data/narrative/characters/${id}/profile.json`, JSON.stringify({ name: id }))
  put(`data/narrative/characters/${id}/memory.md`, `${id}_PRIVATE`)
}
put('data/narrative/characters/beta/canon/future.md', '---\nat: 2100-01-01T00:00:00Z\n---\nBETA_FUTURE')
put('data/narrative/context.md', 'GLOBAL_SECRET')
put('data/narrative/preferences.md', 'AUTHOR_PREFERENCE')
put('data/narrative/events/meeting.md', '---\nstatus: confirmed\nat: 2090-01-01T00:01:00Z\ncharacters: [alpha]\n---\nEVENT_SECRET')
for (const name of ['a', 'b', 'editor']) put(`data/narrative/prompts/${name}.md`, fs.readFileSync(path.join(repo, 'data/narrative/prompts', `${name}.md`), 'utf8'))
process.chdir(fixture)
const { generateEpisode, validateEpisode, validateReview, consultEditor } = await import('../lib/narrative/engine.mjs')
const { saveDocument, createCharacter, documents, characterDocuments, revisionOf } = await import('../lib/narrative/store.mjs')
const { providerSettings, complete } = await import('../lib/narrative/provider.mjs')
const { requireAuthor, sameOrigin, deploymentAccess, generationSettings } = await import('../lib/narrative/access.mjs')
const { historyOf, validateImport, episodeCharacter, readSettings, writeSettings, request: clientRequest } = await import('../lib/narrative/client.mjs')
const { editorChanges } = await import('../lib/narrative/editor.mjs')
const { editorActions } = await import('../lib/narrative/editor-actions.mjs')

const episode = { title: '测试场景', elapsedMinutes: 2, beats: [{ text: '这是一段仅用于验证数据流的测试文字。'.repeat(30), speaker: 'beta', expression: 'EMPTY', background: '', bgm: 'none' }] }
const review = { approved: true, reason: 'PRIVATE_REASON', choices: [{ label: '继续交谈', action: '继续交谈' }], occurredEvents: ['meeting'] }
const body = { characterId: 'beta', viewpointId: 'alpha', action: '询问近况', history: [{ speaker: 'alpha', text: 'OBSERVED_LINE' }], opening: [{ speaker: 'alpha', text: 'PLAYER_PRIVATE_OPENING' }], storyTime: '2090-01-01T00:00:00Z', readingMinutes: 2 }

test('A sees only its own available memory and shared conversation; B sees global context', async () => {
  const calls = []
  const result = await generateEpisode(body, async (agent, system, context) => {
    calls.push({ agent, system, context })
    return agent === 'A' ? episode : review
  })
  const a = JSON.stringify(calls[0].context), b = JSON.stringify(calls[1].context)
  assert.match(a, /beta_PRIVATE/)
  for (const hidden of ['alpha_PRIVATE', 'GLOBAL_SECRET', 'EVENT_SECRET', 'AUTHOR_PREFERENCE', 'BETA_FUTURE', 'PLAYER_PRIVATE_OPENING']) assert.ok(!a.includes(hidden), hidden)
  assert.match(a, /OBSERVED_LINE/)
  for (const hidden of ['alpha_PRIVATE', 'GLOBAL_SECRET', 'EVENT_SECRET', 'AUTHOR_PREFERENCE', 'PLAYER_PRIVATE_OPENING']) assert.ok(b.includes(hidden), hidden)
  assert.equal(result.storyTimeAfter, '2090-01-01T00:02:00.000Z')
  const publicResult = JSON.stringify(result)
  assert.ok(!publicResult.includes('PRIVATE_REASON'))
  assert.ok(!publicResult.includes('meeting'))
  assert.equal(result.choices.length, 1)
})

test('due event cannot be skipped by approving unrelated choices', async () => {
  await assert.rejects(() => generateEpisode(body, async (agent) => agent === 'A' ? episode : { ...review, occurredEvents: [] }), /跨过的事件/)
})

test('B rejection and more than three choices fail before publication', () => {
  assert.throws(() => validateReview({ ...review, approved: false }, []), /一致性检查/)
  assert.throws(() => validateReview({ ...review, choices: Array(4).fill(review.choices[0]) }, []), /选项数量/)
})

test('invalid media and insufficient reading length are rejected', async () => {
  assert.throws(() => validateEpisode({ ...episode, beats: [{ ...episode.beats[0], expression: 'https://untrusted.example/image.png' }] }, { expressions: ['EMPTY'], backgrounds: [''], bgm: ['none'] }), /场景资源/)
  await assert.rejects(() => generateEpisode(body, async () => ({ ...episode, beats: [{ ...episode.beats[0], text: '短句' }] })), /阅读时长/)
})

test('future dated memories remain unavailable until their knowledge time', () => {
  assert.ok(!characterDocuments('beta').some((d) => d.content.includes('BETA_FUTURE')))
  assert.ok(characterDocuments('beta', '2101-01-01T00:00:00Z').some((d) => d.content.includes('BETA_FUTURE')))
})

test('server key never follows an overridden endpoint', () => {
  const env = { NARRATIVE_API_KEY: 'server-secret', NARRATIVE_API_BASE_URL: 'https://api.example/v1', NARRATIVE_MODEL_A: 'test-a' }
  assert.equal(providerSettings('A', {}, env).key, 'server-secret')
  assert.throws(() => providerSettings('A', { baseURL: 'https://other.example/v1' }, env), /没有可用密钥/)
  assert.equal(providerSettings('A', { baseURL: 'https://other.example/v1', apiKey: 'own-key' }, env).key, 'own-key')
})

test('provider parses compatible response and does not disclose upstream errors', async () => {
  const settings = { apiKey: 'fixture-key', modelA: 'fixture-model' }
  const result = await complete('A', 'JSON', {}, settings, async (_, options) => {
    assert.equal(JSON.parse(options.body).response_format.type, 'json_object')
    assert.equal(options.redirect, 'error')
    return { ok: true, json: async () => ({ choices: [{ finish_reason: 'stop', message: { content: '{"ok":true}' } }] }) }
  })
  assert.deepEqual(result, { ok: true })
  await assert.rejects(() => complete('A', 'JSON', {}, settings, async () => ({ ok: false, status: 401, text: async () => 'secret' })), /HTTP 401/)
})

test('local author access needs no token, including obsolete env config; public requests stay blocked', () => {
  const original = process.env.NARRATIVE_EDITOR_TOKEN
  delete process.env.NARRATIVE_EDITOR_TOKEN
  try {
    requireAuthor({ headers: { host: 'localhost:3100' }, socket: { remoteAddress: '127.0.0.1' } })
    assert.throws(() => requireAuthor({ headers: { host: 'example.com' }, socket: { remoteAddress: '127.0.0.1' } }), /网页版/)
    assert.throws(() => sameOrigin({ headers: { host: 'localhost:3100', origin: 'https://other.example' } }), /来源/)
    process.env.NARRATIVE_EDITOR_TOKEN = 'test-token'
    requireAuthor({ headers: { host: 'localhost:3100' }, socket: { remoteAddress: '127.0.0.1' } })
    assert.throws(() => requireAuthor({ headers: { host: 'example.com', 'x-narrative-token': 'test-token' }, socket: { remoteAddress: '192.0.2.1' } }), /网页版/)
    requireAuthor({ headers: { host: 'localhost:3100', 'x-narrative-token': 'test-token' }, socket: { remoteAddress: '127.0.0.1' } })
  } finally { if (original === undefined) delete process.env.NARRATIVE_EDITOR_TOKEN; else process.env.NARRATIVE_EDITOR_TOKEN = original }
})

test('deployment detection fails closed for public, forwarded and forced-preview requests', () => {
  const local = { headers: { host: 'localhost:3000', 'x-forwarded-for': '::1', 'x-forwarded-host': 'localhost:3000' }, socket: { remoteAddress: '::1' } }
  assert.equal(deploymentAccess(local, {}).canEdit, true)
  assert.equal(deploymentAccess(local, { NARRATIVE_DEPLOYMENT_MODE: 'preview' }).canEdit, false)
  assert.equal(deploymentAccess(local, { VERCEL: '1' }).canEdit, false)
  assert.equal(deploymentAccess({ ...local, headers: { ...local.headers, 'x-forwarded-for': '192.0.2.1' } }, {}).canEdit, false)
  assert.equal(deploymentAccess({ ...local, socket: { remoteAddress: '192.0.2.1' } }, {}).canEdit, false)
})

test('client drops obsolete author credentials from restored settings, storage and requests', async (t) => {
  const original = new Map(['localStorage', 'sessionStorage'].map((key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)]))
  const local = new Map([['chestnut-narrative-settings-v1', JSON.stringify({ baseURL: 'http://localhost/v1', modelA: 'a', modelB: 'b', editorToken: 'obsolete' })]])
  const session = new Map([['chestnut-narrative-credentials-v1', JSON.stringify({ apiKey: 'fixture-key', editorToken: 'obsolete' })]])
  try {
    for (const [name, values] of [['localStorage', local], ['sessionStorage', session]]) Object.defineProperty(globalThis, name, { configurable: true, value: { getItem: (key) => values.get(key) || null, setItem: (key, value) => values.set(key, value) } })
    const settings = readSettings()
    assert.equal(settings.editorToken, undefined)
    assert.equal(settings.apiKey, 'fixture-key')
    assert.equal(readSettings(false).apiKey, undefined)
    writeSettings({ baseURL: 'http://wrong.test', apiKey: 'reader-key' }, false)
    assert.equal(readSettings(false).baseURL, '')
    assert.equal(readSettings(false).apiKey, 'reader-key')
    assert.equal(readSettings().apiKey, 'fixture-key')
    writeSettings({ ...settings, editorToken: 'obsolete' })
    assert.ok(!JSON.stringify([...local, ...session]).includes('obsolete'))
    assert.ok(!JSON.stringify([...local]).includes('fixture-key'))
    t.mock.method(globalThis, 'fetch', async (_, options) => {
      assert.equal(options.headers['x-narrative-token'], undefined)
      assert.ok(!options.body.includes('obsolete'))
      return { ok: true, json: async () => ({ ok: true }) }
    })
    await clientRequest('/api/narrative/generate', { settings: { ...settings, editorToken: 'obsolete' }, mode: 'editor', message: 'test' })
  } finally {
    for (const [key, descriptor] of original) { if (descriptor) Object.defineProperty(globalThis, key, descriptor); else delete globalThis[key] }
  }
})

test('web reading can generate but cannot redirect context or enter editor mode', () => {
  const req = { headers: { host: 'example.com' }, socket: { remoteAddress: '192.0.2.1' } }
  assert.deepEqual(generationSettings(req, { mode: 'reader', settings: { apiKey: 'own-key', modelA: 'a', editorToken: 'unused' } }), { apiKey: 'own-key', modelA: 'a', modelB: undefined })
  assert.throws(() => generationSettings(req, { mode: 'reader', settings: { baseURL: 'https://untrusted.invalid/v1' } }), /模型服务地址/)
  assert.throws(() => generationSettings(req, { mode: 'editor' }), /网页版/)
})

test('file saves check revisions and prohibit traversal', () => {
  const before = documents().find((d) => d.path === 'preferences.md')
  const saved = saveDocument('preferences.md', 'Updated preference', before.revision)
  assert.equal(saved.revision, revisionOf('Updated preference'))
  assert.throws(() => saveDocument('preferences.md', 'overwrite', before.revision), /其他编辑/)
  assert.throws(() => saveDocument('../sample.env', 'bad', null), /允许编辑/)
  createCharacter('new-character', '测试角色', '作者提供的背景')
  assert.throws(() => createCharacter('new-character', '重复角色', ''), /已存在/)
})

test('rewind uses only preceding turns and exported import has no settings', () => {
  const make = (id, text) => ({ ...episode, id, action: text, choices: review.choices })
  const session = { version: 1, id: 'test-session', viewpointId: 'alpha', characterId: 'beta', opening: [], cursor: 0, turns: [make('one', 'PAST'), make('two', 'UNVISITED_FUTURE')], settings: { apiKey: 'must-not-import' } }
  assert.ok(!JSON.stringify(historyOf(session)).includes('UNVISITED_FUTURE'))
  const imported = validateImport(session, [{ id: 'alpha' }, { id: 'beta' }])
  assert.equal(imported.settings, undefined)
  assert.notEqual(imported.id, session.id)
})

test('generated media keeps EMPTY as a sprite sentinel and preserves all text when split', () => {
  const rendered = episodeCharacter({ id: 'beta', locales: { zh: {} } }, { ...episode, choices: review.choices }, {})
  assert.equal(rendered.locales.zh.defaultExpressionSrc, '')
  assert.equal(rendered.locales.zh.lines['beat-0'].text.join(''), episode.beats[0].text)
  assert.ok(rendered.locales.zh.lines['beat-0'].expressions.every((value) => value === 'EMPTY'))
  assert.equal(rendered.locales.zh.graph['beat-0'].choices[0].to, '@agent:0')
})

test('conversational editor produces reviewable changes and creations without writing them', () => {
  const all = documents()
  const changes = editorChanges({ suggestions: [
    { kind: 'document', path: 'preferences.md', content: 'A candidate', reason: 'Requested edit' },
    { kind: 'character', id: 'new-chat-person', name: '候选人物', content: 'Author-provided history', reason: 'Requested character' },
    { kind: 'event', id: 'new-event', content: '---\nstatus: candidate\n---\n待确定', reason: 'Requested event' },
    { kind: 'memory', id: '2090XXXX', characterId: 'alpha', content: 'Review this scene', reason: 'Requested review' },
  ] }, all)
  assert.equal(changes[0].revision, all.find((d) => d.path === 'preferences.md').revision)
  assert.equal(changes[0].original, all.find((d) => d.path === 'preferences.md').content)
  assert.equal(changes.length, 4)
  assert.deepEqual(documents(), all)
  assert.throws(() => editorChanges({ suggestions: [{ kind: 'document', path: '../.env', content: 'secret', reason: '' }] }, all), /可编辑/)
  assert.throws(() => editorChanges({ suggestions: [{ kind: 'memory', id: '2090XXXX', characterId: 'missing', content: '', reason: '' }] }, all), /目标无效/)
})

test('editor offers two allowlisted actions and reserves custom dialogue without executing tools', async () => {
  assert.deepEqual(editorActions(undefined), ['preview', 'save'])
  for (const invalid of [[], ['save'], ['save', 'save'], ['download', 'back', 'save'], ['../.env', 'back'], ['toString', 'back'], ['save', ['back']]]) assert.throws(() => editorActions(invalid), /两个有效/)
  const before = documents()
  const result = await consultEditor({ message: '下载对话', draft: { changes: [{ content: 'still a draft' }] } }, async (agent, system, context) => {
    assert.equal(agent, 'B')
    assert.equal(context.availableActions.download, '下载')
    assert.equal(context.draft.changes[0].content, 'still a draft')
    return { reply: '可以下载了。', actions: ['download', 'back'], preserveDraft: true, questions: [], suggestions: [], preferenceSuggestion: '' }
  })
  assert.deepEqual(result.actions, ['download', 'back'])
  assert.equal(result.preserveDraft, true)
  assert.deepEqual(result.suggestions, [])
  assert.deepEqual(documents(), before)
  const save = await consultEditor({ message: '整理修改' }, async () => ({ reply: '先预览。', actions: ['preview', 'save'], questions: [], suggestions: [{ path: 'preferences.md', content: 'unadopted', reason: 'candidate' }] }))
  assert.equal(save.preserveDraft, false)
  assert.equal(save.suggestions[0].original, before.find((d) => d.path === 'preferences.md').content)
  assert.deepEqual(documents(), before)
})

test.after(() => {
  process.chdir(repo)
  if (!fixture.startsWith(path.join(os.tmpdir(), 'chestnut-narrative-test-'))) throw new Error('Unexpected fixture path')
  fs.rmSync(fixture, { recursive: true })
})
