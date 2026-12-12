import Head from 'next/head'
import { useEffect, useState } from 'react'
import Stage from '../components/story/Stage'
import { download, request } from '../lib/narrative/client.mjs'

export default function Screening() {
  const [key, setKey] = useState('')
  const [session, setSession] = useState(null)
  const [cursor, setCursor] = useState({ frame: 0 })
  const [notes, setNotes] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(true)
  const clear = () => { setSession(null); setCursor({ frame: 0 }); setNotes(''); setKey('') }
  const access = async method => {
    setBusy(true)
    setMessage('')
    try {
      const result = await request('/api/review', method === 'POST' ? { key } : {}, method)
      clear()
      if (result.bundle) setSession(result)
    } catch (err) {
      if (method !== 'GET' || !err.message.includes('凭据')) setMessage(err.message)
      if (method === 'DELETE') clear()
    } finally { setBusy(false); setKey('') }
  }
  useEffect(() => { access('GET') }, [])
  useEffect(() => {
    if (!session) return
    const expire = () => { clear(); setMessage('会话已到期，请重新登录。') }
    const timer = setTimeout(expire, Math.max(0, session.expiresAt - Date.now()))
    const recheck = () => { if (Date.now() >= session.expiresAt) expire() }
    window.addEventListener('pageshow', recheck)
    window.addEventListener('focus', recheck)
    return () => { clearTimeout(timer); window.removeEventListener('pageshow', recheck); window.removeEventListener('focus', recheck) }
  }, [session])
  const bundle = session?.bundle
  return <main className="cx-wrap cx-screening">
    <Head><title>内部审阅 · 栗世界</title><meta name="robots" content="noindex,nofollow,noarchive" /></Head>
    <div className="cx-shell">
      <div className="cx-header"><h1>内部审阅</h1>
        {bundle && <button className="cx-btn" disabled={busy} onClick={() => access('DELETE')}>退出审阅</button>}</div>
      {message && <div role="status" className="cx-banner">{message}</div>}
      {bundle ? <div className="cx-grid">
        <Stage {...bundle} cursor={cursor} move={setCursor} draft />
        <div className="cx-paper">
          <h2>{bundle.scene.title}</h2>
          <p className="cx-muted">{bundle.credit}</p>
          <small className="cx-path">{bundle.rights} · {bundle.sha256.slice(0, 12)}</small>
          <label className="cx-field">本机审阅意见<textarea rows={6} value={notes} onChange={e => setNotes(e.target.value)} /></label>
          <button className="cx-btn" onClick={() => download('review-notes.json', { sha256: bundle.sha256, notes, cursor })}>下载意见</button>
          <p className="cx-muted">审阅意见不会自动上传。会话在 30 分钟后到期，退出前请下载。</p>
        </div>
      </div> :
        <form className="cx-paper cx-login" onSubmit={event => { event.preventDefault(); access('POST') }}>
          <label className="cx-field">审阅密钥<input type="password" autoComplete="off" required maxLength={128} value={key} onChange={event => setKey(event.target.value)} /></label>
          <button className="cx-btn cx-primary" type="submit" disabled={busy}>进入只读试演</button>
        </form>}
    </div>
  </main>
}
