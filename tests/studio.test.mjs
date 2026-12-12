import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const cwd = process.cwd()
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chestnut-studio-'))
process.chdir(dir)
function put(name, value) {
  const file = path.join('data/narrative', name)
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, value)
}
put('characters/cast-a/memory/index.md', '# Personal\n\nPRIVATE_MEMORY')
put('characters/cast-a/opening/zh/index.md', '# Style\n\nPRIVATE_EXAMPLE')
put('events/2099XXXX.md', '---\nstatus: confirmed\ncharacters: [cast-a]\n---\n# Shared event\n\nPRIVATE_EVENT')
put('prompts/b.md', 'PRIVATE_PROMPT')
put('context.md', 'PRIVATE_CONTEXT')
const { documents, profiles } = await import('../lib/narrative/store.mjs')
const { generateEpisode } = await import('../lib/narrative/engine.mjs')
const { studioCatalog, contextForActor } = await import('../lib/studio/catalog.mjs')
const { createBranches } = await import('../lib/studio/factory.mjs')
const { reviewChange } = await import('../lib/studio/approval.mjs')
const { confirmReaderText, prepareRelease, verifyRelease } = await import('../lib/studio/release.mjs')
const { reviewRequest } = await import('../lib/studio/review-access.mjs')
const { requireStudio, allowStudio } = await import('../lib/studio/access.mjs')
const { generationSettings } = await import('../lib/narrative/access.mjs')
const published = [{ kind: 'scene', id: 'test', title: 'Scene', lines: ['Line'], time: '2099', media: '/story-media/test.png' }]
const base = {
  refs: [{ key: 'scene:test', index: 0, text: 'Line' }], date: '2100', constraint: 'keep',
  scene: 'test', pov: 'cast-a', direction: 'question', anchor: 0, parentId: '',
}
const shot = { ...base, title: 'Proposal', beats: [{ speaker: 'cast-a', text: 'First', expression: '' }, { speaker: '', text: 'Second', expression: '' }], kind: 'event', id: 'branch' }
const catalog = () => studioCatalog(published)
const submit = (input, action = 'preview', options = {}) => reviewChange({ input, action, version: catalog().version, ...options }, published)
function accept(input, reviewed = false) {
  const saved = submit(input, 'save', { token: submit(input).token, confirm: true, reviewed })
  return { ...saved, content: fs.readFileSync(path.join('data/narrative', saved.path), 'utf8') }
}

test('profileless cast is eligible without writes, author-only records do not enter the public atlas', () => {
  assert.equal(profiles()[0].name, 'cast-a')
  assert.equal(catalog().people[0].hasProfile, false)
  assert.ok(catalog().nodes.some(node => node.kind === 'event'))
  assert.ok(!/PRIVATE_(PROMPT|CONTEXT|EXAMPLE)/.test(JSON.stringify(catalog().nodes)))
  assert.doesNotMatch(JSON.stringify(published), /PRIVATE/)
  assert.ok(!fs.existsSync('data/narrative/characters/cast-a/profile.json'))
})

test('author gate enforces host and origin, rejects review cookies and public generation cannot spend local credentials', () => {
  const res = { setHeader() {} }
  const request = { headers: { host: 'localhost:3010' }, method: 'GET', socket: { remoteAddress: '127.0.0.1' } }
  assert.equal(allowStudio(request, res), true)
  const post = { ...request, method: 'POST' }
  assert.throws(() => requireStudio(post, res), /本地工作室/)
  assert.throws(() => requireStudio({ ...post, headers: { ...post.headers, origin: 'https://other.test' } }, res), /来源/)
  assert.throws(() => requireStudio({ ...post, headers: { ...post.headers, origin: 'https://localhost:3010', 'content-type': 'application/json' } }, res), /来源/)
  assert.equal(allowStudio({ ...request, headers: { ...request.headers, 'x-forwarded-host': 'localhost:3000' } }, res), false)
  requireStudio({ ...post, headers: { ...post.headers, origin: 'http://localhost:3010', 'content-type': 'application/json' } }, res)
  const remote = { ...request, headers: { host: 'reader.test', cookie: '__Host-chestnut-review=example' } }
  assert.equal(allowStudio(remote, res), false)
  assert.throws(() => generationSettings(remote, { mode: 'reader' }), /密钥/)
  assert.throws(() => generationSettings(remote, { mode: 'editor' }), /网页版/)
})

