import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { createPuppetRuntime } from '../lib/puppet/runtime.mjs'
import { MOODS } from '../lib/puppet/motion.mjs'

const rig = JSON.parse(fs.readFileSync(new URL('../lib/puppet/rigs.json',import.meta.url))).qi

function environment(t) {
  const originals = Object.fromEntries(['window','document','Image'].map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)]))
  const events = new Map(), frames = new Map(), timers = new Map(), images = []
  let counter = 0
  const addEventListener = (name,callback) => events.set(name,callback)
  const removeEventListener = (name) => events.delete(name)
  const context = () => new Proxy({}, {get: (target,key) => key in target ? target[key] : () => {}, set:(target,key,value) => {target[key]=value;return true}})
  const canvas = () => ({width:600,height:900,dataset:{},getContext:()=>context(),getBoundingClientRect:()=>({left:0,top:0,width:600,height:900})})
  globalThis.window = {
    devicePixelRatio:3, addEventListener, removeEventListener,
    requestAnimationFrame:callback=>{const id=++counter;frames.set(id,callback);return id},
    cancelAnimationFrame:id=>frames.delete(id),
    setTimeout:callback=>{const id=++counter;timers.set(id,callback);return id},
    clearTimeout:id=>timers.delete(id),
  }
  globalThis.document = {hidden:false,createElement:canvas,addEventListener,removeEventListener}
  globalThis.Image = class { constructor() {this.width=1536;this.height=2300;images.push(this)} }
  t.after(() => {
    for (const [key,descriptor] of Object.entries(originals)) {
      if (descriptor) Object.defineProperty(globalThis,key,descriptor)
      else delete globalThis[key]
    }
  })
  const paint = (time=100) => { const pending=[...frames.values()]; frames.clear(); pending.forEach(callback=>callback(time)) }
  return {events,frames,timers,images,canvas,paint}
}

test('expressions retain a single texture, including changes before loading; readiness waits for painted pixels',t=>{
  const env = environment(t)
  const canvas=env.canvas(), errors=[]
  let ready=0
  const runtime=createPuppetRuntime(canvas,{
    characterId:'qi',resolve:(_,src)=>({...rig,expression:src,atlas:`/${src}.webp`}),
    input:()=>({}),onReady:()=>ready++,onError:error=>errors.push(error),
  })
  runtime.setExpression('neutral')
  const stale=env.images[0].onload
  runtime.setExpression('uncertain')
  assert.equal(env.images.length,1)
  stale()
  assert.equal(canvas.dataset.expression,'uncertain')
  assert.equal(ready,0)
  env.paint()
  assert.equal(ready,1)
  runtime.setExpression('focused')
  assert.equal(env.images.length,1)
  env.paint(140)
  runtime.setExpression('happy')
  assert.equal(env.images.length,1)
  env.paint(180)
  assert.equal(canvas.dataset.expression,'happy')
  assert.equal(ready,1)
  runtime.dispose()
  assert.equal(env.frames.size,0)
  assert.equal(env.events.size,0)
  assert.equal(env.timers.size,0)
  assert.deepEqual(errors,[])
})

test('hidden documents stop scheduling frames and resume without replaying hidden time',t=>{
  const env=environment(t)
  const runtime=createPuppetRuntime(env.canvas(),{
    characterId:'qi',resolve:()=>({...rig,expression:'neutral',atlas:'/neutral.webp'}),
    input:()=>({}),onReady:()=>{},onError:()=>assert.fail('Unexpected texture failure'),
  })
  runtime.setExpression('neutral'); env.images[0].onload(); env.paint()
  document.hidden=true; env.events.get('visibilitychange')()
  assert.equal(env.frames.size,0)
  document.hidden=false; env.events.get('visibilitychange')()
  assert.equal(env.frames.size,1)
  env.paint(3600000)
  runtime.dispose()
  assert.equal(env.frames.size,0)
})

