import rigs from './puppet/rigs.json'

export const PUPPET_RIGS = rigs

export function resolvePuppet(characterId, src) {
  const expressions = PUPPET_RIGS[characterId]
  if (!expressions || typeof src !== 'string') return null
  const entry = Object.entries(expressions).find(([expression]) =>
    src === `/characters/${characterId}/expression-${expression}.png`)
  if (!entry) return null
  const [expression, rig] = entry
  return { ...rig, expression, atlas: `/characters/rigs/${characterId}/${expression}.webp` }
}