test('save requires the same preview and content, handles existing profileless people, and isolates private direction', () => {
  const input = { kind: 'profile', id: 'cast-a', fields: { name: 'A', summary: 'Bio', blind: 'PRIVATE_BLIND', voice: 'quiet' } }
  const token = submit(input).token
  assert.throws(() => submit(input, 'save', { token }), /预览/)
  assert.throws(() => submit({ ...input, fields: { name: 'Changed' } }, 'save', { token, confirm: true }), /预览/)
  assert.throws(() => submit({ ...input, id: '../bad' }), /标识/)
  assert.throws(() => submit({ ...input, create: true }), /使用/)
  const saved = submit(input, 'save', { token, confirm: true })
  assert.equal(saved.path, 'characters/cast-a/profile.json')
  assert.equal(profiles()[0].name, 'A')
  assert.doesNotMatch(JSON.stringify(profiles()), /PRIVATE/)
  assert.throws(() => submit({ kind: 'world', fields: { threads: 'Invalid' } }), /伏笔/)
  accept({ kind: 'world', fields: { common: 'Shared setting', exceptions: 'PRIVATE_RULE' } })
  const actor = contextForActor('cast-a', documents())
  assert.equal(actor.character.voice, 'quiet')
  assert.equal(actor.common, 'Shared setting')
  assert.doesNotMatch(JSON.stringify(actor), /PRIVATE/)
  accept({ kind: 'profile', create: true, id: 'cast-b', fields: { name: 'B' } })
  assert.equal(profiles().length, 2)
})

test('generator returns exactly three alternatives, checks citations and runs an independent review', async () => {
  const branches = ['One','Two','Three'].map(title => ({
    title, beats: [{ speaker: '', text: title }, { speaker: 'cast-a', text: 'Next' }],
    evidence: [1], inference: 'candidate', hidden: 'UNSAFE',
  }))
  const body = { input: base, version: catalog().version }
  const seen = []
  const result = await createBranches(body, catalog(), async (agent, prompt, context) => {
    assert.equal(agent, 'B')
    seen.push(context)
    return seen.length === 1 ? { branches } : { reviews: branches.map(() => ({ issues: ['Confirm source'], secret: 'UNSAFE' })) }
  })
  assert.equal(result.branches.length, 3)
  assert.deepEqual(result.branches[0].review, ['Confirm source'])
  assert.ok(!JSON.stringify(result).includes('UNSAFE'))
  assert.ok(!JSON.stringify(seen[0]).includes('PRIVATE_MEMORY'))
  assert.ok(JSON.stringify(seen[1]).includes('PRIVATE_EVENT'))
  await assert.rejects(createBranches(body, catalog(), async () => ({ branches: branches.map(b => ({ ...b, evidence: [4] })) })), /引用/)
  await assert.rejects(createBranches({ ...body, version: 'stale' }, catalog(), () => assert.fail()), /变更/)
  await assert.rejects(createBranches(body, catalog(), async () => ({ branches: [branches[0], branches[0], branches[0]] })), /重复/)
  await assert.rejects(createBranches({ ...body, input: { ...base, refs: [{ ...base.refs[0], text: 'Spoofed' }] } }, catalog(), () => assert.fail()), /重新固定/)
  await assert.rejects(createBranches({ ...body, input: { ...base, anchor: 3 } }, catalog(), () => assert.fail()), /分支起点/)
})

test('event and memory adoption preserve partial dates, provenance, same-date contents, backups and revision conflicts', () => {
  const old = catalog().version
  const adopted = accept(shot)
  assert.equal(adopted.path, 'events/2100XXXX.md')
  assert.doesNotMatch(adopted.content, /^at:/m)
  assert.match(adopted.content, /atlas: scene:test/)
  assert.throws(() => submit(shot, 'preview', { version: old }), /变更/)
  assert.throws(() => accept({ ...shot, title: 'Continuation' }), /核对项/)
  const updated = accept({ ...shot, title: 'Continuation' }, true)
  assert.ok(updated.content.startsWith(adopted.content))
  const release = { audience: 'reader', scene: 'test', routes: [{ ...shot, saved: adopted }] }
  assert.equal(prepareRelease(release, catalog(), documents()).routes[0].title, 'Proposal')
  const rewritten = documents().map(doc => doc.path === adopted.path ? { ...doc, content: doc.content.replace('First', 'Changed') } : doc)
  assert.throws(() => prepareRelease(release, catalog(), rewritten), /已采纳/)
  const backups = fs.readdirSync('.narrative-local/revisions')
  assert.equal(JSON.parse(fs.readFileSync('.narrative-local/revisions/' + backups[0])).content, adopted.content)
  const memory = accept({ ...shot, date: '2100-06', kind: 'memory', owner: 'cast-b' })
  assert.equal(memory.path, 'characters/cast-b/memory/210006XX.md')
  assert.match(memory.content, /knownOn: 2100-06/)
  const later = { ...shot, date: '2100-07', kind: 'memory', owner: 'cast-b', knownOn: '2101' }
  assert.match(accept(later).content, /knownOn: 2101/)
  assert.throws(() => submit({ ...later, knownOn: '2102' }), /知晓时间/)
  assert.throws(() => submit({ ...later, knownOn: '2102-00' }), /知晓日期/)
  assert.throws(() => submit({ ...shot, date: '2200-02-29' }), /日期/)
  assert.throws(() => submit({ ...shot, beats: [{ text: 'x', speaker: 'cast-a', expression: '/source/secret.png' }] }), /表情/)
})

