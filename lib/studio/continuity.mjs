import { linesOf, threadList } from './forms.mjs'
import { findNode, keyOf, dayOf } from '../atlas.mjs'

// Findings are review prompts. Quoting an existing line proves only that it
// exists. The author judges whether this branch may rely on it.
export function checkContinuity(branch, { nodes, world, people }, { skipThreads = false } = {}) {
  const { beats = [], date = '', pov = '', refs = [] } = branch
  const warnings = []
  const add = (code, message, at, source = '') => warnings.push({ code, message, at, source })
  const year = Number(date.slice(0, 4))
  for (const ref of refs) {
    const node = findNode(nodes, ref.key)
    if (!node || node.lines[ref.index] !== ref.text) {
      add('stale', '原文已改变，请重新固定这一段。', 0, ref.key)
      continue
    }
    const known = node.knownOn || (node.kind === 'event' ? dayOf(node.time).replaceAll('.', '-') : '')
    const precision = Math.min(date.length, known.length)
    if (known && (!date || known.slice(0, precision) > date.slice(0, precision) ||
        (date.length < known.length && known.startsWith(date)))) {
      add('date', node.title + ' 的可用日期为 ' + known + '，当前时间可能过早。', 0, ref.key)
    }
    if (pov && node.kind === 'memory' && !node.characters?.includes(pov)) {
      add('knowledge', '固定的是其他角色的个人记录，请核对视角人物如何得知。', 0, ref.key)
    }
  }
  beats.forEach((beat, index) => {
    const n = index + 1
    for (const word of linesOf(world.forbidden)) {
      if (beat.text.includes(word)) add('era', '出现设定中需核对的用词「' + word + '」。', n, 'rule:forbidden')
    }
    for (const person of people) {
      const sheet = person.fields || {}
      const source = 'cast:' + person.id
      for (const spelling of linesOf(sheet.watch)) {
        if (beat.text.includes(spelling)) add('name', '「' + spelling + '」是否应为「' + person.name + '」？', n, source)
      }
      const names = [person.name, ...linesOf(sheet.aliases)].filter(Boolean)
      const mentioned = names.some(name => beat.text.includes(name))
      if (pov && person.id !== pov && !beat.speaker && names.some(name => ['心想', '暗想', '心里想', '意识到'].some(verb => beat.text.includes(name + verb)))) {
        add('pov', '旁白可能进入了「' + person.name + '」的内心。', n, source)
      }
      if (!sheet.birthYear || (!mentioned && beat.speaker !== person.id)) continue
      const current = Number(beat.text.match(/(\d{4})年/)?.[1]) || year
      if (current && current < +sheet.birthYear) add('birth', person.name + ' 的出生年份晚于本段时间。', n, source)
      const age = beat.text.match(/(\d{1,3})岁/)
      if (!age || !current) continue
      const upper = current - Number(sheet.birthYear)
      if (+age[1] !== upper && +age[1] !== upper - 1) {
        add('age', person.name + ' 生于 ' + sheet.birthYear + ' 年，请核对 ' + current + ' 年的「' + age[0] + '」。', n, source)
      }
    }
  })
  if (skipThreads || !year) return warnings
  // A later event, undated record or another character's recollection
  // cannot demonstrate that a payoff happened by the agreed year.
  for (const thread of threadList(world.threads)) {
    if (!thread.valid || !thread.due || year < Number(thread.due)) continue
    const found = nodes.some(n => (n.kind === 'scene' || n.kind === 'event') && dayOf(n.time) &&
      Number(n.time.slice(0, 4)) <= Number(thread.due) && n.lines.some(line => line.includes(thread.payoff)))
    if (!found && !(year === Number(thread.due) && beats.some(beat => beat.text.includes(thread.payoff)))) {
      add('thread', '「' + thread.seed + '」已到 ' + thread.due + ' 年，未见回收关键词「' + thread.payoff + '」。', 0, 'rule:threads')
    }
  }
  return warnings
}

// Check a single read-only snapshot. Keep possible routes separate from
// observed events, and flag each overdue thread once, never once per file.
export function auditLibrary(catalog, routes = []) {
  const { nodes, people } = catalog
  const findings = []
  const records = nodes.filter(node => ['scene', 'event', 'memory'].includes(node.kind))
  let latest = 0
  for (const node of records) {
    const date = dayOf(node.time).replaceAll('.', '-')
    if (node.kind !== 'memory') latest = Math.max(latest, Number(date.slice(0, 4)) || 0)
    const issues = checkContinuity({ date, beats: node.lines.map(text => ({ text })) }, catalog, { skipThreads: true })
    if (node.otherTime) issues.unshift({ code: 'variant', at: 0, message: '两种时间标记待核对 · ' + node.time + ' / ' + node.otherTime })
    for (const key of node.sources || []) {
      if (!findNode(nodes, key)) issues.push({ code: 'source', at: 0, message: '找不到原文引用 · ' + key })
    }
    for (const id of node.characters || []) {
      if (!people.some(person => person.id === id)) issues.push({ code: 'person', at: 0, message: '尚无对应人物卡 · ' + id })
    }
    for (const item of issues) findings.push({ ...item, title: node.title, target: keyOf(node) })
  }
  for (const item of checkContinuity({ date: String(latest) }, catalog)) {
    findings.push({ ...item, title: '世界设定', target: item.source })
  }
  for (const route of routes) {
    for (const item of checkContinuity(route, catalog)) {
      findings.push({ ...item, title: route.title || '无标题分支', route: route.id })
    }
  }
  return { findings, latest, records: records.length, routes: routes.length }
}

export function coverage({ nodes, people, world }) {
  const active = people.filter(person => person.fields?.watch || person.fields?.birthYear)
  return {
    sources: new Set(nodes.map(keyOf)).size, monitoredPeople: active.length,
    terms: linesOf(world.forbidden).length, threads: threadList(world.threads).length,
  }
}
