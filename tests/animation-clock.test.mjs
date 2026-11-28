import test from 'node:test'
import assert from 'node:assert/strict'
import { createAnimationClock } from '../lib/animationClock.js'

function environment(t, reduced = false) {
  const previous = globalThis.window
  const frames = new Map(), listeners = new Set(), values = new Map()
  let id = 0
  const preference = { matches: reduced,
    addEventListener: (_, fn) => listeners.add(fn),
    removeEventListener: (_, fn) => listeners.delete(fn) }
  globalThis.window = { matchMedia: () => preference,
    requestAnimationFrame: fn => { frames.set(++id, fn); return id },
    cancelAnimationFrame: key => frames.delete(key) }
  t.after(() => { globalThis.window = previous })
  const clock = createAnimationClock({ style: { setProperty: (k,v) => values.set(k,v) } },
    { property:'--progress', enterDuration:400, exitDuration:200 })
  return { clock, frames, listeners, values, preference }
}

test('reduced motion settles immediately and live changes cancel an active reveal', t => {
  const e = environment(t)
  e.clock.setTarget(1)
  assert.equal(e.frames.size, 1)
  e.preference.matches = true
  e.listeners.forEach(fn => fn())
  assert.equal(e.values.get('--progress'), '1.0000')
  assert.equal(e.frames.size, 0)
  e.clock.setTarget(0)
  assert.equal(e.values.get('--progress'), '0.0000')
  assert.equal(e.frames.size, 0)
  e.clock.destroy()
  assert.equal(e.listeners.size, 0)
})

test('turning motion back on resumes transitions and disposal cancels pending frames', t => {
  const e = environment(t, true)
  e.clock.setTarget(1)
  assert.equal(e.frames.size, 0)
  e.preference.matches = false
  e.listeners.forEach(fn => fn())
  e.clock.setTarget(0)
  assert.equal(e.frames.size, 1)
  const fn = [...e.frames.values()][0]
  e.frames.clear()
  fn(16)
  assert.ok(Number(e.values.get('--progress')) < 1)
  assert.ok(Number(e.values.get('--progress')) > 0)
  e.clock.destroy()
  assert.equal(e.frames.size, 0)
  assert.equal(e.listeners.size, 0)
})
