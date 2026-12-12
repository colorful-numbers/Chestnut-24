export const worldFields = [
  ['era', '时间与纪年', '故事发生在哪些年代？哪些变化有准确的日期？'],
  ['places', '地点与距离', '有哪些地方？从一处到另一处需要多久？'],
  ['laws', '物理规则', '自然规律和资源有哪些限制？'],
  ['technology', '技术边界', '什么能做到，代价是什么？'],
  ['society', '制度与文化', '谁在制定规则？不同群体如何看待它？'],
  ['exceptions', '例外与代价', '哪些人或条件可以打破规则？'],
  ['common', '角色共识', '仅填写所有角色都能知道的常识。这部分会给对话角色。'],
  ['forbidden', '需核对的词', '每行一个不应出现的时代用词。命中时仅提醒。'],
  ['threads', '伏笔清单', '每行填「线索 | 回收关键词 | 期限年份」；期限可留空。'],
]
export const characterFields = [
  ['name', '名字', '对外显示的姓名'],
  ['summary', '公开简介', '读者可以看到的一句话介绍'],
  ['identity', '身份', '如何看待自己？又被别人看成谁？'],
  ['goal', '愿望', '现在最想得到什么？'],
  ['conflict', '阻力', '什么让这件事难以实现？'],
  ['knowledge', '已知', '从一开始就知道什么？有日期的经历请单独存为记忆。'],
  ['blind', '未知与误解', '有哪些盲点或秘密不能说？仅供作者与审校使用。'],
  ['relations', '关系', '对谁信任、依赖或戒备？为什么？'],
  ['response', '反应', '承受压力时，第一反应是什么？'],
  ['voice', '声音', '说话、犹豫和拒绝时有什么习惯？'],
  ['appearance', '视觉锚点', '轮廓、常用色、服装和道具中，哪些特征需要保持？'],
  ['history', '经历索引', '哪些记忆影响了现在的选择？留白也可以。'],
  ['birthYear', '出生年份', '只填已知的四位年份'],
  ['aliases', '别称', '每行一个已确认的称呼'],
  ['watch', '易混写法', '每行一个容易写错的名字'],
]
export const actorFields = ['identity', 'goal', 'conflict', 'knowledge', 'relations', 'response', 'voice', 'appearance', 'aliases']
export const linesOf = value => (value || '').split(/\r?\n/).map(line => line.trim()).filter(Boolean)
export const sourceKey = ref => ref.key + '#' + ref.index
export const lineRef = (node, index) => ({ key: node.kind + ':' + node.id, index, text: node.lines[index] })
export const blankBeat = () => ({ speaker: '', text: '', expression: '' })

export function calendarId(input) {
  const match = /^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?$/.exec(input || '')
  if (!match) return ''
  const [, yyyy, mm, dd] = match
  if (mm && (+mm < 1 || +mm > 12)) return ''
  const leap = +yyyy % 4 === 0 && (+yyyy % 100 !== 0 || +yyyy % 400 === 0)
  if (dd && (+dd < 1 || +dd > [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][+mm - 1])) return ''
  return yyyy + (mm || 'XX') + (dd || 'XX')
}

export function threadList(value) {
  return linesOf(value).map(line => {
    const [seed, payoff, due, extra] = line.split(/[|｜]/).map(part => part.trim())
    return { seed, payoff, due, valid: Boolean(seed && payoff && (!due || /^\d{4}$/.test(due)) && extra == null) }
  })
}

export function scriptText(beats, people) {
  return beats.map(beat => {
    const person = people.find(item => item.id === beat.speaker)
    return (person ? person.name + '：' : '') + beat.text.trim()
  }).join('\n\n')
}
