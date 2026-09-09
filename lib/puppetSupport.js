export function supportsPuppet({ allowReducedMotion = false } = {}) {
  if (typeof window === 'undefined' || !window.requestAnimationFrame) return false
  if (!allowReducedMotion && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return false
  return typeof window.CanvasRenderingContext2D !== 'undefined'
}
