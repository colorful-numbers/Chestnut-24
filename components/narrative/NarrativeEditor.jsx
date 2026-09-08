import { useEffect, useMemo, useRef, useState } from 'react'
import CharacterDisplay from '../CharacterDisplay'
import EditorReview from './EditorReview'
import { CHAT_KEY, readSessions, request, episodeCharacter } from '../../lib/narrative/client.mjs'
import { collectArchive, mergeArchive } from '../../lib/narrative/archive.mjs'

const EDIT_KEY = 'chestnut-narrative-editor-state-v1'

export default function NarrativeEditor({ settings, character, characters, definitions, tracks, onSettings, onOpening, onArchive }) {
  const [messages, setMessages] = useState([])
  const [message, setMessage] = useState('')
  const [changes, setChanges] = useState([])
  const [attachment, setAttachment] = useState(null)
  const [busy, setBusy] = useState(false)
  const [ready, setReady] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [showReview, setShowReview] = useState(false)
  const [reviewedChanges, setReviewedChanges] = useState(null)
  const [saving, setSaving] = useState(false)
  const [showHistory, setShowHistory] = useState(false)
  const [showStories, setShowStories] = useState(false)
  const [sessions, setSessions] = useState([])
  const lock = useRef(false)
  const abort = useRef(null)
  const input = useRef(null)

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(CHAT_KEY) || '[]')
      if (!Array.isArray(saved) || saved.some((m) => !m || typeof m.text !== 'string' || !['user', 'assistant'].includes(m.role))) throw new Error('history')
      setMessages(saved.map((m) => ({ ...m, id: m.id || crypto.randomUUID() })))
      const draft = JSON.parse(localStorage.getItem(EDIT_KEY) || '{}')
      setMessage(typeof draft.message === 'string' ? draft.message : '')
      setChanges(Array.isArray(draft.changes) ? draft.changes : [])
      setAttachment(draft.attachment || null)
    } catch { setError('讨论未恢复：narrative/editor — 浏览器缓存格式无效，可通过对话 ZIP 恢复备份。') }
    setReady(true)
    return () => abort.current?.abort()
  }, [])

  useEffect(() => {
    if (!ready) return
    try { localStorage.setItem(EDIT_KEY, JSON.stringify({ message, changes, attachment })) }
    catch { setError('编辑草稿未缓存：narrative/editor — 浏览器空间不足，请下载对话 ZIP。') }
  }, [message, changes, attachment, ready])

  const keep = (next) => {
    setMessages(next)
    try { localStorage.setItem(CHAT_KEY, JSON.stringify(next)); setNotice('编辑对话已自动保存在此浏览器') }
    catch { setError('编辑对话未缓存：narrative/editor — 浏览器空间不足，请复制当前文字或下载对话 ZIP。') }
  }
  const chat = async (text = message, finish = false) => {
    if (lock.current || saving || !text.trim()) return
    lock.current = true; setBusy(true); setError('')
    const next = [...messages, { id: crypto.randomUUID(), role: 'user', text }]
    keep(next); setMessage('')
    abort.current = new AbortController()
    try {
      const result = await request('/api/narrative/generate', { settings, mode: 'editor', message: text, history: messages.map((m) => ({ speaker: m.role === 'user' ? '作者' : '作品101', text: m.text })), draft: { changes, attachment } }, 'POST', abort.current.signal)
      const reply = [result.reply, ...result.questions].filter(Boolean).join('\n\n')
      const details = result.suggestions.map((s) => `${s.reason}\n${s.path || s.name || s.id}\n${s.content}`).join('\n\n')
      keep([...next, { id: crypto.randomUUID(), role: 'assistant', text: reply, details }])
      setChanges(result.suggestions)
      if (finish && result.suggestions.length) setShowReview(true)
    } catch (err) { setError(err.message) }
    finally { lock.current = false; setBusy(false) }
  }

  const latest = [...messages].reverse().find((m) => m.role === 'assistant')
  const display = useMemo(() => episodeCharacter(character, {
    title: '与作品101一起写作', choices: [],
    beats: [{ speaker: '作品101', text: latest?.text || '把你想修改的故事告诉我。我们可以从一段过去、一个人物，或一个未来会发生的事件开始。讨论完成后，我会准备修改预览，等你确认保存。', expression: character.locales.zh.defaultExpressionSrc || 'EMPTY', background: character.locales.zh.defaultBackground || '', bgm: character.locales.zh.defaultBgm?.id || 'none' }],
  }, tracks), [character, latest, tracks])

  const attach = (session, index) => {
    const turns = session.turns.slice(0, index + 1)
    setAttachment({ sourceSession: session.id, viewpoint: session.viewpointId, interlocutor: session.characterId, opening: session.opening, turns })
    setMessage(`请检查我附上的「${turns.at(-1).title}」，与已有正式剧情比较，讨论是否可以采纳。`)
    setShowStories(false); input.current?.focus()
  }
  const preview = () => changes.length ? setShowReview(true) : chat('请整理本次已讨论完成的修改，准备完整预览；还有未决定的问题则先问我。', true)
  const newDiscussion = () => {
    try {
      mergeArchive(localStorage, collectArchive(localStorage, characters), characters)
      keep([]); setMessage(''); setChanges([]); setAttachment(null); setReviewedChanges(null)
      setNotice('已开始新的编辑对话，之前的讨论仍在对话 ZIP 档案中。')
    } catch (err) { setError(err.message) }
  }
  const saveReviewed = async () => {
    if (lock.current || saving || !changes.length || reviewedChanges !== changes) return
    lock.current = true; setSaving(true); setError('')
    let completed = 0
    const savedNames = []
    try {
      for (const change of changes) {
        await request('/api/narrative/documents', { settings, ...change, confirm: true }, change.kind === 'document' ? 'PUT' : 'POST')
        completed++; savedNames.push(change.name || change.path || change.id)
      }
    } catch (err) { setError(`${err.message} 已保存${completed}项，剩余修改仍待确认。`) }
    finally {
      if (completed) {
        setChanges((items) => items.slice(completed))
        keep([...messages, { id: crypto.randomUUID(), role: 'assistant', text: `已按你的确认保存：${savedNames.join('、')}。` }])
      }
      setReviewedChanges(null); setSaving(false); lock.current = false
    }
  }
  if (!ready) return <p className="narrative-loading">正在恢复编辑对话…</p>
  return <div className="narrative-editor">
    <header className="narrative-toolbar"><span>作品101 · 故事编辑</span><button onClick={onSettings}>模型设置</button><button disabled={busy || saving} onClick={newDiscussion}>新的编辑对话</button><button disabled={busy || saving} onClick={() => setShowHistory(true)}>编辑对话记录</button><button disabled={busy || saving} onClick={onArchive}>对话 ZIP</button><button disabled={busy || saving} onClick={onOpening}>阅读固定开场</button><button disabled={busy || saving} onClick={() => { try { setSessions(readSessions()); setShowStories(true) } catch { setError('剧情未载入：narrative/editor — 浏览器存档无法读取。') } }}>带入阅读剧情</button></header>
    <div className="narrative-stage narrative-editor-stage">
      <CharacterDisplay key={latest?.id || 'welcome'} character={display} locale="zh" definitions={definitions} autoOpen storageSuffix={`editor-${latest?.id || 'welcome'}`} composer={
        <form className="narrative-editor-input" onSubmit={(e) => { e.preventDefault(); chat() }}>
          <label htmlFor="editor-message">对作品101说<textarea id="editor-message" ref={input} value={message} onChange={(e) => setMessage(e.target.value)} maxLength={10000} placeholder="告诉我你想怎样修改故事…" /></label>
          <div className="narrative-buttons"><button disabled={busy || saving || !message.trim()} type="submit">{busy ? '作品101正在思考…' : '发送'}</button><button disabled={busy || saving} type="button" onClick={preview}>预览修改{changes.length ? ` (${changes.length})` : ''}</button><button disabled={busy || saving || !changes.length || reviewedChanges !== changes} type="button" onClick={saveReviewed}>{saving ? '正在保存…' : '确认保存'}</button>{busy && <button type="button" onClick={() => abort.current?.abort()}>取消</button>}{attachment && <button type="button" onClick={() => setAttachment(null)}>移除附带剧情</button>}<span role="status">{notice}</span></div>
        </form>
      } />
    </div>
    {error && <p role="alert" className="narrative-error">{error}</p>}
    {showReview && <EditorReview changes={changes} settings={settings} onReviewed={() => setReviewedChanges(changes)} onClose={() => setShowReview(false)} onRevise={() => { setShowReview(false); setMessage('请根据最新原文重新检查当前候选修改，解决冲突后准备新的预览。'); input.current?.focus() }} onSaved={(index, label) => { setChanges((items) => items.filter((_, i) => i !== index)); keep([...messages, { id: crypto.randomUUID(), role: 'assistant', text: `已按你的确认保存「${label}」。可以继续告诉我下一处修改。` }]) }} />}
    {showHistory && <div className="narrative-modal" role="dialog" aria-modal="true" aria-label="编辑对话记录"><section className="narrative-settings narrative-archive"><div className="narrative-heading"><h2>编辑对话记录</h2><button onClick={() => setShowHistory(false)}>关闭</button></div>{messages.map((m) => <article key={m.id}><strong>{m.role === 'user' ? '你' : '作品101'}</strong><p>{m.text}</p>{m.details && <details><summary>当时的候选修改</summary><p>{m.details}</p></details>}</article>)}{!messages.length && <p>开始交谈后，消息会自动保存在这里。</p>}</section></div>}
    {showStories && <div className="narrative-modal" role="dialog" aria-modal="true" aria-label="带入阅读剧情"><section className="narrative-settings"><div className="narrative-heading"><h2>带入阅读剧情</h2><button onClick={() => setShowStories(false)}>关闭</button></div><p>选择片段作为本次讨论的材料，作品101会先核对，不会直接采纳。</p>{sessions.map((s) => <details key={s.id}><summary>{characters.find((c) => c.id === s.viewpointId)?.locales.zh.title || s.viewpointId} · {s.turns.length} 段</summary>{s.turns.map((t, i) => <button key={t.id} onClick={() => attach(s, i)}>{t.title}</button>)}</details>)}</section></div>}
  </div>
}
