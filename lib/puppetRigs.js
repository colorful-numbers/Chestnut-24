import rigs from './puppet/rigs.json'

export const PUPPET_RIGS = rigs

export function resolvePuppet(characterId, src) {
  const model = PUPPET_RIGS[characterId]
  if (!model || typeof src !== 'string' || !src.startsWith(`/characters/${characterId}/expression-`)) return null
  return model
}