test('failed and timed-out textures report a recoverable fallback without starting animation',t=>{
  const env=environment(t), errors=[]
  const runtime=createPuppetRuntime(env.canvas(),{
    characterId:'qi',resolve:(_,src)=>({...rig,expression:src,atlas:`/${src}.webp`}),
    input:()=>({}),onReady:()=>assert.fail('A failed texture must never be ready'),onError:error=>errors.push(error.message),
  })
  runtime.setExpression('neutral'); env.images[0].onerror()
  assert.equal(errors.length,1)
  assert.ok(errors.every(message=>message.includes('puppet/texture')))
  assert.equal(env.frames.size,0)
  runtime.dispose()
})

test('disposing during loading ignores late success and clears the deadline',t=>{
  const env=environment(t)
  const runtime=createPuppetRuntime(env.canvas(),{characterId:'qi',resolve:()=>rig,input:()=>({}),onReady:()=>assert.fail('Disposed'),onError:()=>assert.fail('Disposed')})
  runtime.setExpression('neutral')
  const late=env.images[0].onload
  runtime.dispose();late()
  assert.equal(env.frames.size,0);assert.equal(env.timers.size,0)
})

test('the texture deadline reports failure without scheduling animation',t=>{
  const env=environment(t),errors=[]
  const runtime=createPuppetRuntime(env.canvas(),{characterId:'qi',resolve:()=>rig,input:()=>({}),onReady:()=>assert.fail('Timed out'),onError:e=>errors.push(e.message)})
  runtime.setExpression('neutral');[...env.timers.values()][0]()
  assert.equal(errors.length,1);assert.equal(env.frames.size,0);runtime.dispose()
})

test('sample slow playback and pause retain intermediate poses across interrupted emotion changes',t=>{
  const env=environment(t), poses=[]
  const controls={playbackRate:0.1,followPointer:false}
  const runtime=createPuppetRuntime(env.canvas(),{
    characterId:'qi',resolve:()=>rig,input:()=>controls,onReady:()=>{},
    onError:error=>assert.fail(error.message),onFrame:frame=>poses.push(frame),
  })
  runtime.setExpression('happy');env.images[0].onload();env.paint(100)
  assert.ok(poses.at(-1).pose.smile>0 && poses.at(-1).pose.smile<0.1)
  assert.ok(poses.at(-1).pose.time<0.004)
  assert.ok(poses.at(-1).pose.leftWristY<MOODS.neutral.leftWristY && poses.at(-1).pose.leftWristY>MOODS.happy.leftWristY)
  controls.paused=true
  const frozen=poses.at(-1).pose
  runtime.setExpression('tired');env.paint(150);env.paint(200)
  assert.equal(poses.at(-1).mood,'tired')
  assert.deepEqual(poses.at(-1).pose,frozen,'pause freezes blink, hair, face, hands and speech together')
  controls.paused=false;env.paint(250)
  assert.ok(poses.at(-1).pose.smile<frozen.smile)
  assert.ok(poses.at(-1).pose.smile>-0.5,'resume must interpolate from the frozen pose')
  assert.ok(poses.at(-1).pose.leftWristY<frozen.leftWristY && poses.at(-1).pose.leftWristY>MOODS.tired.leftWristY)
  assert.equal(env.images.length,1,'interruption must never fetch replacement art')
  controls.playbackRate=1
  for(let i=0;i<90;i++)env.paint(300+i*40)
  assert.ok(Math.abs(poses.at(-1).pose.smile+0.5)<0.001)
  for(const key of ['leftWristY','rightWristX','leftIndexCurl','rightIndexCurl'])assert.ok(Math.abs(poses.at(-1).pose[key]-MOODS.tired[key])<0.001)
  runtime.dispose()
})