test('remote generation receives only public records even with a forged client flag and a full checkout', async () => {
  const body = { characterId: 'cast-a', viewpointId: 'cast-b', action: 'Hi', readingMinutes: 1, publicOnly: false }
  const result = await generateEpisode(body, async (id, system, context) => {
    assert.doesNotMatch(JSON.stringify({ system, context }), /PRIVATE|Shared setting|quiet/)
    return id === 'A' ? { title: 'Test', elapsedMinutes: 1, beats: [{ speaker: 'A', expression: 'EMPTY', background: '', bgm: 'none', text: 'A'.repeat(200) }] }
      : { approved: true, choices: [{ label: 'OK', action: 'Continue' }], occurredEvents: [] }
  }, { publicOnly: true })
  assert.equal(result.beats.length, 1)
})

const pack = (input = {}) => prepareRelease({ audience: 'review', routes: [shot], scene: 'test', ...input }, catalog(), documents())
test('export reconstructs allowed fields, rejects private assets and requires active approval for public branches', () => {
  const review = pack()
  assert.doesNotMatch(JSON.stringify(review), /PRIVATE|constraint|direction|refs|cast-b/)
  assert.deepEqual(verifyRelease(review, 'review'), review)
  assert.throws(() => verifyRelease({ ...review, credit: 'changed' }, 'review'), /放映包/)
  assert.throws(() => verifyRelease(review, 'reader'), /放映包/)
  assert.throws(() => pack({ audience: 'reader' }), /已采纳/)
  const saved = documents().find(doc => doc.path === 'events/2100XXXX.md')
  const approved = pack({ audience: 'reader', routes: [{ ...shot, saved }] })
  assert.equal(verifyRelease(approved, 'reader').routes.length, 1)
  confirmReaderText(approved, documents(), profiles())
  assert.throws(() => confirmReaderText(approved, [], profiles()), /未采纳/)
  assert.throws(() => pack({ routes: [{ ...shot, anchor: 12 }] }), /原文依据/)
  assert.throws(() => pack({ routes: [{ ...shot, refs: [{ key: 'scene:test', index: 0, text: 'Changed' }] }] }), /原文依据/)
  assert.throws(() => pack({ art: { backgroundUrl: '/api/studio/palette?id=test' } }), /色稿/)
  assert.throws(() => pack({ art: { backgroundUrl: 'https://other.invalid/bg.png' } }), /放映包/)
})

test('screening cookies expire, are scoped to origin and package, and cannot sign author requests', () => {
  const origin = 'https://review.test'
  const env = { NARRATIVE_REVIEW_KEY: 'a'.repeat(43), NARRATIVE_REVIEW_ORIGIN: origin, NARRATIVE_REVIEW_JSON: JSON.stringify(pack()) }
  const req = { method: 'POST', headers: { host: 'review.test', origin, 'content-type': 'application/json' }, body: { key: env.NARRATIVE_REVIEW_KEY } }
  const headers = {}
  const res = { setHeader(key, value) { headers[key] = value } }
  assert.throws(() => reviewRequest(req, res, {}), /开放/)
  assert.throws(() => reviewRequest({ ...req, body: { key: 'wrong' } }, res, env), /凭据/)
  const result = reviewRequest(req, res, env, 10)
  const cookie = headers['Set-Cookie'].split(';')[0]
  assert.match(headers['Set-Cookie'], /HttpOnly; Secure; SameSite=Strict/)
  assert.ok(!cookie.includes(req.body.key))
  const get = { method: 'GET', headers: { host: req.headers.host, cookie } }
  assert.deepEqual(reviewRequest(get, res, env, 100), result)
  assert.equal(allowStudio(get, res), false)
  assert.throws(() => reviewRequest(get, res, env, 1810), /凭据/)
  assert.throws(() => reviewRequest(get, res, { ...env, NARRATIVE_REVIEW_JSON: JSON.stringify(pack({ credit: 'new' })) }, 100), /凭据/)
  assert.throws(() => reviewRequest({ ...req, headers: { ...req.headers, origin: 'https://other.test' } }, res, env), /来源/)
  reviewRequest({ ...req, method: 'DELETE' }, res, env)
  assert.match(headers['Set-Cookie'], /Max-Age=0/)
})

after(() => {
  process.chdir(cwd)
  assert.ok(dir.startsWith(path.join(os.tmpdir(), 'chestnut-studio-')))
  fs.rmSync(dir, { recursive: true })
})
