import { useRef, useState } from 'react'
import DialogueSettings from './DialogueSettings'
import DialogueArchive from './DialogueArchive'
import { collectArchive, encodeArchive, decodeArchive, mergeArchive, validateArchive } from '../../lib/narrative/archive.mjs'
import { download, validateImport, writeSettings } from '../../lib/narrative/client.mjs'

// Utilities render inside CharacterDisplay. Only a user's selection executes them.
export default function useDialogueTools({ settings, defaults, canEdit, characters, activeSession, onSettings, onRestore, onResume, onNotice, onError }) {
  const [panel, setPanel] = useState('')
  const [value, setValue] = useState({})
  const [archive, setArchive] = useState(null)
  const [pending, setPending] = useState(null)
  const [busy, setBusy] = useState(false)
  const file = useRef(null)
  const close = () => { setPanel(''); setPending(null) }
  const collect = () => {
    const result = collectArchive(localStorage, characters)
    if (activeSession) result.sessions = [activeSession, ...result.sessions.filter((s) => s.id !== activeSession.id)]
    return validateArchive(result)
  }
  const handle = (id) => {
    try {
      if (id === 'settings') {
        setValue(canEdit ? settings : { ...settings, baseURL: '', editorToken: '' }); setPanel('settings')
      } else if (id === 'download') {
        download('chestnut-dialogues.zip', encodeArchive(collect()), 'application/zip')
        onNotice('已下载对话 ZIP。')
      } else if (id === 'upload') file.current?.click()
      else if (id === 'history') { setArchive(collect()); setPanel('history') }
      else return false
    } catch (err) { onError(err.message) }
    return true
  }
  const importFile = async (selected) => {
    if (!selected || busy) return
    setBusy(true)
    try {
      if (selected.size > 10 * 1024 * 1024) throw new Error('文件超过10MB。')
      const result = selected.name.toLowerCase().endsWith('.json')
        ? validateArchive({ format: 'chestnut-dialogue', version: 1, characters: characters.map((c) => ({ id: c.id, name: c.locales.zh.title })), sessions: [validateImport(JSON.parse(await selected.text()), characters)], discussions: [], openings: [], progress: [] })
        : decodeArchive(new Uint8Array(await selected.arrayBuffer()))
      setPending(result); setPanel('upload')
    } catch (err) { onError(`导入未完成：${err.message}`) }
    finally { setBusy(false) }
  }
  const saveSettings = () => {
    try { writeSettings(value); onSettings(value); close(); onNotice('模型设置已保存。') }
    catch { onError('设置未保存：浏览器存储不可用。') }
  }
  const restore = () => {
    try { mergeArchive(localStorage, pending, characters); close(); onRestore(); onNotice('已合并到浏览器缓存，原有讨论与不同版本均已保留。') }
    catch (err) { onError(err.message) }
  }
  const content = panel === 'settings' ? <DialogueSettings value={value} onChange={setValue} defaults={defaults} canEdit={canEdit} />
    : panel === 'history' ? <DialogueArchive archive={archive} onResume={onResume ? (discussion) => { onResume(discussion, archive); close() } : null} />
      : panel === 'upload' && pending ? <p>待导入：{pending.sessions.length} 个故事存档、{pending.discussions.length} 段写作讨论、{pending.openings.length} 段固定对话。确认后只合并到浏览器缓存。</p> : null
  const primary = panel === 'settings' ? { id: 'save_settings', label: '保存设置', onSelect: saveSettings }
    : panel === 'upload' ? { id: 'confirm_import', label: '确认导入', onSelect: restore } : null
  return {
    panel, content, close, handle, busy,
    title: { settings: '模型设置', history: '对话记录', upload: '导入预览' }[panel],
    options: primary ? [primary, { id: 'back', label: '返回', onSelect: close }] : null,
    fileInput: <input ref={file} hidden type="file" accept=".zip,application/zip,.json,application/json" aria-label="上传对话ZIP" onChange={(event) => { importFile(event.target.files[0]); event.target.value = '' }} />,
  }
}
