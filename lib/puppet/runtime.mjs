import { createMotion, moodFromExpression, stepMotion } from './motion.mjs'
import { drawPuppet } from './draw.mjs'

const LOAD_TIMEOUT_MS = 12000

// One model, one decoded texture and one motion state for this character's life.
// setExpression only changes parameter targets; it never requests another image.
export function createPuppetRuntime(canvas, { characterId, resolve, input, onReady, onError, onFrame }) {
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Character motion unavailable: puppet/canvas — a 2D context could not be created')
  const motion = createMotion()
  let model, texture, frame = 0, lastTime = 0, timer, disposed = false, visible = true, painted = false
  let mood = 'neutral', pointer = {x:0,y:0}, bounds, dirty = true
  const paint = () => {
    ctx.setTransform(1,0,0,1,0,0)
    ctx.clearRect(0,0,canvas.width,canvas.height)
    const scale=Math.min(canvas.width/model.size[0],canvas.height/model.size[1])
    ctx.setTransform(scale,0,0,scale,(canvas.width-model.size[0]*scale)/2,canvas.height-model.size[1]*scale)
    drawPuppet(ctx,texture,model,motion)
    dirty = false
    if (!painted) { painted=true; onReady() }
    onFrame?.({mood,pose:{...motion}})
  }
  const resize = () => {
    if (disposed) return
    bounds = canvas.getBoundingClientRect()
    const scale = Math.min(window.devicePixelRatio || 1,1.5,1536/Math.max(bounds.height,1),1024/Math.max(bounds.width,1))
    const width = Math.max(1,Math.round(bounds.width*scale))
    const height = Math.max(1,Math.round(bounds.height*scale))
    // Setting even an unchanged dimension clears the canvas. Repaint the same
    // pose synchronously on a real resize so a paused shot never flashes blank.
    if (width === canvas.width && height === canvas.height) return
    canvas.width = width
    canvas.height = height
    dirty = true
    if (painted && !document.hidden && visible) paint()
  }
  const draw = now => {
    frame = 0
    if (disposed || document.hidden || !visible) return
    frame = window.requestAnimationFrame(draw)
    if (!texture || (lastTime && now-lastTime<32)) return
    const dt = lastTime ? Math.min((now-lastTime)/1000,0.05) : 1/30
    lastTime=now
    const controls = input()
    // A paused frame is a retained bitmap until resize or a new target.
    if (controls.paused && !dirty) return
    const rate = Number.isFinite(controls.playbackRate) ? Math.max(0.1,Math.min(1,controls.playbackRate)) : 1
    if (!controls.paused) stepMotion(motion,dt*rate,{
      ...(controls.gazeAt || (controls.followPointer === false ? {x:0,y:0} : pointer)), speaking:controls.speaking,handYaw:controls.handYaw,mood,model,
    })
    paint()
  }
  const wake = () => {
    if (frame) window.cancelAnimationFrame(frame)
    frame=0;lastTime=0
    if (!disposed && !document.hidden && visible && texture) frame=window.requestAnimationFrame(draw)
  }
  const setExpression = src => {
    if (disposed) return
    mood=moodFromExpression(src)
    dirty = true
    canvas.dataset.expression=mood
    if (model) return
    model=resolve(characterId,src)
    if (!model) { onError(new Error('Character motion unavailable: puppet/model — no unified model exists for this character')); return }
    const image=new Image()
    image.decoding='async'
    const cleanup=()=>{window.clearTimeout(timer);image.onload=null;image.onerror=null}
    const fail=()=>{cleanup();if (!disposed) onError(new Error(`Character motion unavailable: puppet/texture — ${model.atlas} failed to load within ${LOAD_TIMEOUT_MS}ms`))}
    timer=window.setTimeout(fail,LOAD_TIMEOUT_MS)
    image.onerror=fail
    image.onload=()=>{
      cleanup()
      if (disposed) return
      texture=image
      canvas.dataset.model=model.id
      canvas.dataset.texture=model.atlas
      canvas.dataset.parts=String(model.drawOrder.length)
      canvas.dataset.bones=String(Object.keys(model.bones).length)
      wake()
    }
    image.src=model.atlas
  }
  const pointerMove=event=>{
    if (event.pointerType==='touch' || !model) return
    // Zoom and scrolling change the displayed face without resizing the canvas.
    bounds=canvas.getBoundingClientRect()
    const scale=Math.min(bounds.width/model.size[0],bounds.height/model.size[1])
    if (!scale) return
    const eyes=[model.parts['eye-0'],model.parts['eye-1']]
    const center=eyes.reduce((p,eye)=>[p[0]+eye.pivot[0]/2,p[1]+eye.pivot[1]/2],[0,0])
    const x=(event.clientX-bounds.left-(bounds.width-model.size[0]*scale)/2)/scale
    const y=(event.clientY-bounds.top-(bounds.height-model.size[1]*scale))/scale
    pointer={x:(x-center[0])/(model.size[0]*0.42),y:(y-center[1])/(model.size[1]*0.26)}
  }
  const recenter=()=>{pointer={x:0,y:0}}
  const visibilityChange=()=>{recenter();wake()}
  const observer=typeof ResizeObserver!=='undefined' ? new ResizeObserver(resize) : null
  const intersection=typeof IntersectionObserver!=='undefined' ? new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;wake()}) : null
  resize();observer?.observe(canvas);intersection?.observe(canvas)
  window.addEventListener('resize',resize)
  window.addEventListener('pointermove',pointerMove,{passive:true})
  window.addEventListener('blur',recenter)
  document.addEventListener('pointerleave',recenter)
  document.addEventListener('visibilitychange',visibilityChange)
  return {setExpression,dispose(){
    disposed=true;window.clearTimeout(timer)
    if (frame) window.cancelAnimationFrame(frame)
    observer?.disconnect();intersection?.disconnect()
    window.removeEventListener('resize',resize)
    window.removeEventListener('pointermove',pointerMove)
    window.removeEventListener('blur',recenter)
    document.removeEventListener('pointerleave',recenter)
    document.removeEventListener('visibilitychange',visibilityChange)
    texture=null
  }}
}