test('pointer coordinates use current canvas bounds without overriding the emotion hand pose',t=>{
  const env=environment(t), canvas=env.canvas(), poses=[]
  let bounds={left:30,top:20,width:600,height:900}
  canvas.getBoundingClientRect=()=>bounds
  const controls={}
  const runtime=createPuppetRuntime(canvas,{characterId:'qi',resolve:()=>rig,input:()=>controls,
    onReady:()=>{},onError:error=>assert.fail(error.message),onFrame:value=>poses.push(value.pose)})
  runtime.setExpression('uncertain');env.images[0].onload()
  const center=rig.parts['eye-0'].pivot.map((value,i)=>(value+rig.parts['eye-1'].pivot[i])/2)
  const point=()=>({pointerType:'mouse',clientX:bounds.left+(center[0]+rig.size[0]*0.21)*bounds.width/rig.size[0],
    clientY:bounds.top+(center[1]-rig.size[1]*0.13)*bounds.height/rig.size[1]})
  env.events.get('pointermove')(point())
  for(let i=0;i<60;i++)env.paint(100+i*40)
  assert.ok(Math.abs(poses.at(-1).lookX-0.5)<0.001)
  assert.ok(Math.abs(poses.at(-1).lookY+0.5)<0.001)
  for(const key of ['leftWristY','rightWristX','leftIndexCurl','rightIndexCurl'])assert.ok(Math.abs(poses.at(-1)[key]-MOODS.uncertain[key])<0.001)
  bounds={left:-250,top:-100,width:1200,height:1800}
  env.events.get('pointermove')(point())
  for(let i=0;i<60;i++)env.paint(2500+i*40)
  assert.ok(Math.abs(poses.at(-1).lookX-0.5)<0.001,'zoom must not use stale coordinates')
  for(const key of ['leftWristY','rightWristX','leftIndexCurl','rightIndexCurl'])assert.ok(Math.abs(poses.at(-1)[key]-MOODS.uncertain[key])<0.001)
  env.events.get('pointerleave')()
  for(let i=0;i<60;i++)env.paint(5000+i*40)
  assert.ok(Math.abs(poses.at(-1).lookX)<0.001)
  for(const key of ['leftWristY','rightWristX','leftIndexCurl','rightIndexCurl'])assert.ok(Math.abs(poses.at(-1)[key]-MOODS.uncertain[key])<0.001)
  runtime.dispose()
})

test('a directed shot ignores the pointer and a paused shot redraws only after resize or target changes', t => {
  const env = environment(t), frames = [], canvas = env.canvas()
  const controls = { gazeAt: { x: -0.65, y: 0.2 } }
  const runtime = createPuppetRuntime(canvas, {
    characterId: 'qi', resolve: () => rig, input: () => controls,
    onReady: () => {}, onError: error => assert.fail(error.message),
    onFrame: frame => frames.push(frame),
  })
  runtime.setExpression('neutral')
  env.images[0].onload()
  env.events.get('pointermove')({ pointerType: 'mouse', clientX: 600, clientY: 0 })
  for (let i = 0; i < 30; i++) env.paint(100 + i*40)
  const last = frames.at(-1)
  assert.ok(Math.abs(last.pose.lookX + 0.65) < 0.001)
  assert.ok(Math.abs(last.pose.lookY - 0.2) < 0.001)
  controls.paused = true
  env.paint(1300)
  env.paint(1340)
  assert.equal(frames.at(-1), last)
  env.events.get('resize')()
  assert.equal(frames.at(-1), last, 'unchanged dimensions must retain the bitmap')
  canvas.getBoundingClientRect = () => ({ left: 0, top: 0, width: 300, height: 450 })
  env.events.get('resize')()
  assert.notEqual(frames.at(-1), last, 'a resize must repaint before the next animation tick')
  env.paint(1380)
  assert.notEqual(frames.at(-1), last)
  assert.deepEqual(frames.at(-1).pose, last.pose)
  controls.paused = false
  env.paint(1420)
  assert.ok(frames.at(-1).pose.time > last.pose.time)
  runtime.dispose()
})
