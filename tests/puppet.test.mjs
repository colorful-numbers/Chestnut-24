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

test('Artifact101 irises track independently inside blinking apertures',()=>{
  const model=rigs.artifact101, left=createMotion(()=>0.5), right=createMotion(()=>0.5)
  for(let i=0;i<120;i++) {
    stepMotion(left,1/60,{x:-1,y:-1},()=>0.5)
    stepMotion(right,1/60,{x:1,y:1},()=>0.5)
  }
  for(const side of ['left','right'])for(const view of ['front','back','side'])
    assert.ok(Object.values(model.parts).some(part=>part.armSide===side && part.handView===view))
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
})

const handKeys=['leftWristX','leftWristY','rightWristX','rightWristY','leftIndexCurl','rightIndexCurl','leftPinkyCurl','rightPinkyCurl']
const apply=(m,p)=>[m[0]*p[0]+m[2]*p[1]+m[4],m[1]*p[0]+m[3]*p[1]+m[5]]

test('both arms reach reference wrist landmarks and each finger articulates independently',()=>{
  const model=rigs.artifact101
  for(const mood of Object.keys(MOODS)) {
    const state={...createMotion(()=>0.5),...MOODS[mood],time:0}
    const matrices=boneMatrices(model,state)
    for(const side of ['left','right']) {
      const wrist=model.bones[`wrist-${side}`]
      const actual=apply(matrices[`wrist-${side}`],wrist.pivot)
      assert.ok(Math.hypot(actual[0]-state[`${side}WristX`],actual[1]-state[`${side}WristY`])<0.001)
      const forearm=model.bones[`arm-${side}`]
      assert.ok(Math.hypot(...apply(matrices[`arm-${side}`],forearm.tip).map((v,i)=>v-actual[i]))<0.001,'wrist and forearm must share an attachment')
    }
  }
  // Happy uses the actual source hands with index/pinky extended, middle/ring curled.
  for(const side of ['left','right']) {
    assert.equal(MOODS.happy[`${side}IndexCurl`],0)
    assert.equal(MOODS.happy[`${side}PinkyCurl`],0)
    assert.equal(MOODS.happy[`${side}MiddleCurl`],1)
    for(const finger of ['thumb','index','middle','ring','pinky']) {
      const part=model.parts[`${finger}-${side}`]
      assert.equal(part.kind,'finger')
      const initial={...createMotion(()=>0.5),...MOODS.happy,time:0}
      const changed={...initial,[`${side}${finger[0].toUpperCase()+finger.slice(1)}Curl`]:0.5}
      const a=boneMatrices(model,initial),b=boneMatrices(model,changed)
      const tip=part.joints.at(-1),bone=part.fingerBones.at(-1)
      assert.ok(Math.hypot(...apply(a[bone],tip).map((v,i)=>v-apply(b[bone],tip)[i]))>5,`${finger}: fingertip must bend`)
      assert.deepEqual(a[`wrist-${side}`],b[`wrist-${side}`],'finger motion must not move the palm')
      const other=side==='left' ? 'right' : 'left'
      assert.deepEqual(a[`index-${other}-2`],b[`index-${other}-2`],'hands need independent channels')
    }
  }
  assert.ok(MOODS.focused.leftWristX>MOODS.focused.leftElbowX+300)
  assert.ok(MOODS.focused.rightWristY<800)
  assert.ok(MOODS.uncertain.leftWristY>1350 && MOODS.uncertain.rightWristY>1350)
})

test('cloth and hair attachments use distinct damped springs driven by gesture motion',()=>{
  const model=rigs.artifact101,state=createMotion(()=>0.5)
  const names=['tie-knot','tie-tail','braid','braid-tie','braid-tip','ribbon-tail-left','sleeve-upper-left','sleeve-cuff-left']
  for(const name of names)assert.ok(model.bones[name].physics)
  for(let i=0;i<25;i++)stepMotion(state,1/60,{mood:'happy',model},()=>0.5)
  assert.ok(Math.abs(state['secondary:tie-tail'])>0.0001)
  assert.notEqual(state['secondary:tie-tail'],state['secondary:tie-knot'])
  assert.notEqual(state['secondary:sleeve-upper-left'],state['secondary:sleeve-cuff-left'])
  for(let i=0;i<1500;i++)stepMotion(state,1/60,{mood:i%120<60 ? 'happy' : 'tired',model},()=>0.5)
  assert.ok(Object.values(state).every(Number.isFinite))
  for(const name of names)assert.ok(Math.abs(state[`secondary:${name}`])<0.12)
})

