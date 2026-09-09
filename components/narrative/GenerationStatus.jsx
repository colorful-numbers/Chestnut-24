export default function GenerationStatus({ notice, progress = [] }) {
  const latest = progress.at(-1)
  if (!notice && !progress.length) return null
  return <div className="dialog-window__status" data-dialog-input onClick={event=>event.stopPropagation()}>
    {notice && <span role="status" title={notice}>{notice}</span>}
    {latest && <ol className="dialog-request-log" role="log" aria-label="模型请求进度" aria-live="polite" aria-atomic="true">
      <li title={latest.message}><time>{new Date(latest.at).toLocaleTimeString('zh-CN',{hour12:false})}</time> {latest.message}</li>
    </ol>}
  </div>
}
