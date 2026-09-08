export function supportsPuppet() {
  if (typeof window === 'undefined' || !window.requestAnimationFrame) return false
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return false
  return typeof window.CanvasRenderingContext2D !== 'undefined'
}
