import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { decodeReview, encodeReview, mergeReview } from '../lib/art/archive.mjs'
import { BACKGROUNDS, CAST, PALETTES, TRACKS, directedGaze, portraitFor } from '../lib/art/catalog.mjs'
import {
  ART_REVIEW_KEY, approvalBlocker, approveVersion, archiveOldVersions, artStatus,
  loadReview, newReview, persistReview, previewTrack, readApprovedArt, readArtStatus,
  reopenTrack, restoreVersion, revise, saveVersion,
} from '../lib/art/review.mjs'
import { MAX_BYTES, MAX_VERSIONS, NOTE_LIMIT, checkReview } from '../lib/art/schema.mjs'

const storage = () => {
  const data = new Map()
  return { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) }
}
const id = 'fixture-1'
const approve = (review, key) => approveVersion(review, key, previewTrack(review, key))
const approveAll = review => TRACKS.reduce((draft, track) => approve(draft, track.id), review)
const shot = () => {
  let review = revise(newReview(), 'background', { background: 'sky-cyan', credit: 'source-42' })
  review = revise(review, 'cg', { characterId: 'artifact101' })
  review = revise(review, 'expression', { expression: 'happy' })
  review = revise(review, 'animation', { motion: 'speaking', gaze: 'right' })
  return revise(review, 'assembly', { placement: 'left', framing: 'medium', notes: 'test only' })
}

test('catalog uses existing artwork, valid rig expressions and local reviewed palette routes', () => {
  const media = path => assert.ok(fs.existsSync(new URL('../public' + path, import.meta.url)), path)
  for (const background of BACKGROUNDS) {
    if (!background.url || PALETTES.includes(background)) continue
    media(background.url)
  }
  for (const actor of CAST.filter(item => item.id)) {
    media('/characters/' + actor.id + '/' + actor.id + '-main-cg.png')
    for (const name of actor.expressions) media(portraitFor(actor.id, name))
  }
  assert.equal(PALETTES.length, 3)
  for (const palette of PALETTES) {
    assert.equal(palette.url, '/api/studio/palette?id=' + palette.id)
    media('/source/imagegen/color-studies-20261127/' + palette.id + '.webp')
  }
})

test('review state is per shot and only approved production choices reach the storyboard', () => {
  const local = storage()
  assert.equal(readArtStatus(id).approved, 0, 'server rendering reads no browser state')
  assert.equal(readArtStatus(id, local).palette, '')
  const draft = persistReview(id, shot(), newReview(), local)
  assert.equal(readApprovedArt(id, local).backgroundUrl, '')
  assert.equal(readApprovedArt(id, local).portraitUrl, '')
  assert.equal(readApprovedArt(id, local).motion, 'still')
  assert.equal(readApprovedArt(id, local).gaze, 'camera')
  assert.equal(readApprovedArt(id, local).framing, 'wide')
  const other = persistReview('fixture-2', approveAll(newReview()), newReview(), local)
  assert.equal(artStatus(other).ready, true)
  const approved = persistReview(id, approveAll(draft), draft, local)
  assert.deepEqual(loadReview(id, local), approved)
  assert.equal(readArtStatus(id, local).approved, 5)
  assert.equal(readArtStatus('fixture-2', local).palette, '')
  assert.deepEqual(readApprovedArt(id, local), {
    backgroundUrl: '/api/studio/palette?id=sky-cyan', characterId: 'artifact101', expression: 'happy',
    portraitUrl: '/characters/artifact101/expression-happy.png', animated: true, placement: 'left',
    motion: 'speaking', gaze: 'right', framing: 'medium',
  })
  assert.equal(directedGaze('pointer'), undefined)
  assert.ok(directedGaze('left').x < 0 && directedGaze('right').x > 0)
  assert.deepEqual(directedGaze('camera'), { x: 0, y: 0 })
  const changed = persistReview(id, revise(approved, 'cg', { characterId: 'qi' }), approved, local)
  assert.equal(artStatus(changed).approved, 1)
  assert.equal(changed.assets.expression, 'neutral')
  assert.equal(changed.assets.motion, 'idle')
  assert.equal(readApprovedArt(id, local).portraitUrl, '')
  assert.equal(readApprovedArt(id, local).animated, false)
  assert.equal(readApprovedArt(id, local).placement, 'center')
  assert.equal(readApprovedArt(id, local).backgroundUrl, '/api/studio/palette?id=sky-cyan')
})

test('approvals require a matching preview and prior tracks, rejection remains unapproved', () => {
  const review = shot()
  assert.throws(() => approve(review, 'assembly'), /请先通过/)
  assert.throws(() => approveVersion(review, 'cg', previewTrack(review, 'background')), /重新预览/)
  assert.throws(() => approveVersion(revise(review, 'background', { notes: 'new' }), 'background',
    previewTrack(review, 'background')), /重新预览/)
  const rejected = revise(review, 'background', { background: 'none' })
  assert.throws(() => approve(rejected, 'background'), /下一轮色稿/)
  assert.equal(approvalBlocker(rejected, 'cg'), '')
  const all = approveAll(review)
  const notes = revise(all, 'background', { notes: 'new' })
  assert.equal(artStatus(notes).approved, 3)
  assert.ok(notes.tracks.animation.approved)
  assert.equal(notes.tracks.assembly.approved, false)
  assert.equal(artStatus(reopenTrack(all, 'expression')).approved, 2)
  const invalid = structuredClone(all)
  invalid.versions = []
  assert.throws(() => checkReview(invalid), /审片记录/)
})

