export const MOODS = {
  neutral: { tilt: 0, drop: 0, energy: 1, blink: 1 },
  happy: { tilt: -0.018, drop: -3, energy: 1.25, blink: 0.85 },
  open: { tilt: -0.009, drop: -2, energy: 1.1, blink: 1 },
  focused: { tilt: 0.008, drop: -1, energy: 0.7, blink: 1.3 },
  tired: { tilt: 0.02, drop: 5, energy: 0.5, blink: 0.8 },
  uncertain: { tilt: -0.016, drop: 2, energy: 0.8, blink: 0.8 },
  reserved: { tilt: 0.01, drop: 2, energy: 0.6, blink: 1.15 },
}

export function moodFromExpression(expression = '') {
  const name = String(expression).toLowerCase().split(/[?#]/)[0].split('/').pop()
    .replace(/^expression-/, '').replace(/\.[^.]+$/, '')
  return ({ sincerely: 'open', indifference: 'reserved' })[name] || (MOODS[name] ? name : 'neutral')
}

export const clamp = (value, low, high) => Math.max(low, Math.min(high, value))
export const smooth = (value) => { const x = clamp(value, 0, 1); return x*x*(3-2*x) }

export function createMotion(random = Math.random) {
  return {
    time: 0, lookX: 0, lookY: 0, hair: 0, velocity: 0, tilt: 0, drop: 0,
    energy: 1, blinkAt: 1.5 + random()*2, blinkStart: -10, eyeOpen: 1, mouth: 0,
  }
}

export function stepMotion(state, elapsed, input = {}, random = Math.random) {
  const dt = clamp(Number.isFinite(elapsed) ? elapsed : 0, 0, 1/20)
  const mood = MOODS[input.mood] || MOODS.neutral
  const ease = 1 - Math.exp(-dt*7)
  state.time += dt
  for (const key of ['tilt', 'drop', 'energy']) state[key] += (mood[key]-state[key])*ease
  state.lookX += (clamp(input.x || 0, -1, 1)-state.lookX)*ease
  state.lookY += (clamp(input.y || 0, -1, 1)-state.lookY)*ease
  const target = state.lookX*7 + Math.sin(state.time*1.65)*2.7*state.energy
  // Substeps keep the damped spring stable on slow or suspended devices.
  for (let left = dt; left > 0; left -= 1/120) {
    const h = Math.min(left, 1/120)
    state.velocity += ((target-state.hair)*42-state.velocity*7.5)*h
    state.hair += state.velocity*h
  }
  if (state.time >= state.blinkAt) {
    state.blinkStart = state.time
    state.blinkAt = state.time + (2.4+random()*3.5)*mood.blink
  }
  const duration = input.mood === 'tired' ? 0.29 : 0.19
  const phase = (state.time-state.blinkStart)/duration
  state.eyeOpen = phase >= 0 && phase < 1
    ? 1-smooth(phase < 0.38 ? phase/0.38 : (1-phase)/0.62) : 1
  const syllable = input.speaking
    ? (0.25+0.75*Math.abs(Math.sin(state.time*13.7)))*Math.abs(Math.sin(state.time*3.9)) : 0
  state.mouth += (syllable-state.mouth)*(1-Math.exp(-dt*22))
  return state
}

// A continuous deformation binds the portrait and face parts to the same neck.
export function deformPoint(x, y, rig, state) {
  const [nx, ny] = rig.neck
  const head = 1-smooth((y-ny+35)/180)
  const angle = (state.lookX*0.019 + state.tilt + Math.sin(state.time*0.8)*0.003)*head
  const breathe = Math.sin(state.time*1.15)*2.1*state.energy
  const torso = 1-smooth((y-850)/530)
  const dx = x-nx, dy = y-ny
  return [nx+dx*Math.cos(angle)-dy*Math.sin(angle)+state.lookX*2*head,
    ny+dx*Math.sin(angle)+dy*Math.cos(angle)+(state.drop+state.lookY*3)*head-breathe*torso]
}
