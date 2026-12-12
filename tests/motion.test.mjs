import test from 'node:test'
import assert from 'node:assert/strict'
import { settle, ramp, unit } from '../lib/motion.mjs'

const near = (a,b) => assert.ok(Math.abs(a-b) < 1e-10, a + ' differs from ' + b)

test('spring position and velocity agree across refresh rates', () => {
  const exact = settle(-.85,1.2,1,.25)
  for (const hz of [60,120,144]) {
    let step = {position:-.85,velocity:1.2}
    for (let i=0; i<hz/4; i++) step = settle(step.position,step.velocity,1,1/hz)
    near(exact.position,step.position)
    near(exact.velocity,step.velocity)
  }
})

test('retargeting preserves momentum before turning back and stops scheduling at rest', () => {
  const opening = settle(0,0,1,.055)
  const closing = settle(opening.position,opening.velocity,0,0)
  near(closing.position,opening.position)
  near(closing.velocity,opening.velocity)
  assert.ok(settle(closing.position,closing.velocity,0,.001).position > closing.position)
  assert.ok(settle(closing.position,closing.velocity,0,.18).velocity < 0)
  assert.deepEqual(settle(closing.position,closing.velocity,0,2),{position:0,velocity:0,done:true})
})

test('scrubbing clamps to the artwork and works in either direction', () => {
  assert.equal(unit(-1),0)
  assert.equal(unit(2),1)
  assert.equal(ramp(.1,.9,0),0)
  assert.equal(ramp(.9,.1,0),1)
  for (let i=0; i<=100; i++) {
    const t = i/100
    near(ramp(.1,.9,t) + ramp(.9,.1,t),1)
  }
})
