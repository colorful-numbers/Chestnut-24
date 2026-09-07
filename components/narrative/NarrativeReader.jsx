import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import CharacterDisplay from '../CharacterDisplay'
import { request, readSessions, saveSession, download, historyOf, episodeCharacter, validateImport } from '../../lib/narrative/client.mjs'

export default function NarrativeReader({ character, characters, definitions, tracks, settings, onSettings, onEditor }) {
  const [session, setSession] = useState(null)
  const [stage, setStage] = useState('opening')
  const [action, setAction] = useState('')
  const [minutes, setMinutes] = useState(2)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [saves, setSaves] = useState([])
  const abort = useRef(null)
  const lock = useRef(false)
  const openingRef = useRef([])
  const sceneRef = useRef(null)
  const rememberOpening = useCallback((value, scene) => { openingRef.current = value; sceneRef.current = scene }, [])
  const counterpart = characters.find((c) => c.id === session?.characterId) || character
  const turn = session?.turns[session.cursor]
  const rendered = useMemo(() => turn ? episodeCharacter(counterpart, turn, tracks) : null, [counterpart, turn, tracks])
  const fresh = () => ({ version: 1, id: crypto.randomUUID(), viewpointId: character.id, characterId: characters.find((c) => c.id !== character.id)?.id || character.id, createdAt: new Date().toISOString(), opening: [], turns: [], cursor: -1, initialTime: '' })

  useEffect(() => {
    try {
      const list = readSessions()
      setSaves(list.filter((item) => item.viewpointId === character.id))
      const existing = list.find((item) => item.viewpointId === character.id)
      setSession(existing || fresh())
      if (existing?.turns.length || !Object.keys(character.locales.zh.graph).length) setStage('generated')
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
    if (!session || lock.current) return
    lock.current = true
    setBusy(true); setError(''); setNotice('角色正在演绎，作品101随后检查故事与选项。')
    abort.current = new AbortController()
    try {
      const currentScene = turn ? { background: turn.beats.at(-1).background, location: turn.title } : session.initialScene
      const episode = await request('/api/narrative/generate', { settings, mode: 'reader', viewpointId: session.viewpointId, characterId: session.characterId, action: nextAction, history: historyOf(session), opening: session.opening, scene: currentScene, readingMinutes: minutes, storyTime: turn?.storyTimeAfter || session.initialTime }, 'POST', abort.current.signal)
      const base = session.turns.slice(0, session.cursor + 1)
      // A continuation from an earlier point forks; the prior future stays saved.
      const next = { ...session, id: session.cursor < session.turns.length - 1 ? crypto.randomUUID() : session.id, turns: [...base, episode], cursor: base.length }
      persist(next); setAction(''); setStage('generated')
    } catch (err) { setError(err.message); setNotice('') }
    finally { setBusy(false); lock.current = false }
  }
  const importFile = async (file) => {
    try {
      if (!file || file.size > 5000000) throw new Error('无法导入：narrative/storage — 文件需小于5MB。')
      const value = validateImport(JSON.parse(await file.text()), characters)
      if (value.viewpointId !== character.id) throw new Error('无法导入：narrative/storage — 请先进入该存档对应的人物视角。')
      persist(value); setStage('generated')
    } catch (err) { setError(err.message) }
  }
  if (!session) return <p className="narrative-loading">正在读取本地故事…</p>
  return <div className="narrative-reader">
    <div className="narrative-toolbar">
      <span>你的视角 · {character.locales.zh.title}</span>
      <button onClick={onSettings}>模型设置</button>
      <button disabled={busy} onClick={() => { if (stage === 'opening') { if (session.turns.length) setStage('generated'); else enter(openingRef.current) } else setStage('opening') }}>{stage === 'opening' ? onEditor ? '返回故事编辑' : '自由续写' : '固定开场'}</button>
      {!onEditor && <Link href="/cast/artifact101">故事编辑</Link>}
      <button disabled={busy} onClick={() => { setSession(fresh()); setStage('generated'); setNotice('已开始新的故事，旧存档仍然保留。') }}>新故事</button>
      <button onClick={() => download(`chestnut-${session.id}.json`, session)}>导出存档</button>
      <label className="narrative-file-button">导入存档<input aria-label="导入存档" type="file" accept="application/json,.json" disabled={busy} onChange={(e) => importFile(e.target.files[0])} /></label>
    </div>
    <div className="narrative-reader-body">
      <div className="narrative-stage">
        {stage === 'opening' && Object.keys(character.locales.zh.graph).length > 0 ? <CharacterDisplay key={`opening-${character.id}`} character={character} locale="zh" definitions={definitions} autoOpen onTranscript={rememberOpening} onAgent={(_, opening, scene) => enter(opening, scene)} /> : rendered ? <CharacterDisplay key={turn.id} storageSuffix={turn.id} character={rendered} locale="zh" definitions={definitions} autoOpen onAgent={(target) => generate(turn.choices[Number(target.split(':')[1])]?.action || action)} /> : <div className="narrative-empty"><span>未写下的下一页</span><h2>{counterpart.locales.zh.title}</h2><p>选择对话对象，写下你想采取的行动。</p></div>}
      </div>
      <aside className="narrative-reader-panel">
        <label>对话对象<select disabled={busy || session.turns.length > 0} value={session.characterId} onChange={(e) => setSession({ ...session, characterId: e.target.value })}>{characters.map((c) => <option key={c.id} value={c.id}>{c.locales.zh.title}</option>)}</select></label>
        <label>每段阅读时长<select value={minutes} onChange={(e) => setMinutes(Number(e.target.value))}>{[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n} 分钟左右</option>)}</select></label>
        {!session.turns.length && <label>起始故事时间（可留空）<input aria-label="起始故事时间" type="datetime-local" value={session.initialTime ? new Date(Date.parse(session.initialTime) - new Date(session.initialTime).getTimezoneOffset() * 60000).toISOString().slice(0, 16) : ''} onChange={(e) => setSession({ ...session, initialTime: e.target.value ? new Date(e.target.value).toISOString() : '' })} /></label>}
        {turn?.storyTimeAfter && <p>故事时间：{new Date(turn.storyTimeAfter).toLocaleString('zh-CN')}</p>}
        <form onSubmit={(e) => { e.preventDefault(); generate(action) }}>
          <label>自由行动<textarea value={action} maxLength={4000} onChange={(e) => setAction(e.target.value)} placeholder="你说了什么，或准备做什么？" /></label>
          <button disabled={busy || !action.trim() || stage === 'opening'} type="submit">生成下一段</button>
          {busy && <button type="button" onClick={() => abort.current?.abort()}>取消生成</button>}
        </form>
        {notice && <p role="status">{notice}</p>}
        {error && <p role="alert" className="narrative-error">{error}</p>}
        <label>本地存档<select disabled={busy} value={session.id} onChange={(e) => { const saved = saves.find((item) => item.id === e.target.value); if (saved) { persist(saved); setStage('generated') } }}><option value={session.id}>当前故事</option>{saves.filter((s) => s.id !== session.id).map((s) => <option key={s.id} value={s.id}>{new Date(s.createdAt).toLocaleString()} · {s.turns.length} 段</option>)}</select></label>
        <div className="narrative-history"><strong>剧情回溯</strong><p>回到某段后继续，会另存新的故事。</p>{session.turns.map((item, index) => <button disabled={busy} key={item.id} aria-current={index === session.cursor ? 'step' : undefined} onClick={() => { persist({ ...session, cursor: index }); setStage('generated') }}>{index + 1}. {item.title}</button>)}</div>
      </aside>
    </div>
  </div>
}
