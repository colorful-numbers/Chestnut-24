import { useEffect, useRef, useState } from 'react'
import { readSessions, request } from '../../lib/narrative/client.mjs'

const CHAT_KEY = 'chestnut-narrative-editor-chat-v1'

export default function NarrativeEditor({ settings, characters, onSettings, onOpening }) {
  const [docs, setDocs] = useState([])
  const [selected, setSelected] = useState(null)
  const [draft, setDraft] = useState('')
  const [message, setMessage] = useState('')
  const [messages, setMessages] = useState([])
  const [answer, setAnswer] = useState(null)
  const [busy, setBusy] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [newItem, setNewItem] = useState(null)
  const [sessions, setSessions] = useState([])
  const abort = useRef(null)
  const lock = useRef(false)
  const drafts = useRef({})
  const [draftsReady, setDraftsReady] = useState(false)
  const latestDocument = selected && docs.find((doc) => doc.path === selected.path)
  const hasConflict = latestDocument && latestDocument.revision !== selected.revision
  const documentLabel = (file) => {
    const parts = file.split('/')
    if (parts[0] === 'characters') {
      const name = characters.find((c) => c.id === parts[1])?.locales.zh.title || parts[1]
      const chapter = { index: '开场', 'city-park': '城市公园', lighthouse: '灯塔' }[parts.at(-1).replace('.md', '')] || parts.at(-1).replace('.md', '')
      return `${name} · ${parts[2] === 'memory.md' ? '背景与记忆' : parts[2] === 'canon' ? `正式剧情 / ${chapter}` : chapter}`
    }
    if (parts[0] === 'events') return `事件 · ${parts[1].replace('.md', '')}`
    return { 'context.md': '作品全局设定', 'preferences.md': '作者写作偏好', 'prompts/a.md': 'A · 角色演绎规则', 'prompts/b.md': 'B · 叙事与选项规则', 'prompts/editor.md': '作品101 · 写作协作规则' }[file] || file
  }

  const load = async () => {
    try {
      const value = await request('/api/narrative/documents', { settings }, 'GET')
      setDocs(value.documents); setError('')
    } catch (err) { setError(err.message) }
    try { setSessions(readSessions()) } catch { setError('存档未载入：narrative/storage — 本地存档无法读取。') }
  }
  useEffect(() => {
    load()
    try { setMessages(JSON.parse(localStorage.getItem(CHAT_KEY) || '[]')) } catch { /* The author can continue without a previous discussion. */ }
    return () => abort.current?.abort()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.editorToken])

  useEffect(() => {
    try { drafts.current = JSON.parse(localStorage.getItem('chestnut-author-drafts-v1') || '{}') } catch { drafts.current = {} }
    setDraftsReady(true)
  }, [])

  useEffect(() => {
    if (!draftsReady || !selected) return
    drafts.current[selected.path] = { content: draft, revision: selected.revision }
    try { localStorage.setItem('chestnut-author-drafts-v1', JSON.stringify(drafts.current)) } catch { setNotice('草稿未自动保存：narrative/storage — 浏览器存储不可用，请保存或复制原文。') }
  }, [draft, selected, draftsReady])

  const select = (doc) => {
    const saved = drafts.current[doc.path]
    setSelected(saved ? { ...doc, revision: saved.revision } : doc)
    setDraft(saved?.content ?? doc.content); setNewItem(null)
    setNotice(saved && saved.content !== doc.content ? '已恢复此文件的本地草稿；保存前会检查项目版本是否变化。' : '')
  }
  const chat = async () => {
    if (lock.current || !message.trim()) return
    lock.current = true; setBusy(true); setError('')
    abort.current = new AbortController()
    const input = message
    try {
      const result = await request('/api/narrative/generate', { settings, mode: 'editor', message: input, history: messages.map((m) => ({ speaker: m.role === 'user' ? '作者' : '作品101', text: m.text })), draft: selected ? { path: selected.path, content: draft } : newItem ? { ...newItem, content: draft } : null }, 'POST', abort.current.signal)
      const next = [...messages, { role: 'user', text: input }, { role: 'assistant', text: result.reply }]
      setMessages(next); setAnswer(result); setMessage('')
      try { localStorage.setItem(CHAT_KEY, JSON.stringify(next)) } catch { setNotice('讨论已生成：narrative/storage — 浏览器未能保存本次讨论，请复制需要保留的文字。') }
    } catch (err) { setError(err.message) }
    finally { lock.current = false; setBusy(false) }
  }
  const save = async () => {
    setSaving(true); setError('')
    try {
      if (newItem) {
        await request('/api/narrative/documents', { settings, ...newItem, content: draft, confirm: true })
        setNewItem(null); setDraft(''); setSelected(null)
      } else if (selected) {
        const saved = await request('/api/narrative/documents', { settings, path: selected.path, revision: selected.revision, content: draft, confirm: true }, 'PUT')
        setSelected(saved); setDraft(saved.content)
      }
      await load(); setNotice('已保存到项目故事库。新增人物可从角色页进入。')
    } catch (err) { setError(err.message) }
    finally { setSaving(false) }
  }
  const startNew = (kind) => {
    setSelected(null)
    setNewItem({ kind, id: '', name: '', characterId: characters.find((c) => c.id !== 'artifact101')?.id || 'artifact101' })
    setDraft(kind === 'event' ? '---\nstatus: candidate\nat: \ncharacters: []\n---\n# 事件名称\n\n必须发生的结果：\n\n已建立的原因：\n\n发生前的条件：\n\n玩家可以改变：\n\n披露边界：\n' : '')
  }
  const promote = (session, index) => {
    const turn = session.turns[index]
    const source = session.turns.slice(0, index + 1).map((item) => `## ${item.title}\n\n玩家行动：${item.action}\n\n${item.beats.map((b) => `${b.speaker}：${b.text}`).join('\n\n')}`).join('\n\n')
    setSelected(null)
    setNewItem({ kind: 'canon', id: `scene-${turn.id}`, characterId: session.viewpointId })
    setDraft(`---\nstatus: confirmed\nsourceSession: ${session.id}\nsourceEpisode: ${turn.id}\nviewpoint: ${session.viewpointId}\ninterlocutor: ${session.characterId}\nat: ${turn.storyTimeAfter || ''}\n---\n# ${turn.title}\n\n本记录保留该次游玩截至所选剧情的上下文。人物台词与主观判断不自动成为客观事实；保存前请核对与既有正式剧情是否兼容。\n\n${source}\n`)
    setNotice('已载入待审正文。可以先让作品101检查，再确认保存为正式剧情。')
  }
  return <div className="narrative-editor">
    <header className="narrative-toolbar"><span>作品101 · 故事编辑</span><button onClick={onSettings}>模型设置</button><button onClick={onOpening}>阅读固定开场</button><button onClick={load}>重新载入资料</button></header>
    <div className="narrative-editor-grid">
      <aside className="narrative-library">
        <h2>故事资料</h2><div className="narrative-buttons"><button onClick={() => startNew('character')}>添加人物</button><button onClick={() => startNew('event')}>添加事件</button></div>
        {docs.filter((d) => !d.path.endsWith('profile.json')).map((doc) => <button className={selected?.path === doc.path ? 'is-selected' : ''} key={doc.path} onClick={() => select(doc)}>{documentLabel(doc.path)}</button>)}
        <h2>本地生成剧情</h2>
        {!sessions.length && <p>阅读模式生成后，可以在这里选择正式剧情。</p>}
        {sessions.map((s) => <details key={s.id}><summary>{characters.find((c) => c.id === s.viewpointId)?.locales.zh.title || s.viewpointId} · {s.turns.length} 段</summary>{s.turns.map((t, i) => <button key={t.id} onClick={() => promote(s, i)}>{i + 1}. {t.title} · 审阅</button>)}</details>)}
      </aside>
      <section className="narrative-document">
        <h2>{newItem ? '准备添加' : selected ? '修改原文' : '从一段过去开始'}</h2>
        {newItem && <div className="narrative-new-fields">
          <label>文件标识<input value={newItem.id} placeholder="小写字母、数字和连字符" onChange={(e) => setNewItem({ ...newItem, id: e.target.value })} /></label>
          {newItem.kind === 'character' && <label>人物姓名<input value={newItem.name} onChange={(e) => setNewItem({ ...newItem, name: e.target.value })} /></label>}
          {newItem.kind === 'canon' && <label>归属人物<select value={newItem.characterId} onChange={(e) => setNewItem({ ...newItem, characterId: e.target.value })}>{characters.map((c) => <option key={c.id} value={c.id}>{c.locales.zh.title}</option>)}</select></label>}
        </div>}
        {(selected || newItem) ? <>
          {selected && <p>{documentLabel(selected.path)}</p>}
          <textarea className="narrative-source" aria-label="故事原文" spellCheck="false" value={draft} onChange={(e) => setDraft(e.target.value)} />
          {selected && <details><summary>查看修改前的原文</summary><pre>{selected.content}</pre></details>}
          {hasConflict && <div className="narrative-suggestion"><p>修改尚未保存：narrative/editor — 项目原文已更新。请对照最新原文修改草稿，再确认保存。</p><details><summary>查看项目中的最新原文</summary><pre>{latestDocument.content}</pre></details><button onClick={() => { setSelected(latestDocument); setNotice('草稿已保留。请核对与最新原文的差异，再确认保存。') }}>以最新原文为基准继续核对</button></div>}
          <div className="narrative-buttons"><button disabled={saving || hasConflict || (!newItem && draft === selected?.content)} onClick={save}>{saving ? '正在保存…' : newItem?.kind === 'canon' ? '确认保存为正式剧情' : '确认保存以上内容'}</button><button onClick={() => setMessage('请检查当前待保存文本的叙事一致性，指出实际矛盾，并提出最多三个值得我思考的问题。')}>请作品101检查</button></div>
        </> : <p>选择人物的经历原文，或添加一个角色、一个未来事件。与作品101讨论后，建议会先进入可审阅的草稿。</p>}
        {notice && <p role="status">{notice}</p>}
        {error && <p role="alert" className="narrative-error">{error}</p>}
      </section>
      <section className="narrative-companion">
        <h2>与作品101讨论</h2>
        <div className="narrative-messages" aria-live="polite">{messages.map((m, i) => <article key={i}><strong>{m.role === 'user' ? '你' : '作品101'}</strong><p>{m.text}</p></article>)}</div>
        {answer?.questions.length > 0 && <div className="narrative-questions">{answer.questions.map((q, i) => <p key={i}>{q}</p>)}</div>}
        {answer?.suggestions.map((s, i) => <div className="narrative-suggestion" key={i}><p>{s.reason}</p><button onClick={() => { setSelected({ path: s.path, content: docs.find((d) => d.path === s.path)?.content || '', revision: s.revision }); setDraft(s.content); setNewItem(null) }}>审阅「{documentLabel(s.path)}」的建议</button></div>)}
        {answer?.preferenceSuggestion && <div className="narrative-suggestion"><p>写作偏好建议：{answer.preferenceSuggestion}</p><button onClick={() => { const doc = docs.find((d) => d.path === 'preferences.md'); if (doc) { select(doc); setDraft(`${doc.content.trim()}\n\n${answer.preferenceSuggestion}\n`) } }}>审阅偏好更新</button></div>}
        <form onSubmit={(e) => { e.preventDefault(); chat() }}><label>本次想讨论什么<textarea value={message} onChange={(e) => setMessage(e.target.value)} maxLength={10000} placeholder="写下一段过去，或告诉我哪里还没有想清楚。" /></label><button disabled={busy || !message.trim()}>{busy ? '作品101正在阅读…' : '发送给作品101'}</button>{busy && <button type="button" onClick={() => abort.current?.abort()}>取消</button>}</form>
      </section>
    </div>
  </div>
}
