import { useEffect, useRef, useState } from 'react'
import { Check, FileSearch, X } from 'lucide-react'
import { request } from '../../lib/narrative/client.mjs'

export default function Preview({ input, version, onSaved, label = '预览修改' }) {
  const dialog = useRef()
  const [preview, setPreview] = useState(null)
  const [error, setError] = useState('')
  const [reviewed, setReviewed] = useState(false)
  const [busy, setBusy] = useState(false)
  const fingerprint = JSON.stringify([version, input])
  const fresh = preview?.fingerprint === fingerprint
  useEffect(() => {
    if (preview && fresh && !dialog.current.open) dialog.current.showModal()
  }, [preview, fresh])
  const apply = async save => {
    if (busy || (save && !fresh)) return
    setError(''); setBusy(true)
    try {
      const result = await request('/api/studio/library', {
        action: save ? 'save' : 'preview', version, input,
        ...(save ? { confirm: true, reviewed, token: preview.token } : {}),
      })
      if (save) {
        dialog.current.close()
        onSaved(result)
      } else {
        setReviewed(false)
        setPreview({ ...result, fingerprint })
      }
    } catch (err) { setError(err.message) }
    finally { setBusy(false) }
  }
  return <>
    <button className="cx-btn cx-primary" disabled={busy} onClick={() => apply(false)}><FileSearch size={16} />{label}</button>
    {error && !preview && <p role="alert" className="cx-error">{error}</p>}
    <dialog ref={dialog} className="cx-dialog" onCancel={e => { if (busy) e.preventDefault() }}
      onClose={() => { setPreview(null); setError('') }} aria-label="核对保存内容">
      {preview && <>
        <div className="cx-row"><h2>核对原文与修改</h2>
          <button disabled={busy} aria-label="关闭预览" onClick={() => dialog.current.close()}><X size={18} /></button></div>
        <p className="cx-path">data/narrative/{preview.path}</p>
        <div className="cx-diff">
          <div><h3>当前版本</h3><pre>{preview.original || '新建文件'}</pre></div>
          <div><h3>保存后</h3><pre>{preview.content}</pre></div>
        </div>
        {preview.warnings?.length > 0 && <div className="cx-warning">
          {preview.warnings.map((item, i) => <p key={i}>{item.at ? '第 ' + item.at + ' 格 · ' : ''}{item.message}</p>)}
          <label><input type="checkbox" checked={reviewed} onChange={e => setReviewed(e.target.checked)} /> 我已逐条核对，接受以上差异</label>
        </div>}
        {!fresh && <p className="cx-error">内容已更改，请关闭后重新预览。</p>}
        {error && <p role="alert" className="cx-error">{error}</p>}
        <div className="cx-row">
          <button className="cx-btn" disabled={busy} onClick={() => dialog.current.close()}>继续修改</button>
          <button className="cx-btn cx-primary" disabled={busy || !fresh || (!!preview.warnings?.length && !reviewed)} onClick={() => apply(true)}>
            <Check size={16} />确认写入本地资料</button>
        </div>
      </>}
    </dialog>
  </>
}
