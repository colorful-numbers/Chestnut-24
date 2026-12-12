// Closed form of a critically damped spring. Retarget without dropping velocity.
export function settle(position, velocity, target, elapsed, frequency = 18) {
  const t = Math.max(0, elapsed)
  const offset = position - target
  const decay = Math.exp(-frequency * t)
  const slope = velocity + offset * frequency
  const next = target + (offset + slope * t) * decay
  const rate = (velocity - frequency * slope * t) * decay
  const done = Math.abs(next - target) < 0.00025 && Math.abs(rate) < 0.003
  return done ? { position: target, velocity: 0, done } : { position: next, velocity: rate, done }
}

export function unit(x) {
  return Math.max(0, Math.min(1, x))
}

export function ramp(start, end, value) {
  const t = unit((value - start) / (end - start))
  return t * t * (3 - 2 * t)
}
