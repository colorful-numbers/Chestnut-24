import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import NarrativeStage from './NarrativeStage'
import useDialogueTools from './useDialogueTools'
import { request, readSessions, saveSession, rememberOpening, historyOf, episodeCharacter } from '../../lib/narrative/client.mjs'
import { DEFAULT_SECTION_TITLE, DEFAULT_PLACEHOLDER } from '../../lib/narrative/dialogue.mjs'

export default function NarrativeReader({ character, characters, definitions, tracks, settings, defaults, onSettings, onEditor, canEdit }) {
  const [session, setSession] = useState(null)
  const [stage, setStage] = useState('opening')
  const [action, setAction] = useState('')
  const [minutes, setMinutes] = useState(2)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [saves, setSaves] = useState([])
  const [panel, setPanel] = useState('')
  const [progress,setProgress] = useState([])
  const abort = useRef(null)
  const lock = useRef(false)
  const openingRef = useRef([])
  const sceneRef = useRef(null)
  const recordOpening = useCallback((value, scene) => {
    openingRef.current = value; sceneRef.current = scene
    try { rememberOpening(`${character.id}:zh`, value, scene) }
    catch { setError('对话未缓存：narrative/storage — 浏览器存储不可用，请下载已有对话。') }
  }, [character.id])
  const counterpart = characters.find((c) => c.id === session?.characterId) || character
  const turn = session?.turns[session.cursor]
  const rendered = useMemo(() => turn ? episodeCharacter(counterpart, turn, tracks) : null, [counterpart, turn, tracks])
  const fresh = () => ({ version: 1, id: crypto.randomUUID(), viewpointId: character.id, characterId: characters.find((c) => c.id !== character.id)?.id || character.id, createdAt: new Date().toISOString(), opening: [], turns: [], cursor: -1, initialTime: '' })
  const tools = useDialogueTools({ settings, defaults, canEdit, characters, activeSession: session, onSettings, onNotice: setNotice, onError: setError,
    onRestore: () => {
      const list = readSessions().filter((item) => item.viewpointId === character.id)
      setSaves(list)
      const restored = list.find((item) => item.id === session?.id) || list[0]
      if (restored) { setSession(restored); setStage('generated') }
    },
  })

  useEffect(() => {
    try {
      const list = readSessions()
      setSaves(list.filter((item) => item.viewpointId === character.id))
      const existing = list.find((item) => item.viewpointId === character.id)
      setSession(existing || fresh())
      if ((!onEditor && existing?.turns.length) || !Object.keys(character.locales.zh.graph).length) setStage('generated')
    } catch { setSession(fresh()); setError('存档未载入：narrative/storage — 本地数据无法读取，可导入备份继续。') }
    return () => abort.current?.abort()
    // A different route mounts a new reader.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [character.id])

  const persist = (next) => {
    setSession(next)
    try { saveSession(next); setSaves(readSessions().filter((item) => item.viewpointId === character.id)); setNotice('已保存在此设备') }
    catch { setError('自动保存失败：narrative/storage — 浏览器空间不足或存储不可用，请立即导出存档。') }
  }
  const enter = (opening = [], scene = sceneRef.current) => {
    if (onEditor) { onEditor(); return }
    persist({ ...session, opening, initialScene: scene })
    setStage('generated')
  }
  const generate = async (nextAction) => {
    if (!session || lock.current || tools.busy) return
    tools.close(); setPanel('')
    lock.current = true
    setBusy(true); setError(''); setNotice('角色正在演绎，作品101随后检查故事与选项。')
    setProgress([{at:Date.now(),stage:'local',message:'正在连接故事服务'}])
    abort.current = new AbortController()
    try {
      const context = stage === 'opening' ? { ...session, opening: openingRef.current, initialScene: sceneRef.current } : session
      const currentScene = turn ? { background: turn.beats.at(-1).background, location: turn.title } : context.initialScene
      const episode = await request('/api/narrative/generate', { settings, mode: 'reader', sectionTitle:turn?.title || DEFAULT_SECTION_TITLE, viewpointId: context.viewpointId, characterId: context.characterId, action: nextAction, history: historyOf(context), opening: context.opening, scene: currentScene, readingMinutes: minutes, storyTime: turn?.storyTimeAfter || context.initialTime }, 'POST', abort.current.signal,event=>setProgress(items=>[...items,event].slice(-40)))
      const base = context.turns.slice(0, context.cursor + 1)
      // A continuation from an earlier point forks; the prior future stays saved.
      const next = { ...context, id: context.cursor < context.turns.length - 1 ? crypto.randomUUID() : context.id, turns: [...base, episode], cursor: base.length }
      persist(next); setAction(''); setStage('generated')
    } catch (err) { setError(err.message); setNotice(''); setPanel('action') }
    finally { setBusy(false); lock.current = false }
  }
  const emptyDisplay = useMemo(() => episodeCharacter(counterpart, {
    title: DEFAULT_SECTION_TITLE, choices: [],
    beats: [{ speaker: counterpart.locales.zh.title, text: '写下你想说的话，或选择开始续写。你也可以在阅读设置中选择对话对象、回溯故事，或保存对话档案。', expression: counterpart.locales.zh.defaultExpressionSrc || 'EMPTY', background: counterpart.locales.zh.defaultBackground || '', bgm: counterpart.locales.zh.defaultBgm?.id || 'none' }],
  }, tracks), [counterpart, tracks])
  const close = () => { tools.close(); setPanel('') }
  const custom = () => {
    const text = action.trim()
    if (!text || busy) return
    const utility = { '模型设置': 'settings', '下载对话': 'download', '上传对话': 'upload', '对话记录': 'history' }[text]
    if (utility) { tools.handle(utility); setAction(''); return }
    if (text === '阅读设置' || text === '回溯剧情') { setPanel('reading'); setAction(''); return }
    if (stage === 'opening') persist({ ...session, opening: openingRef.current, initialScene: sceneRef.current })
    generate(text)
  }
  if (!session) return <p className="narrative-loading">正在读取本地故事…</p>
  const opening = stage === 'opening' && Object.keys(character.locales.zh.graph).length > 0
  const showCustom = panel || tools.panel || (!opening && !turn)
  const readingContent = <div className="dialog-inline-fields">
    {turn?.storyTimeAfter && <p>故事时间：{new Date(turn.storyTimeAfter).toLocaleString('zh-CN')}</p>}
    <label>对话对象<select disabled={session.turns.length > 0} value={session.characterId} onChange={(e) => persist({ ...session, characterId: e.target.value })}>{characters.map((c) => <option key={c.id} value={c.id}>{c.locales.zh.title}</option>)}</select></label>
    <label>每段阅读时长<select value={minutes} onChange={(e) => setMinutes(Number(e.target.value))}>{[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n} 分钟左右</option>)}</select></label>
    {!session.turns.length && <label>起始故事时间（可留空）<input type="datetime-local" value={session.initialTime ? new Date(Date.parse(session.initialTime) - new Date(session.initialTime).getTimezoneOffset() * 60000).toISOString().slice(0, 16) : ''} onChange={(e) => persist({ ...session, initialTime: e.target.value ? new Date(e.target.value).toISOString() : '' })} /></label>}
    <label>本地存档<select value={session.id} onChange={(e) => { const saved = saves.find((s) => s.id === e.target.value); if (saved) { persist(saved); setStage('generated'); close() } }}><option value={session.id}>当前故事</option>{saves.filter((s) => s.id !== session.id).map((s) => <option key={s.id} value={s.id}>{new Date(s.createdAt).toLocaleString()} · {s.turns.length} 段</option>)}</select></label>
    <details><summary>剧情回溯 · {session.turns.length} 段</summary><p>从之前的片段续写，会保留原未来并另存故事。</p>{session.turns.map((item, index) => <button key={item.id} aria-current={index === session.cursor ? 'step' : undefined} onClick={() => { persist({ ...session, cursor: index }); setStage('generated'); close() }}>{index + 1}. {item.title}</button>)}</details>
    <div className="dialog-inline-buttons">
      <button onClick={() => tools.handle('settings')}>模型设置</button><button onClick={() => tools.handle('download')}>下载对话</button><button onClick={() => tools.handle('upload')}>上传对话</button><button onClick={() => tools.handle('history')}>对话记录</button>
      <button onClick={() => { setStage('opening'); close() }}>固定开场</button>
      <button onClick={() => { persist(fresh()); setStage('generated'); close() }}>新故事</button>
      {onEditor ? <button onClick={onEditor}>返回故事编辑</button> : canEdit && <Link href="/cast/artifact101">故事编辑</Link>}
    </div>
  </div>
  const options = tools.options || (panel === 'reading' ? [{ id: 'continue', label: '继续故事', onSelect: close }, { id: 'settings', label: '模型设置', onSelect: () => tools.handle('settings') }]
    : showCustom ? [{ id: 'continue', label: opening || turn ? '返回' : '开始续写', onSelect: opening || turn ? close : () => generate('根据已有关系与当前场景继续交谈。') }, { id: 'reading', label: '阅读设置', onSelect: () => setPanel('reading') }] : null)
  return <>
    <NarrativeStage storageSuffix={opening ? '' : turn?.id || session.id}
      character={opening ? character : rendered || emptyDisplay} definitions={definitions}
      onTranscript={opening ? recordOpening : undefined}
      onContinue={() => setPanel('action')}
      onAgent={opening ? (_, transcript, scene) => enter(transcript, scene) : (target) => generate(turn?.choices[Number(target.split(':')[1])]?.action || action)}
      interaction={{
        options: busy ? [{ id: 'cancel', label: '取消', onSelect: () => abort.current?.abort() }, { id: 'wait', label: '正在续写…', disabled: true }] : options?.map((option) => ({ ...option, disabled: tools.busy })),
        custom: showCustom || busy ? { value: action, placeholder:turn?.placeholder || DEFAULT_PLACEHOLDER, onChange: setAction, onSubmit: custom, disabled: busy || tools.busy, maxLength: 4000 } : null,
        disabled: busy || tools.busy,
        content: tools.content || (panel === 'reading' ? readingContent : null), title: tools.title || (panel === 'reading' ? '阅读设置' : undefined),
        status: error || notice, progress,
      }} />
    {tools.fileInput}
  </>
}
