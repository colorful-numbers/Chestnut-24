export function frameState(scene, routes, cursor = {}) {
  const branch = routes.find(item => item.id === cursor.branch && item.scene === scene.id)
  const frame = Math.max(0, Math.min(Number.isInteger(cursor.frame) ? cursor.frame : 0,
    (branch?.beats.length || scene.lines.length) - 1))
  const count = branch?.beats.length || scene.lines.length
  const beat = branch?.beats[frame] || { speaker: '', text: scene.lines[frame] || '' }
  const choices = routes.filter(item => item.scene === scene.id && (item.parentId || '') === (branch?.id || '') && item.anchor === frame)
  const previous = frame > 0 ? { branch: branch?.id, frame: frame - 1 } :
    branch ? { branch: branch.parentId, frame: branch.anchor } : null
  const next = frame + 1 < count ? { branch: branch?.id, frame: frame + 1 } : null
  return { branch, beat, frame, count, choices, previous, next }
}

export function parentTrail(routes, branch) {
  const seen = new Set()
  const chain = []
  while (branch && !seen.has(branch.id)) {
    seen.add(branch.id)
    chain.unshift(branch)
    branch = routes.find(item => item.id === branch.parentId)
  }
  return chain
}