test('hands interpolate between emotion targets independently of gaze and interrupted transitions',()=>{
  const left=createMotion(()=>0.5),right=createMotion(()=>0.5)
  for(const mood of ['happy','tired','uncertain','reserved']) {
    const start={...left}
    for(let i=0;i<20;i++) {
      stepMotion(left,1/60,{mood,x:-1,y:-1},()=>0.5)
      stepMotion(right,1/60,{mood,x:1,y:1},()=>0.5)
      for(const key of handKeys) {
        assert.equal(left[key],right[key])
        assert.ok(left[key]>=Math.min(start[key],MOODS[mood][key]) && left[key]<=Math.max(start[key],MOODS[mood][key]))
      }
    }
    assert.notEqual(left.leftWristY,MOODS[mood].leftWristY,'transition must not snap')
  }
})

test('opposing cheek/chin gestures take separate paths and land on the authored poses',()=>{
  for(const [from,to] of [['tired','focused'],['focused','tired'],['tired','reserved']]) {
    const state={...createMotion(()=>0.5),...MOODS[from]}
    for(let i=0;i<90;i++) {
      stepMotion(state,1/60,{mood:to},()=>0.5)
      assert.ok(Math.hypot(state.leftWristX-state.rightWristX,state.leftWristY-state.rightWristY)>170,
        `${from}->${to}: hands must not pass through one another`)
    }
    for(const key of handKeys)assert.ok(Math.abs(state[key]-MOODS[to][key])<0.001)
  }
})

test('painted hand views share projected finger joints and retain a separate forearm attachment',()=>{
  const model=rigs.artifact101
  for(const yaw of [-1,-0.75,-0.25,0,0.25,0.75,1]) {
    const state={...createMotion(()=>0.5),...MOODS.happy,leftHandYaw:yaw,rightHandYaw:yaw}
    const matrices=boneMatrices(model,state)
    for(const side of ['left','right']) {
      const views=Object.values(model.handViews[side])
      for(const finger of ['thumb','index','middle','ring','pinky']) {
        const tips=views.map(view=>view.fingers[finger]).filter(digit=>digit.bones.length)
          .map(digit=>apply(matrices[digit.bones[2]],digit.joints[3]))
        for(const tip of tips)assert.ok(Math.hypot(tip[0]-tips[0][0],tip[1]-tips[0][1])<0.001)
      }
      for(const view of views)assert.ok(Math.hypot(...apply(matrices[view.palm],view.wrist)
        .map((v,i)=>v-state[`${side}Wrist${i ? 'Y' : 'X'}`]))<0.001)
    }
    assert.ok(Object.values(matrices).flat().every(Number.isFinite))
  }
})

test('speech opens a separate mouth cavity; surprise dilates pupils; happy eyes form closed arches',()=>{
  const model=rigs.artifact101,neutral=createMotion(()=>0.5),state=createMotion(()=>0.5)
  for(let i=0;i<90;i++)stepMotion(state,1/60,{mood:'surprised'},()=>0.5)
  assert.ok(state.mouthOpen>0.9 && state.pupilScale>1.4 && state.irisScale>1.07)
  for(const name of ['pupil-0','pupil-1','mouth-cavity','upper-lip'])assert.ok(model.parts[name])
  const pupil=model.parts['pupil-0'],point=[pupil.pupilCenter[0]+5,pupil.pupilCenter[1]]
  const radius=s=>{
    const matrices=boneMatrices(model,s)
    const center=bindVertex(pupil.pupilCenter,[[pupil.bone,1]],matrices,pupil,s)
    return Math.hypot(...bindVertex(point,[[pupil.bone,1]],matrices,pupil,s).map((v,i)=>v-center[i]))
  }
  assert.ok(radius(state)>radius(neutral)*1.4)
  for(let i=0;i<120;i++)stepMotion(state,1/60,{mood:'happy'},()=>0.5)
  assert.ok(state.lid<0.001 && state.mouthOpen<0.001)
  const lash=model.parts['lash-0'],m=boneMatrices(model,state)
  const points=[-30,0,30].map(x=>{
    const rest=lash.restCurve.reduce((a,b)=>Math.abs(a[0]-lash.pivot[0]-x)<Math.abs(b[0]-lash.pivot[0]-x) ? a : b)
    return bindVertex(rest,[[lash.bone,1]],m,lash,state)
  })
  assert.ok(points[1][1]<(points[0][1]+points[2][1])/2,'happy lashes arch upward')
  for(let i=0;i<25;i++)stepMotion(state,1/60,{speaking:true},()=>0.5)
  assert.ok(state.mouthOpen>0.1)
})