test('a past version restores only its track and saves the displaced state for recovery', () => {
  const review = approveAll(shot())
  const changed = revise(review, 'background', { background: 'golden-hour', credit: 'new' })
  const modified = revise(changed, 'expression', { expression: 'tired' })
  const result = restoreVersion(modified, review.versions[0])
  assert.equal(result.assets.background, 'sky-cyan')
  assert.equal(result.tracks.background.credit, 'source-42')
  assert.equal(result.assets.expression, 'tired')
  assert.equal(result.tracks.background.approved, false)
  assert.equal(result.versions.at(-1).assets.background, 'golden-hour')
  const recast = revise(review, 'cg', { characterId: 'qi' })
  assert.throws(() => restoreVersion(recast, review.versions[2]), /角色/)
})

test('imports retain local drafts and history while dropping external approval authority', () => {
  const local = saveVersion(revise(newReview(), 'cg', { characterId: 'qi', notes: 'local' }), 'cg')
  const archive = encodeReview(id, approveAll(shot()))
  const json = JSON.parse(archive)
  assert.equal(json.candidate, 'sky-cyan')
  assert.equal(json.appliedToSite, false)
  const result = mergeReview(local, decodeReview(id, archive))
  assert.equal(result.assets.characterId, 'artifact101')
  assert.equal(artStatus(result).approved, 0)
  assert.equal(result.versions.filter(item => item.kind === 'import').length, 5)
  assert.ok(result.versions.some(item => item.kind === 'backup' && item.notes === 'local'))
  assert.equal(archiveOldVersions(approveAll(result)).versions.length, 5)
  assert.equal(artStatus(archiveOldVersions(approveAll(result))).ready, true)
  assert.throws(() => decodeReview('fixture-2', archive), /另一镜头/)
})

test('the previous palette-only export changes just the color study and keeps the rest intact', () => {
  const json = JSON.stringify({ project: 'chestnut-24', study: '2026-11-27',
    candidate: 'none', notes: 'keep perspective', status: 'request-another-pass', appliedToSite: false })
  const incoming = decodeReview(id, json)
  assert.equal(incoming.paletteOnly, true)
  const result = mergeReview(approveAll(shot()), incoming)
  assert.equal(result.assets.background, 'none')
  assert.equal(result.tracks.background.notes, 'keep perspective')
  assert.equal(result.assets.expression, 'happy')
  assert.equal(result.tracks.assembly.approved, false)
  assert.equal(artStatus(result).approved, 3)
})

test('malformed, external, oversized and prototype-shaped content never supplies resources or storage keys', () => {
  const local = storage()
  for (const bad of ['constructor', '__proto__', '../file', 'mock:bad', '//elsewhere'])
    assert.throws(() => persistReview(bad, shot(), newReview(), local), /镜头编号/)
  assert.equal(local.getItem(ART_REVIEW_KEY), null)
  for (const bad of ['https://example.org', '/source/live2d/qi/qi.ora', '__proto__', ['qi']]) {
    const json = JSON.parse(encodeReview(id, shot()))
    json.review.assets.background = bad
    assert.throws(() => decodeReview(id, JSON.stringify(json)), /未知素材/)
  }
  assert.throws(() => decodeReview(id, '{'), /JSON/)
  assert.throws(() => decodeReview(id, 'x'.repeat(MAX_BYTES + 1)), /2 MB/)
  assert.throws(() => revise(shot(), 'cg', { notes: 'a'.repeat(NOTE_LIMIT + 1) }), /批注/)
  assert.throws(() => checkReview({ ...shot(), versions: Array(MAX_VERSIONS + 1).fill(0) }), /版本数/)
  assert.throws(() => revise(shot(), 'expression', { expression: 'constructor' }), /表情/)
  const json = JSON.parse(encodeReview(id, shot()))
  json.review.tracks.cg.privateKey = 'discard'
  json.review.assets.url = '//elsewhere'
  assert.doesNotMatch(encodeReview(id, decodeReview(id, JSON.stringify(json)).review), /discard|elsewhere/)
})

test('stale tabs and malformed local records cannot clobber saved state', () => {
  const local = storage()
  const original = persistReview(id, shot(), newReview(), local)
  assert.throws(() => persistReview(id, newReview(), newReview(), local), /另一窗口/)
  assert.deepEqual(loadReview(id, local), original)
  local.setItem(ART_REVIEW_KEY, 'corrupt')
  assert.throws(() => persistReview(id, shot(), newReview(), local), /JSON/)
  assert.equal(local.getItem(ART_REVIEW_KEY), 'corrupt')
  assert.equal(readArtStatus(id, local).approved, 0)
  assert.equal(readApprovedArt(id, local).portraitUrl, '')
})
