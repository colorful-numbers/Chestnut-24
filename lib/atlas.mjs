// The studio adds private records only after an author access check.
export const typeNames = { scene: '片段', term: '词条', cast: '人物', event: '共有事件', memory: '个人记录', rule: '设定' }
export const keyOf = node => node.kind + ':' + node.id
export const findNode = (nodes, key) => nodes.find(node => keyOf(node) === key)

export function dateLabel(id) {
  const match = /^(\d{4})(\d\d|XX)(\d\d|XX)$/.exec(id)
  if (!match || (match[2] === 'XX' && match[3] !== 'XX')) return ''
  return match.slice(1).filter(part => part !== 'XX').join('.')
}

export function dayOf(time = '') {
  return (time.match(/^\d{4}(?:[.-]\d{2}(?:[.-]\d{2})?)?/)?.[0] || '').replaceAll('-', '.')
}

export function timeline(nodes) {
  // Only compare known calendar components. Dusk is not a clock time.
  const groups = new Map()
  for (const node of nodes) {
    if (!['scene', 'event', 'memory'].includes(node.kind)) continue
    const day = dayOf(node.time)
    if (!groups.has(day)) groups.set(day, [])
    groups.get(day).push(node)
  }
  return [...groups].sort(([a], [b]) => (a || '~') < (b || '~') ? -1 : 1)
}

export function publishedNodes(stories, definitions, characters, locale = 'zh') {
  const scenes = stories.map(item => {
    const copy = item[locale] || item.zh
    const variant = item.zh?.time && item.en?.time && item.zh.time !== item.en.time
      ? { otherTime: locale === 'zh' ? item.en.time : item.zh.time } : {}
    return { kind: 'scene', id: item.id, time: copy.time || item.time, ...variant, media: item.media, title: copy.title, kicker: copy.kicker,
      lines: copy.article?.length ? copy.article : [copy.body], href: '/fragments/' + item.id }
  })
  const terms = definitions.map(item => {
    const copy = item[locale] || item.zh
    return { kind: 'term', id: item.slug, aliases: item.aliases, title: copy.title,
      lines: (copy.body || copy.summary).split(/\n\s*\n/).filter(Boolean), href: '/defn#' + item.slug }
  })
  const cast = characters.map(item => {
    const copy = item.locales[locale] || item.locales.zh
    return { kind: 'cast', id: item.id, title: copy.title, media: item.mainCg,
      lines: copy.body ? [copy.body] : [], href: '/cast/' + item.id }
  })
  return [...scenes, ...terms, ...cast]
}

export function termMatcher(terms) {
  const aliases = new Map()
  for (const term of terms) {
    for (const alias of term.aliases || []) {
      if (!alias) continue
      const key = alias.toLowerCase()
      // Ambiguous aliases should not silently select a definition.
      if (aliases.has(key) && aliases.get(key) !== term) aliases.set(key, null)
      else aliases.set(key, term)
    }
  }
  const forms = [...aliases.keys()].filter(alias => aliases.get(alias) && alias.length > 1)
    .sort((a, b) => b.length - a.length)
    .map(alias => {
      const literal = alias.replace(/[.*+?^{}$()|[\]\\]/g, '\\$&')
      return /^[a-z0-9]/i.test(alias) ? '\\b' + literal + '\\b' : literal
    })
  const pattern = new RegExp(['【[^】]+】', ...forms].join('|'), 'giu')
  return text => {
    const parts = []
    let start = 0
    for (const match of text.matchAll(pattern)) {
      const label = match[0].replace(/^【|】$/g, '')
      const term = aliases.get(label.toLowerCase())
      if (!term) continue
      if (match.index > start) parts.push({ text: text.slice(start, match.index) })
      parts.push({ text: match[0], term })
      start = match.index + match[0].length
    }
    if (start < text.length) parts.push({ text: text.slice(start) })
    return parts
  }
}

export function termEvidence(nodes) {
  const match = termMatcher(nodes.filter(item => item.kind === 'term'))
  const sources = new Map()
  for (const node of nodes.filter(item => item.kind === 'scene')) {
    node.lines.forEach((text, index) => {
      const terms = new Set(match(text).map(part => part.term).filter(Boolean))
      for (const term of terms) {
        if (!sources.has(term.id)) sources.set(term.id, [])
        sources.get(term.id).push({ node, index, text })
      }
    })
  }
  return sources
}

export function connections(nodes) {
  const edges = new Map()
  const keys = new Set(nodes.map(keyOf))
  const match = termMatcher(nodes.filter(node => node.kind === 'term'))
  const cast = nodes.filter(node => node.kind === 'cast')
  const scenes = nodes.filter(node => node.kind === 'scene')
  function add(a, b, reason, weight) {
    if (a === b || !keys.has(b)) return
    const id = [a, b].sort().join('|')
    if ((edges.get(id)?.weight || 0) < weight) edges.set(id, { a, b, reason, weight })
  }
  for (const node of nodes) {
    const key = keyOf(node)
    const text = [node.title, node.kicker, ...node.lines].join('\n')
    for (const { term } of match(text)) if (term) add(key, keyOf(term), '提及词条', 3)
    for (const person of cast) {
      if (person.title === node.kicker || (person.title.length > 1 && text.includes(person.title))) {
        add(key, keyOf(person), '提及人物', 3)
      }
    }
    for (const id of node.characters || []) add(key, 'cast:' + id, node.kind === 'memory' ? '记录归属' : '涉及人物', 5)
    for (const scene of scenes) {
      if (node.kind === 'event' && text.includes('sideStories/' + scene.id + '/')) add(key, keyOf(scene), '原文引用', 5)
      if (node.time && dayOf(node.time) && dayOf(node.time) === dayOf(scene.time)) {
        add(key, keyOf(scene), dayOf(node.time).length === 4 ? '同年' : '同一日期', 1)
      }
    }
    for (const related of node.sources || []) add(key, related, '原文引用', 5)
  }
  // Shared vocabulary connects scenes without asserting a causal relationship.
  for (const term of nodes.filter(node => node.kind === 'term')) {
    const linked = scenes.filter(node => edges.has([keyOf(node), keyOf(term)].sort().join('|')))
    linked.forEach((node, i) => linked.slice(i + 1).forEach(other =>
      add(keyOf(node), keyOf(other), '同见「' + term.title + '」', 2)))
  }
  return [...edges.values()].sort((a, b) => b.weight - a.weight)
}

export function neighbors(nodes, edges, key) {
  const byKey = new Map(nodes.map(node => [keyOf(node), node]))
  return edges.filter(edge => edge.a === key || edge.b === key).map(edge => {
    const other = byKey.get(edge.a === key ? edge.b : edge.a)
    const reverse = edge.b === key
    const label = edge.reason === '提及词条' ? (reverse ? '提及本词' : '文中提及')
      : edge.reason === '提及人物' ? (reverse ? '提及此人' : '文中提及') : edge.reason
    return { node: other, reason: edge.reason, label }
  }).filter(item => item.node)
}

export function matches(node, query) {
  const source = [node.id, node.title, node.time, node.kicker, ...(node.aliases || []), ...node.lines].join(' ').toLowerCase()
  return query.toLowerCase().trim().split(/\s+/).every(word => source.includes(word))
}
