import { useEffect, useMemo, useRef, useState } from 'react'
import NarrativeStage from './NarrativeStage'
import EditorReview from './EditorReview'
import useDialogueTools from './useDialogueTools'
import { CHAT_KEY, readSessions, request, episodeCharacter } from '../../lib/narrative/client.mjs'
import { collectArchive, mergeArchive } from '../../lib/narrative/archive.mjs'
import { editorActions, EDITOR_ACTIONS, DEFAULT_EDITOR_ACTIONS } from '../../lib/narrative/editor-actions.mjs'
import { DEFAULT_SECTION_TITLE, DEFAULT_PLACEHOLDER } from '../../lib/narrative/dialogue.mjs'

const EDIT_KEY = 'chestnut-narrative-editor-state-v1'

export default function NarrativeEditor({ settings, defaults, character, characters, definitions, tracks, onSettings, onOpening }) {
  const [messages, setMessages] = useState([])
  const [message, setMessage] = useState('')
  const [changes, setChanges] = useState([])
  const [actions, setActions] = useState(DEFAULT_EDITOR_ACTIONS)
  const [attachment, setAttachment] = useState(null)
  const [busy, setBusy] = useState(false)
  const [saving, setSaving] = useState(false)
  const [ready, setReady] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [panel, setPanel] = useState('')
  const [progress, setProgress] = useState([])
  const [sectionTitle,setSectionTitle] = useState(DEFAULT_SECTION_TITLE)
  const [placeholder,setPlaceholder] = useState(DEFAULT_PLACEHOLDER)
  const [reviewedChanges, setReviewedChanges] = useState(null)
  const [sessions, setSessions] = useState([])
  const lock = useRef(false)
  const abort = useRef(null)
  const introduced = useRef(false)
  const latestMessages = useRef(messages)
  latestMessages.current = messages

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(CHAT_KEY) || '[]')
      if (!Array.isArray(saved) || saved.some((m) => !m || typeof m.text !== 'string' || !['user', 'assistant'].includes(m.role))) throw new Error('history')
      setMessages(saved.map((m) => ({ ...m, id: m.id || crypto.randomUUID() })))
      if (saved.length) setNotice('编辑对话已自动保存')
      const draft = JSON.parse(localStorage.getItem(EDIT_KEY) || '{}')
      setMessage(typeof draft.message === 'string' ? draft.message : '')
      setChanges(Array.isArray(draft.changes) ? draft.changes : [])
      setAttachment(draft.attachment || null)
      setActions(editorActions(draft.actions))
      setSectionTitle(draft.sectionTitle || DEFAULT_SECTION_TITLE)
      setPlaceholder(draft.placeholder || DEFAULT_PLACEHOLDER)
    } catch { setError('讨论未完整恢复：narrative/storage — 浏览器缓存格式无效，可上传对话 ZIP 恢复备份。') }
    setReady(true)
    return () => abort.current?.abort()
  }, [])
  useEffect(() => {
    if (!ready) return
    try { localStorage.setItem(EDIT_KEY, JSON.stringify({ message, changes, attachment, actions,sectionTitle,placeholder })) }
    catch { setError('编辑草稿未缓存：narrative/storage — 浏览器空间不足，请下载对话 ZIP。') }
  }, [message, changes, attachment, actions, sectionTitle,placeholder,ready])
  const keep = (next) => {
    setMessages(next); latestMessages.current = next
    try { localStorage.setItem(CHAT_KEY, JSON.stringify(next)); setNotice('编辑对话已自动保存') }
    catch { setError('编辑对话未缓存：narrative/storage — 浏览器空间不足，请下载对话 ZIP。') }
  }
  const say = (text) => keep([...latestMessages.current, { id: crypto.randomUUID(), role: 'assistant', text }])
  const tools = useDialogueTools({ settings, defaults, canEdit: true, characters, onSettings: (value) => { onSettings(value); setActions(DEFAULT_EDITOR_ACTIONS) }, onNotice: setNotice, onError: setError,
    onRestore: () => setNotice('对话已导入。可以请我展示编辑对话记录，选择继续讨论。'),
    onResume: (discussion, archive) => {
      try {
        mergeArchive(localStorage, archive, characters)
        const restored=discussion.messages.map(m=>({...m,id:crypto.randomUUID()}))
        const last=restored.findLast(m=>m.role==='assistant')
        introduced.current=true;setSectionTitle(last?.sectionTitle || DEFAULT_SECTION_TITLE);setPlaceholder(last?.placeholder || DEFAULT_PLACEHOLDER);setProgress([])
        keep(restored); setMessage(''); setChanges([]); setAttachment(null); setReviewedChanges(null); setActions(DEFAULT_EDITOR_ACTIONS); setPanel('')
      }
      catch (err) { setError(err.message) }
    },
  })
  const back = () => { tools.close(); setPanel(''); setActions(DEFAULT_EDITOR_ACTIONS); setError('') }
  const chat = async (text = message, finish = false, opening = false) => {
    if (lock.current || tools.busy || (!opening && !text.trim())) return
    tools.close(); setPanel(''); setError('')
    const previous = latestMessages.current
    const next = opening ? previous : [...previous, { id: crypto.randomUUID(), role: 'user', text }]
    if (!opening) { keep(next); setMessage('') }
    setProgress([{at:Date.now(),stage:'local',message:opening ? '正在选取故事片段，准备开场闲聊' : '消息已在本地保存，正在连接故事服务'}])
    // Configuration must remain reachable before B can make its first request.
    if ((!settings.modelB && !defaults.modelB) || (!settings.apiKey && !defaults.hasServerKey)) {
      setActions(['settings', 'back'])
      say('先配置模型，我们就可以继续这段讨论。你的消息已经保存；设置完成后可让我继续上一条。')
      return
    }
    lock.current = true; setBusy(true)
    abort.current = new AbortController()
    try {
      const result = await request('/api/narrative/generate', { settings, mode: 'editor', opening, sectionTitle, message: text, history: previous.map((m) => ({ speaker: m.role === 'user' ? '作者' : '作品101', text: m.text })), draft: { changes, attachment } }, 'POST', abort.current.signal,event=>setProgress(items=>[...items,event].slice(-40)))
      if (abort.current.signal.aborted) return
      const details = result.suggestions.map((s) => `${s.reason}\n${s.path || s.name || s.id}\n${s.content}`).join('\n\n')
      keep([...next, { id: crypto.randomUUID(), role: 'assistant', text: [result.reply, ...result.questions].filter(Boolean).join('\n\n'), details,sectionTitle:result.sectionTitle,placeholder:result.placeholder,emotion:result.emotion }])
      setSectionTitle(result.sectionTitle || sectionTitle)
      setPlaceholder(result.placeholder || DEFAULT_PLACEHOLDER)
      setActions(editorActions(result.actions))
      if (!result.preserveDraft) { setChanges(result.suggestions); setReviewedChanges(null) }
      if (finish && (result.preserveDraft ? changes.length : result.suggestions.length)) setPanel('preview')
    } catch (err) { setError(err.message); setActions(['settings', 'back']) }
    finally { lock.current = false; setBusy(false) }
  }
  useEffect(()=>{
    if (!ready || messages.length || introduced.current || lock.current) return
    if ((!settings.modelB && !defaults.modelB) || (!settings.apiKey && !defaults.hasServerKey)) return
    introduced.current=true
    chat('',false,true)
    // A welcome is sent once per empty discussion, never on each render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[ready,messages.length,settings.modelB,settings.apiKey,defaults.modelB,defaults.hasServerKey])
  const latest = [...messages].reverse().find((m) => m.role === 'assistant')
  const display = useMemo(() => episodeCharacter(character, {
    title: sectionTitle, choices: [],
    beats: [{ speaker: '作品101', text: latest?.text || '在故事开始之前，我们先随意聊聊。你最近对哪一个人物，或哪一段尚未写完的故事感兴趣？', expression: ['neutral','happy','focused','tired','uncertain','sincerely','indifference'].includes(latest?.emotion) ? `/characters/artifact101/expression-${latest.emotion}.png` : character.locales.zh.defaultExpressionSrc || 'EMPTY', background: character.locales.zh.defaultBackground || '', bgm: character.locales.zh.defaultBgm?.id || 'none' }],
  }, tracks), [character, latest, sectionTitle,tracks])
  const preview = () => {
    if (!changes.length) { chat('请整理本次已讨论完成的修改，准备完整预览；还有未决定的问题则先问我。', true); return }
    setReviewedChanges(null); tools.close(); setPanel('preview')
  }
  const saveReviewed = async () => {
    if (lock.current || !changes.length || reviewedChanges !== changes) return
    lock.current = true; setBusy(true); setSaving(true); setError('')
    let completed = 0
    const names = []
    try {
      for (const change of changes) {
        await request('/api/narrative/documents', { settings, ...change, confirm: true }, change.kind === 'document' ? 'PUT' : 'POST')
        completed++; names.push(change.name || change.path || change.id)
      }
    } catch (err) { setError(`${err.message} 已保存${completed}项，剩余修改仍待确认。`) }
    finally {
      if (completed) { setChanges((items) => items.slice(completed)); say(`已按你的确认保存：${names.join('、')}。`); setPanel('') }
      setReviewedChanges(null); setBusy(false); setSaving(false); lock.current = false
    }
  }
  const dispatch = (id) => {
    if (lock.current || tools.busy) return
    setError('')
    if (tools.handle(id)) { setPanel(''); return }
    if (id === 'back') back()
    else if (id === 'preview') preview()
    else if (id === 'save') saveReviewed()
    else if (id === 'detach') { setAttachment(null); back(); setNotice('已移除附带剧情。') }
    else if (id === 'opening') onOpening()
    else if (id === 'stories') {
      try { setSessions(readSessions()); setPanel('stories') } catch (err) { setError(err.message) }
    } else if (id === 'new_discussion') {
      introduced.current=false; setSectionTitle(DEFAULT_SECTION_TITLE);setPlaceholder(DEFAULT_PLACEHOLDER);setProgress([])
      try { mergeArchive(localStorage, collectArchive(localStorage, characters), characters); keep([]); setMessage(''); setChanges([]); setAttachment(null); setReviewedChanges(null); back(); setNotice('已开始新对话，之前的讨论已保留。') }
      catch (err) { setError(err.message) }
    }
  }
  const attach = (session, index) => {
    const turns = session.turns.slice(0, index + 1)
    setAttachment({ sourceSession: session.id, viewpoint: session.viewpointId, interlocutor: session.characterId, opening: session.opening, turns })
    setMessage(`请检查我附上的「${turns.at(-1).title}」，与已有正式剧情比较，讨论是否可以采纳。`); back()
  }
  const options = tools.options || (panel === 'preview' ? ['save', 'back'] : panel === 'stories' ? ['back', 'preview'] : actions).map((id) => ({ id, label: EDITOR_ACTIONS[id], onSelect: () => dispatch(id), disabled: id === 'save' && (!changes.length || reviewedChanges !== changes) }))
  const content = tools.content || (panel === 'preview' ? <EditorReview changes={changes} settings={settings} onReviewed={setReviewedChanges} />
    : panel === 'stories' ? <div className="dialog-inline-records"><p>选择片段交给作品101核对。</p>{sessions.map((s) => <details key={s.id}><summary>{characters.find((c) => c.id === s.viewpointId)?.locales.zh.title || s.viewpointId} · {s.turns.length} 段</summary>{s.turns.map((t, i) => <button key={t.id} onClick={() => attach(s, i)}>{t.title}</button>)}</details>)}{!sessions.length && <p>还没有阅读存档。</p>}</div> : null)
  if (!ready) return <p className="narrative-loading">正在恢复编辑对话…</p>
  return <>
    <NarrativeStage cover={!latest} character={display} definitions={definitions} storageSuffix={`editor-${latest?.id || 'welcome'}`} interaction={{
      options: busy ? [{ id: 'cancel', label: saving ? '正在保存…' : '取消', disabled: saving, onSelect: () => abort.current?.abort() }, { id: 'wait', label: '正在处理…', disabled: true }] : options.map((option) => ({ ...option, onSelect: option.id === 'back' ? back : option.onSelect, disabled: option.disabled || tools.busy })),
      custom: { value: message, placeholder,onChange: setMessage, onSubmit: () => chat(), disabled: busy || tools.busy },
      content, title: tools.title || (panel === 'preview' ? '修改预览' : panel === 'stories' ? '带入阅读剧情' : undefined),
      status: error || `${notice}${attachment ? ' · 已附带阅读剧情' : ''}`, progress,
    }} />
    {tools.fileInput}
  </>
}
