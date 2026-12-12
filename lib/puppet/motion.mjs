import {GESTURE_TARGETS,stepGesture} from './gestures.mjs'
import {stepSecondary} from './secondary.mjs'

export const MOODS = {
  neutral: { tilt:0,drop:0,energy:1,blink:1,lid:1,smile:0,browLift:0,browAngle:0 },
  happy: { tilt:-0.012,drop:-2,energy:1.25,blink:0.85,lid:0,smile:1,browLift:-3,browAngle:0.035 },
  open: { tilt:-0.008,drop:-1,energy:1.1,blink:1,lid:1.04,smile:0.5,browLift:-2,browAngle:0.02 },
  focused: { tilt:0.006,drop:-1,energy:0.7,blink:1.3,lid:0.8,smile:-0.25,browLift:2,browAngle:0.1 },
  tired: { tilt:0.012,drop:3,energy:0.5,blink:0.8,lid:0.5,smile:-0.5,browLift:2,browAngle:-0.03 },
  uncertain: { tilt:-0.014,drop:1,energy:0.8,blink:0.8,lid:0.9,smile:-0.65,browLift:-1,browAngle:-0.12 },
  reserved: { tilt:0.008,drop:1,energy:0.6,blink:1.15,lid:0.72,smile:-0.1,browLift:1,browAngle:0.01 },
}
MOODS.surprised={...MOODS.neutral,lid:1.12,smile:0,drop:-2,browLift:-5,energy:1.1}
for(const [mood,targets] of Object.entries(GESTURE_TARGETS))Object.assign(MOODS[mood],targets)
Object.assign(MOODS.surprised,GESTURE_TARGETS.neutral)
for(const [name,mood] of Object.entries(MOODS))Object.assign(mood,{
  jawOpen:name==='surprised' ? 0.95 : 0,
  pupilScale:({happy:0.85,focused:0.8,tired:1.1,uncertain:1.2,surprised:1.45})[name] || 1,
  irisScale:name==='surprised' ? 1.08 : 1,
})

export function moodFromExpression(expression = '') {
  const name = String(expression).toLowerCase().split(/[?#]/)[0].split('/').pop()
    .replace(/^expression-/, '').replace(/\.[^.]+$/, '')
  return ({ sincerely: 'open', indifference: 'reserved' })[name] || (MOODS[name] ? name : 'neutral')
}

export const clamp = (value, low, high) => Math.max(low, Math.min(high, value))
export const smooth = (value) => { const x = clamp(value, 0, 1); return x*x*(3-2*x) }

export function createMotion(random = Math.random) {
  return {
    time: 0, lookX: 0, lookY: 0, headLookX: 0, headLookY: 0,
    hair: 0, velocity: 0, tilt: 0, drop: 0, blinkDuration: 0.19,
    energy: 1, blinkAt: 1.5 + random()*2, blinkStart: -10, eyeOpen: 1, mouth: 0,
    lid:1,smile:0,browLift:0,browAngle:0,
    jawOpen:0,pupilScale:1,irisScale:1,mouthOpen:0,
    ...GESTURE_TARGETS.neutral,
  }
}

// Integrate both followers together. Gaze acquires the target before the head
// catches up, with the same delay at normal speed and slow review playback.
function followGaze(state, dt, input) {
  const eyeRate = 19, headRate = 6
  const eyeDecay = Math.exp(-eyeRate * dt), headDecay = Math.exp(-headRate * dt)
  const lead = headRate * (eyeDecay - headDecay) / (headRate - eyeRate)
  for (const axis of ['X', 'Y']) {
    const value = input[axis.toLowerCase()]
    const target = Number.isFinite(value) ? clamp(value, -1, 1) : 0
    const eye = 'look' + axis, head = 'headLook' + axis
    const distance = state[eye] - target
    state[eye] = target + distance * eyeDecay
    state[head] = target + (state[head] - target) * headDecay + distance * lead
  }
}

export function stepMotion(state, elapsed, input = {}, random = Math.random) {
  const dt = clamp(Number.isFinite(elapsed) ? elapsed : 0, 0, 1/20)
  const mood = MOODS[input.mood] || MOODS.neutral
  const previous={left:state.leftWristX,right:state.rightWristX,head:state.tilt + state.headLookX * 0.016}
  const ease = 1 - Math.exp(-dt*7)
  state.time += dt
  for (const key of ['tilt','drop','energy','lid','smile','browLift','browAngle','jawOpen','pupilScale','irisScale']) state[key] += (mood[key]-state[key])*ease
  followGaze(state, dt, input)
  // Hand poses are part of the emotion; gaze input must never override them.
  stepGesture(state,dt,input.mood,Number.isFinite(input.handYaw) ? clamp(input.handYaw,-1,1) : undefined)
  stepSecondary(state,dt,input.model,{
    left:dt ? (state.leftWristX-previous.left)/dt : 0,
    right:dt ? (state.rightWristX-previous.right)/dt : 0,
    head:dt ? (state.tilt+state.headLookX*0.016-previous.head)*1000/dt : 0,
  })
  const target = state.headLookX*7 + Math.sin(state.time*1.65)*2.7*state.energy
  // Substeps keep the damped spring stable on slow or suspended devices.
  for (let left = dt; left > 0; left -= 1/120) {
    const h = Math.min(left, 1/120)
    state.velocity += ((target-state.hair)*42-state.velocity*7.5)*h
    state.hair += state.velocity*h
  }
  if (state.time >= state.blinkAt) {
    state.blinkStart = state.time
    state.blinkDuration = input.mood === 'tired' ? 0.29 : 0.19
    state.blinkAt = state.time + (2.4+random()*3.5)*mood.blink
  }
  // Retain closure for one 30 fps frame, even if the expression changes.
  const phase = (state.time-state.blinkStart)/state.blinkDuration
  state.eyeOpen = phase >= 0 && phase < 1
    ? 1-smooth(phase < 0.33 ? phase/0.33 : (1-phase)/0.49) : 1
  const syllable = input.speaking
    ? (0.25+0.75*Math.abs(Math.sin(state.time*13.7)))*Math.abs(Math.sin(state.time*3.9)) : 0
  state.mouth += (syllable-state.mouth)*(1-Math.exp(-dt*22))
  state.mouthOpen=Math.max(state.jawOpen,state.mouth*0.85)
  return state
}
