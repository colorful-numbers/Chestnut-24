// Standalone and Kaleidoscape controls both drive the same reversible composition.
const schema = JSON.parse(document.querySelector('#pin-controls').textContent)
const defaults = Object.fromEntries(Object.entries(schema).map(([key, spec]) => [key, spec.default]))
const slider = document.querySelector('input')
const play = document.querySelector('button')
const output = document.querySelector('output')
const motion = matchMedia('(prefers-reduced-motion: reduce)')
let options, palette, pointer, request, lastTime, running = false
let t = 0.54, speed = 0, target = null, viewport
const reduced = () => motion.matches || viewport?.reducedMotion
const visible = () => !document.hidden && viewport?.visible !== false
function configure(config) {
  options = { ...defaults }
  for (const [key, spec] of Object.entries(schema)) {
    const v = config?.[key]
    if (spec.type === 'range' && Number.isFinite(v)) options[key] = Math.min(spec.max, Math.max(spec.min, v))
    if (spec.type === 'text' && typeof v === 'string') options[key] = Array.from(v.trim()).slice(0, 8).join('') || spec.default
    if (spec.type === 'toggle' && typeof v === 'boolean') options[key] = v
  }
  const css = getComputedStyle(document.documentElement)
  palette = ['ink','paper','accent','sky'].map(key => css.getPropertyValue('--' + key).trim())
  draw()
}
function draw() {
  if (!options || !canvas.width || !canvas.height) return
  slider.value = String(Math.round(1000 * unit(t)))
  output.textContent = Math.round(t * 100) + '%'
  ctx.save()
  ctx.setTransform(scale, 0, 0, scale, 0, 0)
  ctx.clearRect(0, 0, w, h)
  paint(unit(t), palette, options)
  ctx.restore()
}
function resize() {
  const rect = canvas.getBoundingClientRect()
  if (!rect.width || !rect.height) return
  const ratio = Math.min(2, devicePixelRatio, 2048 / Math.max(rect.width,rect.height))
  canvas.width = Math.round(rect.width * ratio)
  canvas.height = Math.round(rect.height * ratio)
  scale = Math.min(canvas.width / 1000,canvas.height / 610)
  w = canvas.width / scale
  h = canvas.height / scale
  draw()
}
function schedule() {
  if (!request && visible() && (running || target !== null)) request = requestAnimationFrame(update)
}
function stop() {
  cancelAnimationFrame(request)
  request = lastTime = target = null
  speed = 0
  running = false
  play.textContent = reduced() ? '切换' : '播放'
  play.setAttribute('aria-label', reduced() ? '切换关键帧' : '播放动效')
}
function update(now) {
  request = null
  if (!visible()) return
  const dt = lastTime ? (now - lastTime) / 1000 : 0
  lastTime = now
  if (target !== null) {
    const next = settle(t, speed, target, dt, options.response || 13)
    t = unit(next.position)
    speed = next.velocity
    if (next.done) stop()
  } else if (running) {
    t = Math.min(1, t + dt / options.seconds)
    if (t === 1) stop()
  }
  draw()
  schedule()
}
function place(value) {
  stop()
  t = unit(value)
  draw()
}
function aim(value) {
  if (reduced()) return place(value)
  running = false
  target = value
  play.textContent = '暂停'
  play.setAttribute('aria-label','暂停动效')
  schedule()
}
play.onclick = () => {
  if (running || target !== null) return stop()
  if (reduced()) return place(t > .55 ? .15 : .9)
  if (options.response) return aim(t >= .5 ? 0 : 1)
  place(0)
  running = true
  play.textContent = '暂停'
  play.setAttribute('aria-label','暂停动效')
  schedule()
}
slider.oninput = () => place(Number(slider.value) / 1000)
const at = e => unit((e.clientX - canvas.getBoundingClientRect().left) / canvas.clientWidth)
canvas.onpointerdown = e => {
  if (!e.isPrimary || e.button !== 0) return
  pointer = { id:e.pointerId, x:e.clientX, time:e.timeStamp, v:0, moved:false }
  canvas.setPointerCapture(e.pointerId)
}
canvas.onpointermove = e => {
  if (e.pointerId !== pointer?.id) return
  if (!pointer.moved && Math.abs(e.clientX - pointer.x) < 4) return
  const dx = e.clientX - pointer.x
  const elapsed = Math.max(8, e.timeStamp - pointer.time)
  pointer = {id:e.pointerId,x:e.clientX,time:e.timeStamp,v:dx / canvas.clientWidth * 1000 / elapsed,moved:true}
  place(at(e))
}
canvas.onpointerup = e => {
  if (pointer?.id !== e.pointerId) return
  if (options.response) {
    if (pointer.moved) speed = e.timeStamp - pointer.time < 80 ? Math.max(-2,Math.min(2,pointer.v)) : 0
    aim(pointer.moved ? Number(t + speed * .12 >= .5) : Number(t < .5))
  } else if (!pointer.moved) aim(at(e))
  pointer = null
}
canvas.onlostpointercapture = () => { pointer = null }
function sync(state) {
  const previous = viewport
  viewport = state
  if (reduced()) {
    stop()
    if (state?.manual && Number.isFinite(state.progress)) place(state.progress)
    else place(.62)
  } else if (!pointer && Number.isFinite(state?.progress) &&
    (state.manual !== previous?.manual || previous?.progress !== state.progress || previous?.reducedMotion)) place(state.progress)
  if (!visible()) {
    cancelAnimationFrame(request)
    request = lastTime = null
  } else schedule()
}
window.addEventListener('pin:config', e => configure(e.detail))
window.addEventListener('pin:viewport', e => sync(e.detail))
motion.addEventListener('change', () => { stop(); sync(viewport) })
document.addEventListener('visibilitychange', () => sync(viewport))
new ResizeObserver(resize).observe(canvas)
resize()
configure(window.pinConfig)
sync(window.pinViewport)
