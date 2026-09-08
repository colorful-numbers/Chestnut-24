import { useEffect, useState } from 'react'
import { request } from '../../lib/narrative/client.mjs'

function PreviewText({ content }) {
  return <div className="narrative-prose">{content.split(/\n\s*\n/).map((paragraph, i) => <p key={i}>{paragraph}</p>)}</div>
}

export default function EditorReview({ changes, settings, onReviewed, onClose, onRevise, onSaved }) {
  const [documents, setDocuments] = useState(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    request('/api/narrative/documents', { settings }, 'GET').then((value) => setDocuments(value.documents)).catch((err) => setError(err.message))
  }, [settings])
  useEffect(() => {
    if (documents && !changes.some((change) => change.kind === 'document' && documents.find((d) => d.path === change.path)?.revision !== change.revision)) onReviewed()
  }, [documents, changes])
  const save = async (change, index, label) => {
    setSaving(true); setError('')
    try {
      const saved = await request('/api/narrative/documents', { settings, ...change, confirm: true }, change.kind === 'document' ? 'PUT' : 'POST')
      if (saved.path) setDocuments((docs) => [...docs.filter((d) => d.path !== saved.path), saved])
      onSaved(index, label)
    } catch (err) { setError(err.message) }
    finally { setSaving(false) }
  }
  return <div className="narrative-modal" role="dialog" aria-modal="true" aria-label="修改预览"><section className="narrative-settings narrative-review">
    <div className="narrative-heading"><h2>修改预览</h2><button disabled={saving} onClick={onClose}>返回对话</button></div>
    <p>下面是准备写入的具体内容。你可以继续和作品101调整，或逐项确认保存。</p>
    {error && <p role="alert" className="narrative-error">{error}</p>}
    {changes.map((change, index) => {
      const label = change.name || change.path || change.id
      const current = documents?.find((d) => d.path === change.path)
      const conflict = change.kind === 'document' && documents && current?.revision !== change.revision
      return <article className="narrative-review-item" key={`${label}-${index}`}><h3>{change.reason}</h3><details><summary>保存位置</summary><p>{label}</p></details>
        {conflict && <p role="alert">原文已经更新，请返回对话重新核对。当前候选不会覆盖新的内容。</p>}
        <div className="narrative-review-columns"><section><h4>{conflict ? '最新原文' : '修改前'}</h4><PreviewText content={conflict ? current?.content || '文件已不存在' : change.original || '新增内容'} /></section><section><h4>修改后预览</h4><PreviewText content={change.content} /></section></div>
        <button disabled={saving || !documents || conflict} onClick={() => save(change, index, label)}>{saving ? '正在保存…' : '确认保存这项修改'}</button>
      </article>
    })}
    {!changes.length && <p role="status">本轮修改已保存。可以返回对话继续写作。</p>}
    {changes.length > 0 && <button disabled={saving} onClick={onRevise}>继续对话调整</button>}
  </section></div>
}
