import { useEffect, useState } from 'react'
import { collectArchive, encodeArchive, decodeArchive, mergeArchive, validateArchive } from '../../lib/narrative/archive.mjs'
import { CHAT_KEY, download, validateImport } from '../../lib/narrative/client.mjs'

export default function HistoryArchive({ characters, activeSession, canEdit, onRestore, onClose }) {
  const [archive, setArchive] = useState(null)
  const [pending, setPending] = useState(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const collect = () => {
    const value = collectArchive(localStorage, characters)
    if (activeSession) value.sessions = [activeSession, ...value.sessions.filter((s) => s.id !== activeSession.id)]
    return validateArchive(value)
  }
  const refresh = () => {
    try { setArchive(collect()) }
    catch (err) { setError(`档案未载入：narrative/archive — 浏览器缓存无法读取。${err.message}`) }
  }
  useEffect(refresh, []) // Cache is read only when this dialog opens or restores an archive.
  const exportZip = () => {
    try { download('chestnut-dialogues.zip', encodeArchive(collect()), 'application/zip'); setNotice('已下载全部对话 ZIP，不包含模型密钥或项目文件。') }
    catch (err) { setError(err.message) }
  }
  const importZip = async (file) => {
    if (!file) return
    setBusy(true); setError(''); setPending(null)
    try {
      if (file.size > 10 * 1024 * 1024) throw new Error('导入未完成：narrative/archive — 文件超过10MB。')
      if (file.name.toLowerCase().endsWith('.json')) {
        const session = validateImport(JSON.parse(await file.text()), characters)
        setPending(validateArchive({ format: 'chestnut-dialogue', version: 1, characters: characters.map((c) => ({ id: c.id, name: c.locales.zh.title })), sessions: [session], discussions: [], openings: [], progress: [] }))
      } else setPending(decodeArchive(new Uint8Array(await file.arrayBuffer())))
    } catch (err) { setError(`导入未完成：narrative/archive — ${err.message}`) }
    finally { setBusy(false) }
  }
  const restore = () => {
    try {
      mergeArchive(localStorage, pending, characters)
      setPending(null); setNotice('已合并到浏览器缓存。原有存档和不同版本均已保留，项目文件没有改变。'); refresh(); onRestore()
    } catch (err) { setError(err.message) }
  }
  const name = (id) => archive?.characters.find((c) => c.id === id)?.name || id
  return <div className="narrative-modal" role="dialog" aria-modal="true" aria-label="对话档案">
    <section className="narrative-settings narrative-archive">
      <div className="narrative-heading"><h2>对话档案</h2><button onClick={onClose}>关闭</button></div>
      <p>各视角故事、固定对话记录和写作讨论保存在此浏览器。上传 ZIP 只恢复缓存；正式剧情需要在本地编辑模式另行确认。</p>
      <div className="narrative-buttons"><button disabled={!archive || busy} onClick={exportZip}>下载全部对话 ZIP</button><label className="narrative-file-button">上传对话 ZIP<input aria-label="上传对话ZIP" type="file" accept=".zip,application/zip,.json,application/json" disabled={busy} onChange={(e) => { importZip(e.target.files[0]); e.target.value = '' }} /></label></div>
      {pending && <div className="narrative-suggestion"><p>待导入：{pending.sessions.length} 个故事存档、{pending.discussions.length} 段写作讨论、{pending.openings.length} 段固定对话记录。</p><button onClick={restore}>合并到浏览器缓存</button><button onClick={() => setPending(null)}>取消导入</button></div>}
      {notice && <p role="status">{notice}</p>}{error && <p role="alert" className="narrative-error">{error}</p>}
      <h2>故事存档 · {archive?.sessions.length || 0}</h2>
      {archive?.sessions.map((session) => <details key={session.id}><summary>{name(session.viewpointId)} · {session.turns.length} 段</summary>
        {session.opening.map((line, i) => <p key={`o-${i}`}>{line.speaker}：{line.text}</p>)}
        {session.turns.map((turn) => <article key={turn.id}><h3>{turn.title}</h3><p>玩家：{turn.action}</p>{turn.beats.map((beat, i) => <p key={i}>{beat.speaker}：{beat.text}</p>)}</article>)}
      </details>)}
      <h2>固定对话 · {archive?.openings.length || 0}</h2>
      {archive?.openings.map((record, i) => <details key={i}><summary>{name(record.id.split(':')[0])} · {record.transcript.length} 句</summary>{record.transcript.map((line, j) => <p key={j}>{line.speaker}：{line.text}</p>)}</details>)}
      <h2>写作讨论 · {archive?.discussions.length || 0}</h2>
      {archive?.discussions.map((discussion, i) => <details key={i}><summary>讨论 {i + 1} · {discussion.messages.length} 条</summary>{discussion.messages.map((message, j) => <article key={j}><p>{message.role === 'user' ? '你' : '作品101'}：{message.text}</p>{message.details && <details><summary>当时的问题和修改建议</summary><p>{message.details}</p></details>}</article>)}
        {canEdit && <button onClick={() => { try { mergeArchive(localStorage, archive, characters); localStorage.setItem(CHAT_KEY, JSON.stringify(discussion.messages)); localStorage.setItem('chestnut-narrative-editor-state-v1', JSON.stringify({ message: '', changes: [], attachment: null })); setNotice('已恢复这段写作讨论。原讨论已保留，候选修改可让作品101根据最新原文重新整理。'); onRestore() } catch (err) { setError(err.message) } }}>在本地继续这段讨论</button>}
      </details>)}
    </section>
  </div>
}
