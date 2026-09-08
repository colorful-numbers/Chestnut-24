import { useEffect, useState } from 'react'
import { request } from '../../lib/narrative/client.mjs'

export default function EditorReview({ changes, settings, onReviewed }) {
  const [documents, setDocuments] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => {
    const abort = new AbortController()
    request('/api/narrative/documents', { settings }, 'GET', abort.signal).then((value) => {
      setDocuments(value.documents)
      if (changes.every((change) => change.kind === 'document'
        ? value.documents.find((d) => d.path === change.path)?.revision === change.revision
        : !value.documents.some((d) => d.path === (change.path || `characters/${change.id}/profile.json`)))) onReviewed(changes)
    }).catch((err) => { if (!abort.signal.aborted) setError(err.message) })
    return () => abort.abort()
  }, [changes, settings, onReviewed])
  return <div className="dialog-inline-records">
    {error && <p role="alert">{error}</p>}
    {!documents && !error && <p role="status">正在核对最新原文…</p>}
    {changes.map((change, index) => {
      const label = change.name || change.path || change.id
      const current = documents?.find((d) => d.path === (change.path || `characters/${change.id}/profile.json`))
      const conflict = documents && (change.kind === 'document' ? current?.revision !== change.revision : !!current)
      return <article key={`${label}-${index}`}><h3>{change.reason}</h3><details><summary>保存位置</summary><p>{label}</p></details>
        {conflict && <p role="alert">原文已经更新。请用自定义对话让作品101重新核对后再预览。</p>}
        <div className="narrative-review-columns"><section><h4>修改前</h4><p>{current?.content || change.original || '新增内容'}</p></section><section><h4>修改后</h4><p>{change.content}</p></section></div>
      </article>
    })}
    {!changes.length && <p>当前没有待保存的修改。</p>}
  </div>
}
