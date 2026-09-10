import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { createMotion, MOODS, moodFromExpression, stepMotion } from '../lib/puppet/motion.mjs'

import { boneMatrices, bindVertex } from '../lib/puppet/bind.mjs'

const rigs = JSON.parse(fs.readFileSync(new URL('../lib/puppet/rigs.json', import.meta.url)))
const root = new URL('../public/characters/',import.meta.url)

test('both unified models contain separate art, valid meshes, bindings and editable masters', () => {
  for (const [character,model] of Object.entries(rigs)) {
    assert.equal(model.version,2)
    const file=fs.readFileSync(new URL(`models/${character}/texture.webp`,root))
    assert.equal(file.toString('ascii',8,12),'WEBP')
    assert.ok(fs.statSync(new URL(`../public/source/live2d/${character}/${character}.ora`,import.meta.url)).size>10000)
    for (const name of ['head','shirt','skirt','hair-back-left','hair-back-right','sleeve-left','sleeve-right','hand-right','eye-0','eye-1','lash-0','lash-1','brow-0','brow-1','mouth']) assert.ok(model.parts[name],name)
    assert.equal(new Set(model.drawOrder).size,Object.keys(model.parts).length)
    for (const [name,part] of Object.entries(model.parts)) {
      assert.ok(fs.existsSync(new URL(`models/${character}/${part.src}`,root)))
      const [x,y,w,h]=part.bounds
      assert.ok(x>=0 && y>=0 && w>0 && h>0 && x+w<=model.size[0] && y+h<=model.size[1],name)
      assert.equal(part.mesh.vertices.length,part.mesh.weights.length)
      for (const weights of part.mesh.weights) {
        assert.ok(Math.abs(weights.reduce((n,[bone,weight])=>{assert.ok(model.bones[bone]);return n+weight},0)-1)<0.0001)
      }
      for (const tri of part.mesh.triangles) for (const i of tri) assert.ok(part.mesh.vertices[i])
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

test('the same bound facial vertices deform for emotions and a blink without replacement art', () => {
  for (const model of Object.values(rigs)) {
    const neutral=createMotion(()=>0.5), mood=createMotion(()=>0.5)
    const part=model.parts['eye-0'], point=part.mesh.vertices[0], weights=part.mesh.weights[0]
    const initial=bindVertex(point,weights,boneMatrices(model,neutral),part,neutral)
    for (let i=0;i<90;i++) stepMotion(mood,1/60,{mood:'happy'})
    const changed=bindVertex(point,weights,boneMatrices(model,mood),part,mood)
    assert.notDeepEqual(changed,initial)
    neutral.eyeOpen=0
    const shut=bindVertex(point,weights,boneMatrices(model,neutral),part,neutral)
    assert.ok(Math.abs(shut[1]-(part.pivot[1]+(point[0]-part.pivot[0])*(part.slope || 0)))<1)
    assert.notDeepEqual(shut,initial)
    const skirt=model.parts.skirt
    assert.deepEqual(bindVertex([512,1536],[['root',1]],boneMatrices(model,mood),skirt,mood),[512,1536])
  }
})

test('Artifact101 irises track independently inside blinking apertures and hand joints change the silhouette',()=>{
  const model=rigs.artifact101, left=createMotion(()=>0.5), right=createMotion(()=>0.5)
  for(let i=0;i<120;i++) {
    stepMotion(left,1/60,{x:-1,y:-1,handX:-1,handY:-1},()=>0.5)
    stepMotion(right,1/60,{x:1,y:1,handX:1,handY:1},()=>0.5)
  }
  assert.equal(model.drawOrder.length,27)
  for(let i=0;i<2;i++) {
    const iris=model.parts[`iris-${i}`], eye=model.parts[iris.clipTo]
    assert.ok(eye.aperture.length>=8)
    const relative=state=>{
      const matrices=boneMatrices(model,state)
      const pupil=bindVertex(iris.pivot,[[iris.bone,1]],matrices,iris,state)
      const lid=bindVertex(eye.pivot,[[eye.bone,1]],matrices,eye,state)
      return pupil.map((value,i)=>value-lid[i])
    }
    assert.ok(relative(right)[0]-relative(left)[0]>19,'pupils must move relative to the eye, not just rotate with the head')
    assert.ok(relative(right)[1]-relative(left)[1]>9)
    right.eyeOpen=0
    const closed=relative(right)
    assert.ok(Math.abs(closed[1])<0.5,'blink must close both the iris and its aperture')
    right.eyeOpen=1
  }
  const hand=model.parts['hand-right']
  assert.equal(hand.bone,'wrist-right')
  assert.ok(hand.mesh.weights.some(weights=>weights.some(([bone])=>bone==='index-right')))
  assert.ok(hand.mesh.weights.some(weights=>weights.some(([bone])=>bone==='fingers-right')))
  const vertex=hand.mesh.vertices.reduce((best,point,i)=>
    Math.hypot(point[0]-697,point[1]-545)<Math.hypot(hand.mesh.vertices[best][0]-697,hand.mesh.vertices[best][1]-545) ? i : best,0)
  const bound=state=>bindVertex(hand.mesh.vertices[vertex],hand.mesh.weights[vertex],boneMatrices(model,state),hand,state)
  assert.ok(Math.hypot(...bound(left).map((v,i)=>v-bound(right)[i]))>18,'raised hand must move across the authored overlap range')
})
