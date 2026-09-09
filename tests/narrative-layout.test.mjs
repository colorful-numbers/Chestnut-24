import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const repo = process.cwd()
const fixture = fs.mkdtempSync(path.join(os.tmpdir(), 'chestnut-layout-test-'))
process.chdir(fixture)
fs.mkdirSync('data/narrative/characters', { recursive: true })
const store = await import('../lib/narrative/store.mjs')
const { editorChanges } = await import('../lib/narrative/editor.mjs')

test('new character history uses consolidated memory and date records retain revision protection', () => {
  store.createCharacter('test-person', 'Test person', 'Author supplied history')
  assert.equal(fs.existsSync('data/narrative/characters/test-person/memory.md'), false)
  assert.equal(store.characterDocuments('test-person')[0].content, 'Author supplied history')
  for (const date of ['21930605', '219306XX', '2193XXXX']) {
    const relative = `characters/test-person/memory/${date}.md`
    const saved = store.saveDocument(relative, 'Original record', null)
    const proposal = editorChanges({ suggestions: [{ path: relative, content: 'Reviewed record', reason: 'Requested edit' }] }, store.documents())[0]
    assert.equal(proposal.revision, saved.revision)
    assert.equal(fs.readFileSync(`data/narrative/${relative}`, 'utf8'), 'Original record')
    store.saveDocument(relative, proposal.content, proposal.revision)
    assert.throws(() => store.saveDocument(relative, 'Stale replacement', saved.revision), /其他编辑/)
  }
})

test('partial-date world events can be proposed and saved without creating an exact deadline', () => {
  const source = store.documents()
  for (const id of ['2027XXXX', '202703XX']) {
    const content = '---\nstatus: confirmed\ncharacters: []\n---\nAuthor supplied event'
    const [proposal] = editorChanges({ suggestions: [{ kind: 'event', id, content, reason: 'Requested event' }] }, source)
    assert.equal(proposal.path, `events/${id}.md`)
    assert.equal(fs.existsSync(`data/narrative/${proposal.path}`), false)
    store.saveDocument(proposal.path, content, null)
  }
  assert.deepEqual(store.scheduledEvents(), [])
  for (const id of ['../2027XXXX', '2027XXXX/other', '2027XXXX.md', 'InvalidName']) assert.equal(store.validEventId(id), false)
  for (const relative of ['characters/test-person/memory/../../context.md', 'characters/test-person/memory/not-a-date.md', 'events/../context.md']) assert.throws(() => store.saveDocument(relative, 'Invalid', null), /允许编辑/)
  assert.equal(store.validId('2027XXXX'), false)
})

test('dated memories and multishot examples stay separate from each other and observed history', async () => {
  store.createCharacter('example-person', 'Example person', 'UNDATED_MEMORY')
  store.createCharacter('other-person', 'Other person', 'OTHER_PRIVATE_MEMORY')
  store.saveDocument('characters/example-person/memory/22830605.md', '---\nknownOn: 2283-06-05\n---\nDATED_MEMORY', null)
  store.saveDocument('characters/example-person/opening/zh/index.md', 'UNDATED_STYLE_EXAMPLE', null)
  store.saveDocument('characters/example-person/opening/zh/later.md', '---\nknownOn: 2283-06-05\n---\nDATED_STYLE_EXAMPLE', null)
  store.saveDocument('characters/other-person/opening/zh/index.md', 'OTHER_PRIVATE_EXAMPLE', null)
  for (const clock of ['', '2283-06-04T12:00:00Z']) {
    assert.ok(!store.characterDocuments('example-person', clock).some((doc) => doc.path.endsWith('/22830605.md')))
    assert.ok(!store.dialogueExamples('example-person', clock).some((doc) => doc.path.endsWith('/later.md')))
  }
  assert.ok(store.characterDocuments('example-person', '2283-06-05T00:00:00Z').some((doc) => doc.content.includes('\nDATED_MEMORY')))
  assert.equal(store.dialogueExamples('example-person', '2283-06-05T00:00:00Z').length, 2)
  assert.ok(store.characterDocuments('example-person', '2284-01-01T00:00:00Z').every((doc) => !doc.path.includes('/opening/')))
  fs.mkdirSync('data/narrative/prompts', { recursive: true })
  for (const name of ['a', 'b']) fs.writeFileSync(`data/narrative/prompts/${name}.md`, 'Fixture prompt')
  const { generateEpisode } = await import('../lib/narrative/engine.mjs')
  await generateEpisode({ characterId: 'example-person', viewpointId: 'example-person', storyTime: '2284-01-01T00:00:00Z', action: 'Talk', history: [{ speaker: 'Player', text: 'OBSERVED' }], readingMinutes: 1 }, async (agent, system, context) => {
    if (agent === 'A') {
      assert.equal(context.dialogueExamples.length, 2)
      assert.deepEqual(context.history, [{ speaker: 'Player', text: 'OBSERVED' }])
      assert.ok(!JSON.stringify(context).includes('OTHER_PRIVATE'))
      assert.ok(context.memories.every((doc) => !doc.path.includes('/opening/')))
      return { title: 'Fixture', elapsedMinutes: 1, beats: [{ speaker: 'Example person', text: 'Fixture prose. '.repeat(20), expression: 'EMPTY', background: '', bgm: 'none' }] }
    }
    assert.ok(context.documents.every((doc) => !doc.path.includes('/opening/')))
    assert.ok(context.dialogueExamples.some((doc) => doc.content === 'OTHER_PRIVATE_EXAMPLE'))
    return { approved: true, choices: [{ label: 'Continue', action: 'Continue' }], occurredEvents: [] }
  })
})

test('new adopted scenes target memory dates and cannot create parallel canon histories', () => {
  const before = store.documents()
  const [change] = editorChanges({ suggestions: [{ kind: 'memory', characterId: 'test-person', id: '2194XXXX', content: 'Approved recollection', reason: 'Adoption' }] }, before)
  assert.equal(change.path, 'characters/test-person/memory/2194XXXX.md')
  assert.equal(change.characterId, 'test-person')
  assert.deepEqual(store.documents(), before)
  assert.throws(() => editorChanges({ suggestions: [{ kind: 'canon', characterId: 'test-person', id: 'parallel', content: 'Duplicate history', reason: 'No' }] }, before), /目标无效/)
})

test('cast props contain presentation metadata but no multishot text, memory, or fixed graph', async () => {
  const file = new URL('../data/characters/index.js', import.meta.url)
  const source = fs.readFileSync(file, 'utf8').replace("'../../lib/markdown'", JSON.stringify(new URL('../lib/markdown.js', import.meta.url).href))
  const { getCharacters } = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`)
  const characters = getCharacters()
  assert.ok(characters.length >= 2)
  for (const character of characters) {
    assert.deepEqual(character.locales.zh.graph, {})
    assert.deepEqual(character.locales.zh.lines, {})
  }
  assert.ok(!/PRIVATE|STYLE_EXAMPLE|DATED_MEMORY/.test(JSON.stringify(characters)))
})

test.after(() => {
  process.chdir(repo)
  if (!fixture.startsWith(path.join(os.tmpdir(), 'chestnut-layout-test-'))) throw new Error('Unexpected fixture path')
  fs.rmSync(fixture, { recursive: true })
})
