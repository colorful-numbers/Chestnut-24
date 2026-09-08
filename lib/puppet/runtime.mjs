import { createMotion, moodFromExpression, smooth, stepMotion } from './motion.mjs'
import { drawPuppet } from './draw.mjs'

const TRANSITION_SECONDS = 0.42
const LOAD_TIMEOUT_MS = 12000

export function createPuppetRuntime(canvas, { characterId, resolve, input, onReady, onError }) {
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Character motion unavailable: puppet/canvas — a 2D context could not be created')
  const buffer = document.createElement('canvas')
  const bufferCtx = buffer.getContext('2d')
  if (!bufferCtx) throw new Error('Character motion unavailable: puppet/compositor — a blend context could not be created')
  const motion = createMotion()
  let current = null, previous = null, mix = 1, frame = 0, lastTime = 0
  let disposed = false, sequence = 0, visible = true, requested = '', cancelLoad = null, painted = false
  let pointer = { x: 0, y: 0 }, bounds = null
  const cache = new Map()
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
  const frameInterval = 1000/30

  const resize = () => {
    bounds = canvas.getBoundingClientRect()
    // Both backing stores stay below 1.6 megapixels, including on Retina phones.
    const scale = Math.min(dpr, 1536/Math.max(bounds.height,1), 1024/Math.max(bounds.width,1))
    canvas.width = buffer.width = Math.max(1, Math.round(bounds.width*scale))
    canvas.height = buffer.height = Math.max(1, Math.round(bounds.height*scale))
  }

  const render = (asset, opacity) => {
    if (asset.snapshot) {
      ctx.globalAlpha = opacity
      ctx.drawImage(asset.snapshot,0,0,canvas.width,canvas.height)
      return
    }
    bufferCtx.setTransform(1,0,0,1,0,0)
    bufferCtx.clearRect(0,0,buffer.width,buffer.height)
    const scale = Math.min(buffer.width/asset.rig.size[0], buffer.height/asset.rig.size[1])
    bufferCtx.setTransform(scale,0,0,scale,(buffer.width-asset.rig.size[0]*scale)/2,
      buffer.height-asset.rig.size[1]*scale)
    drawPuppet(bufferCtx,asset.image,asset.rig,motion,characterId)
    ctx.globalAlpha = opacity
    ctx.drawImage(buffer,0,0)
  }

  const draw = (now) => {
    frame = 0
    if (disposed || document.hidden || !visible) return
    frame = window.requestAnimationFrame(draw)
    if (!current || (lastTime && now-lastTime < frameInterval-1)) return
    const dt = lastTime ? Math.min((now-lastTime)/1000,0.05) : 1/30
    lastTime = now
    stepMotion(motion,dt,{ ...pointer, speaking: input().speaking, mood: moodFromExpression(current.rig.expression) })
    mix = Math.min(1,mix+dt/TRANSITION_SECONDS)
    ctx.clearRect(0,0,canvas.width,canvas.height)
    // Add premultiplied groups, not translucent individual parts. Skin stays
    // opaque through a dissolve and eyelashes never double-darken the face.
    ctx.globalCompositeOperation = 'source-over'
    if (previous && mix < 1) {
      render(previous,1-smooth(mix))
      ctx.globalCompositeOperation = 'lighter'
      render(current,smooth(mix))
    } else {
      previous = null
      render(current,1)
    }
    ctx.globalAlpha = 1
    ctx.globalCompositeOperation = 'source-over'
    if (!painted) { painted = true; onReady() }
  }

  const wake = () => {
    if (frame) window.cancelAnimationFrame(frame)
    frame = 0
    lastTime = 0
    if (!disposed && !document.hidden && visible && current) frame = window.requestAnimationFrame(draw)
  }

  const setExpression = (src) => {
    if (disposed || requested === src) return
    requested = src
    const revision = ++sequence
    cancelLoad?.()
    cancelLoad = null
    const rig = resolve(characterId,src)
    if (!rig) { onError(new Error('Character motion unavailable: puppet/expression — no measured rig exists for this portrait')); return }
    const activate = (image) => {
      if (disposed || revision !== sequence) return
      if (previous && mix < 1) {
        const snapshot = document.createElement('canvas')
        snapshot.width = canvas.width
        snapshot.height = canvas.height
        snapshot.getContext('2d').drawImage(canvas,0,0)
        previous = { snapshot }
      } else previous = current
      current = { image, rig }
      mix = previous ? 0 : 1
      cache.delete(src)
      cache.set(src,image)
      // Keep at most the current and previous decoded expressions.
      while (cache.size > 2) cache.delete(cache.keys().next().value)
      canvas.dataset.expression = rig.expression
      canvas.dataset.parts = String(Object.keys(rig.parts).length)
      wake()
    }
    if (cache.has(src)) { activate(cache.get(src)); return }
    const image = new Image()
    image.decoding = 'async'
    const cleanup = () => { window.clearTimeout(timer); image.onload = null; image.onerror = null }
    const fail = () => {
      cleanup()
      if (!disposed && revision === sequence) {
        onError(new Error(`Character motion unavailable: puppet/texture — ${rig.atlas} failed to load within ${LOAD_TIMEOUT_MS}ms`))
      }
    }
    const timer = window.setTimeout(fail,LOAD_TIMEOUT_MS)
    cancelLoad = cleanup
    image.onerror = fail
    image.onload = () => { cleanup(); activate(image) }
    image.src = rig.atlas
  }

  const pointerMove = (event) => {
    if (event.pointerType === 'touch' || !bounds) return
    pointer = {
      x: (event.clientX-bounds.left-bounds.width/2)/Math.max(bounds.width/2,1),
      y: (event.clientY-bounds.top-bounds.height*0.3)/Math.max(bounds.height/2,1),
    }
  }
  const recenter = () => { pointer = {x:0,y:0} }
  const visibilityChange = () => { recenter(); wake() }
  const resizeObserver = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null
  const intersection = typeof IntersectionObserver !== 'undefined'
    ? new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; wake() }) : null
  resize()
  resizeObserver?.observe(canvas)
  intersection?.observe(canvas)
  window.addEventListener('resize',resize)
  window.addEventListener('pointermove',pointerMove,{passive:true})
  window.addEventListener('blur',recenter)
  document.addEventListener('pointerleave',recenter)
  document.addEventListener('visibilitychange',visibilityChange)

  return {
    setExpression,
    dispose() {
      disposed = true
      sequence += 1
      cancelLoad?.()
      if (frame) window.cancelAnimationFrame(frame)
      resizeObserver?.disconnect()
      intersection?.disconnect()
      window.removeEventListener('resize',resize)
      window.removeEventListener('pointermove',pointerMove)
      window.removeEventListener('blur',recenter)
      document.removeEventListener('pointerleave',recenter)
      document.removeEventListener('visibilitychange',visibilityChange)
      cache.clear()
      current = null
      previous = null
    },
  }
}
