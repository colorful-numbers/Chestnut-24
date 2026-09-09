import { useEffect, useRef } from 'react'

export default function GenerationStatus({ notice, progress = [] }) {
  const log = useRef(null)
  useEffect(()=>{ if (log.current) log.current.scrollTop=log.current.scrollHeight },[progress])
  if (!notice && !progress.length) return null
  return <div className="dialog-window__status" data-dialog-input onClick={event=>event.stopPropagation()}>
    {notice && <span role="status">{notice}</span>}
    {progress.length>0 && <ol ref={log} className="dialog-request-log" role="log" aria-label="模型请求进度" aria-live="polite">
      {progress.map((entry,index)=><li key={`${entry.at}-${index}`}><time>{new Date(entry.at).toLocaleTimeString('zh-CN',{hour12:false})}</time> {entry.message}</li>)}
    </ol>}
  </div>
}
