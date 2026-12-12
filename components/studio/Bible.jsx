import { useMemo, useState } from 'react'
import Link from 'next/link'
import { ArrowUpRight, Plus } from 'lucide-react'
import { characterFields, worldFields } from '../../lib/studio/forms.mjs'
import { auditLibrary, coverage } from '../../lib/studio/continuity.mjs'
import { findNode } from '../../lib/atlas.mjs'
import Preview from './Preview'

function Audit({ catalog, routes, nav }) {
  const [open, toggle] = useState(false)
  const report = useMemo(() => open && auditLibrary(catalog, routes), [open, catalog, routes])
  const follow = item => {
    if (item.route) {
      const choice = routes.find(route => route.id === item.route)
      return nav.go({ view: 'write', scene: choice.scene, frame: choice.anchor, branch: choice.parentId, edit: choice.id, focus: '' }, true)
    }
    const source = findNode(catalog.nodes, item.target)
    if (!source) return
    if (source.kind === 'scene') return nav.go({ view: 'board', scene: source.id, frame: Math.max(0, item.at - 1), branch: '', focus: '' }, true)
    nav.go({ view: 'board', focus: item.target, line: item.at }, true)
  }
  return <section className="cx-audit">
    <button className="cx-link" aria-expanded={open} onClick={() => toggle(!open)}>{open ? '收起核对报告' : '核对全书连续性'}</button>
    {report && <div className="cx-report">
      <h3>{report.findings.length} 项待核对 · {report.records} 份原文与记录 · {report.routes} 条路线</h3>
      <p className="cx-muted">按已保存的设定分别核对原文、事件、个人记录与草稿。共有时间线截至 {report.latest || '未知'} 年。个人记忆和备选路线不会替共有时间线回收伏笔。文字匹配仅供作者判断。</p>
      <div className="cx-report-list">
        {report.findings.map((item, index) => <button className="cx-hit" key={index} onClick={() => follow(item)}>
          <b>{item.route && '分支 · '}{item.title}{item.at > 0 && ' · 第 ' + item.at + (item.route ? ' 格' : ' 段')}</b>
          <span>{item.message}</span>
        </button>)}
      </div>
    </div>}
  </section>
}

export default function Bible({ catalog, work, update, saved, nav }) {
  const [showAll, setShowAll] = useState(false)
  const { people, nodes, world, version } = catalog
  const current = nav.query.sheet === '@new' || people.some(item => item.id === nav.query.sheet) ? nav.query.sheet : '@world'
  const person = people.find(item => item.id === current)
  const creating = current === '@new'
  const isWorld = !creating && !person
  const schema = isWorld ? worldFields : characterFields
  const draft = work.sheets[current] || {}
  const fields = draft.fields || (isWorld ? world : person?.fields || {})
  const id = creating ? draft.id || '' : person?.id
  const write = change => update(old => ({ ...old, sheets: { ...old.sheets, [current]: { ...draft, ...change } } }))
  const values = coverage(catalog)
  const switchTo = sheet => { setShowAll(false); nav.go({ sheet }) }
  const records = nodes.filter(n => isWorld ? n.kind === 'term' || n.kind === 'event' : n.characters?.includes(id))
  const reset = () => update(old => {
    const sheets = { ...old.sheets }
    delete sheets[current]
    return { ...old, sheets }
  })
  const input = { kind: isWorld ? 'world' : 'profile', id, create: creating, fields }
  return <div className="cx-bible">
    <aside className="cx-paper">
      <div className="cx-row"><h2>设定集</h2><button className="cx-link" onClick={() => switchTo('@new')}><Plus size={16} />新人物</button></div>
      <button className="cx-person" aria-pressed={isWorld} onClick={() => switchTo('@world')}>
        <span className="cx-letter">世</span><div><b>世界设定</b><small>规则、边界与伏笔</small></div>
      </button>
      {people.map(item => {
        const media = item.mainCg || item.expressions[0]
        return <button key={item.id} className="cx-person" aria-pressed={item.id === current} onClick={() => switchTo(item.id)}>
          {media ? <img src={media} alt="" /> : <span className="cx-letter">{item.name[0]}</span>}
          <div><b>{item.name}</b><small>{work.sheets[item.id] ? '有草稿' : !item.hasProfile ? '资料待补全' : item.id}</small></div>
        </button>
      })}
      {records.length > 0 && <div className="cx-sources">
        <h3>{isWorld ? '原有词条与事件' : '相关记录'}</h3>
        {records.map(item => <button key={item.kind + item.id} onClick={() => nav.visit(item)}>{item.time} {item.title}<ArrowUpRight size={14} /></button>)}
      </div>}
    </aside>
    <div className="cx-paper">
      <div className="cx-row"><h2>{isWorld ? '世界设定' : creating ? '新人物' : person.name}</h2>
        {!isWorld && <button className="cx-link" onClick={() => setShowAll(!showAll)}>{showAll ? '紧凑卡片' : '全部问题'}</button>}</div>
      <p className="cx-muted">{isWorld ? '只有「角色共识」会直接进入角色演绎，其余供作者与审校使用。' : '名字和简介用于公开展示。其他答案留在本地资料中，供角色演绎或审校使用。'}</p>
      {isWorld && <Audit catalog={catalog} routes={work.routes} nav={nav} />}
      {person && !person.mainCg && <p className="cx-muted">尚无公开立绘。可在「分镜 → 镜头调度」选择此人物，试用本机图片。</p>}
      {creating && <label className="cx-field">人物标识<input value={id} onChange={e => write({ id: e.target.value })} placeholder="小写字母、数字、连字符" /></label>}
      <div className="cx-fields">
        {schema.filter(([key]) => isWorld || showAll || ['name','summary','identity','goal','conflict','voice','relations','knowledge'].includes(key)).map(([key, title, hint]) =>
          <label className="cx-field" key={key}>
            {title}
            {key === 'name' || key === 'birthYear' ?
              <input placeholder={hint} value={fields[key] || ''} onChange={e => write({ fields: { ...fields, [key]: e.target.value } })} /> :
              <textarea rows={isWorld ? 3 : 2} value={fields[key] || ''} placeholder={hint}
                onChange={e => write({ fields: { ...fields, [key]: e.target.value } })} />}
          </label>)}
      </div>
      <div className="cx-row cx-lower">
        {person?.hasProfile && <Link className="cx-link" href={'/cast/' + person.id}>{person.id === 'artifact101' ? '进入写作对话' : '与已保存的角色对话'}<ArrowUpRight size={14} /></Link>}
        {!isWorld && <button className="cx-link" onClick={() => setShowAll(!showAll)}>{showAll ? '收起更多问题' : '补充反应、外观与时间资料'}</button>}
        {work.sheets[current] && <button className="cx-link" onClick={() => { if (window.confirm('放弃这张卡片未保存的修改？')) reset() }}>撤销草稿</button>}
        <Preview {...{ input, version }} onSaved={result => { saved(result); reset(); if (creating) switchTo(id) }} />
      </div>
      <p className="cx-muted">已保存的连续性检查范围 · {values.sources} 条资料 · {values.monitoredPeople} 位人物的姓名或年龄 · {values.terms} 个时代用词 · {values.threads} 条伏笔。数量为零的项目尚未配置。</p>
    </div>
  </div>
}
