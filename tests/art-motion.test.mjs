import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { boneMatrices } from '../lib/puppet/bind.mjs'
import { createMotion, stepMotion } from '../lib/puppet/motion.mjs'

const rigs = JSON.parse(readFileSync(new URL('../lib/puppet/rigs.json', import.meta.url)))
const fixed = () => 0.5

test('an eye movement leads head rotation and excites secondary motion without changing the gesture', () => {
  for (const model of Object.values(rigs)) {
    const pose = createMotion(fixed), center = createMotion(fixed)
    for (let i = 0; i < 3; i++) {
      stepMotion(pose, 1/30, { x: 1, y: -1, model }, fixed)
      stepMotion(center, 1/30, { model }, fixed)
    }
    assert.ok(pose.lookX > 0.8 && pose.headLookX > 0.2 && pose.headLookX < 0.35)
    assert.ok(pose.lookY < pose.headLookY && pose.headLookY < 0)
    const head = boneMatrices(model, pose).head
    assert.ok(Math.abs(head[1] - Math.sin(pose.headLookX * 0.016)) < 1e-6)
    assert.ok(pose.hair > center.hair)
    for (const side of ['left', 'right']) assert.equal(pose[side + 'WristX'], center[side + 'WristX'])
    if (model.bones.braid?.physics) assert.notEqual(pose['secondary:braid'], center['secondary:braid'])
  }
})

test('composed gazes remain deterministic at different frame rates and settle after interruption', () => {
  const run = fps => {
    const pose = createMotion(fixed)
    for (const x of [1, -0.5, 2, -1]) {
      for (let i = 0; i < fps / 5; i++) stepMotion(pose, 1/fps, { x, y: -x }, fixed)
    }
    return pose
  }
  const pose = run(30), slow = run(120)
  for (const key of ['lookX', 'lookY', 'headLookX', 'headLookY']) {
    assert.ok(Math.abs(pose[key] - slow[key]) < 1e-10)
    assert.ok(Math.abs(pose[key]) <= 1)
  }
  for (let i = 0; i < 60; i++) stepMotion(pose, 1/30, { x: NaN, y: Infinity }, fixed)
  assert.ok(Math.abs(pose.headLookX) < 0.001 && Math.abs(pose.headLookY) < 0.001)
})

test('both blink speeds fully close at 30 fps and preserve duration across a mood change', () => {
  for (const mood of ['tired', 'neutral']) {
    const pose = createMotion(fixed)
    pose.blinkAt = 0
    stepMotion(pose, 1/30, { mood }, fixed)
    const duration = pose.blinkDuration
    const values = []
    for (let i = 0; i < 12; i++) {
      stepMotion(pose, 1/30, { mood: mood === 'tired' ? 'focused' : 'tired' }, fixed)
      values.push(pose.eyeOpen)
      assert.equal(duration, pose.blinkDuration)
    }
    assert.equal(Math.min(...values), 0)
    assert.equal(values.at(-1), 1)
  }
})
