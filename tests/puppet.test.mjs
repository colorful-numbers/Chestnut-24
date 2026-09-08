import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { createMotion, deformPoint, MOODS, moodFromExpression, stepMotion } from '../lib/puppet/motion.mjs'

const rigs = JSON.parse(fs.readFileSync(new URL('../lib/puppet/rigs.json', import.meta.url)))
const root = new URL('../public/characters/',import.meta.url)

test('every approved expression has a texture and measured, bounded face and hair parts', () => {
  for (const [character, expressions] of Object.entries(rigs)) {
    const sources = fs.readdirSync(new URL(`${character}/`,root)).filter(name => name.startsWith('expression-'))
    assert.equal(Object.keys(expressions).length,sources.length)
    for (const [expression, rig] of Object.entries(expressions)) {
      const file = fs.readFileSync(new URL(`rigs/${character}/${expression}.webp`,root))
      assert.equal(file.toString('ascii',8,12),'WEBP')
      assert.ok(file.length > 1000)
      for (const name of ['body','hair-left','hair-right','mouth']) assert.ok(rig.parts[name])
      if (expression !== 'happy') {
        for (const name of ['eye-0','eye-1','lid-0','lid-1']) assert.ok(rig.parts[name])
      }
      for (const [name, part] of Object.entries(rig.parts)) {
        const [x,y,w,h] = part.bounds
        assert.ok(x>=0 && y>=0 && w>0 && h>0 && x+w<=rig.size[0] && y+h<=rig.size[1], `${character}/${expression}/${name} bounds`)
        assert.ok(part.atlas.every(Number.isFinite))
      }
    }
  }
})

test('expressions translate into authored moods without matching directory names', () => {
  assert.equal(moodFromExpression('/characters/qi/expression-uncertain.png'),'uncertain')
  assert.equal(moodFromExpression('expression-sincerely.png'),'open')
  assert.equal(moodFromExpression('expression-indifference.png'),'reserved')
  assert.equal(moodFromExpression('/happy/unknown.png'),'neutral')
  assert.equal(moodFromExpression(null),'neutral')
})

test('natural blinks fully close, reopen, and leave several seconds between blinks', () => {
  const state = createMotion(() => 0.5)
  let closed = 0, cycles = 0, wasClosed = false
  for (let frame = 0; frame < 1800; frame += 1) {
    stepMotion(state,1/120,{},() => 0.5)
    assert.ok(state.eyeOpen>=0 && state.eyeOpen<=1)
    const isClosed = state.eyeOpen<0.1
    if (isClosed) closed += 1
    if (isClosed && !wasClosed) cycles += 1
    wasClosed = isClosed
  }
  assert.ok(cycles>=2 && cycles<=4)
  assert.ok(closed>0 && closed<120)
  for (let i = 0; i < 48; i += 1) stepMotion(state,1/120,{},() => 0.5)
  assert.equal(state.eyeOpen,1)
})

test('hair lags a pointer impulse and remains bounded even after a suspended frame', () => {
  const state = createMotion(() => 0.5)
  stepMotion(state,1/60,{x:1})
  assert.ok(state.hair<0.1)
  for (let i = 0; i < 600; i += 1) stepMotion(state,1/60,{x:Math.sin(i/10)})
  stepMotion(state,3600,{x:1})
  assert.ok(Object.values(state).every(Number.isFinite))
  assert.ok(Math.abs(state.hair)<20)
  assert.ok(state.time<11)
})

test('emotion transitions ease the existing pose and speech settles when typing ends', () => {
  const state = createMotion(() => 0.5)
  stepMotion(state,1/60,{mood:'tired',speaking:true})
  assert.ok(state.tilt>0 && state.tilt<MOODS.tired.tilt)
  for (let i = 0; i < 180; i += 1) stepMotion(state,1/60,{mood:'tired',speaking:true})
  assert.ok(Math.abs(state.tilt-MOODS.tired.tilt)<0.0001)
  assert.ok(state.mouth>0)
  const time = state.time
  stepMotion(state,1/60,{mood:'happy'})
  assert.ok(state.tilt>MOODS.happy.tilt)
  assert.ok(state.time>time)
  for (let i = 0; i < 60; i += 1) stepMotion(state,1/60,{mood:'happy'})
  assert.ok(state.mouth<0.0001)
})

test('mesh deformation leaves the feet planted and keeps the neck continuous', () => {
  const state = createMotion(() => 0.5)
  for (let i = 0; i < 90; i += 1) stepMotion(state,1/60,{x:1,mood:'happy'})
  const rig = rigs.qi.neutral
  assert.deepEqual(deformPoint(512,1536,rig,state),[512,1536])
  const a = deformPoint(512,rig.neck[1]-0.001,rig,state)
  const b = deformPoint(512,rig.neck[1]+0.001,rig,state)
  assert.ok(Math.hypot(a[0]-b[0],a[1]-b[1])<0.01)
})
