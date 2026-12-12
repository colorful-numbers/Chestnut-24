import { useEffect, useState } from 'react'
import { Radio } from 'lucide-react'
import DialogueSettings from '../narrative/DialogueSettings'
import { readSettings, writeSettings, request } from '../../lib/narrative/client.mjs'

export default function AgentPanel({ busy }) {
  const [settings, setSettings] = useState({})
  const [defaults, setDefaults] = useState({})
  const [result, setResult] = useState('')
  const [controller, setController] = useState(null)
  useEffect(() => {
    setSettings(readSettings())
    request('/api/narrative/config', {}, 'GET').then(setDefaults).catch(err => setResult(err.message))
  }, [])
  useEffect(() => () => controller?.abort(), [controller])
  const address = settings.baseURL || defaults.baseURL || ''
  const ready = (settings.apiKey || (defaults.hasServerKey && address === defaults.baseURL)) && (settings.modelB || defaults.modelB)
  const save = () => {
    try {
      writeSettings(settings)
      setResult('已更新本机连接设置。')
    } catch { setResult('无法保存到浏览器，请检查存储设置。') }
  }
  const probe = async () => {
    const run = new AbortController()
    setController(run)
    try {
      const response = await request('/api/studio/branches', { settings, action: 'probe' }, 'POST', run.signal, event => setResult(event.message))
      if (response.ok) setResult('A、B 均通过 JSON 测试。若有更改，请保存设置。')
    } catch (err) { setResult(err.message) }
    finally { setController(null) }
  }
  return <details className="cx-connection">
    <summary><Radio size={16} /> 模型连接 · {ready ? '已配置' : '待设置'}</summary>
    <DialogueSettings value={settings} defaults={defaults} onChange={value => { setSettings(value); setResult('设置尚未保存') }} canEdit />
    <p className="cx-muted">测试向两个模型各发送一次不含作品的请求，可能计费。仅连接可信服务。</p>
    <div className="cx-inline">
      <button className="cx-btn" disabled={busy} onClick={controller ? () => controller.abort() : probe}>{controller ? '取消' : '测试连接'}</button>
      <button className="cx-btn" disabled={busy || Boolean(controller)} onClick={save}>保存设置</button>
    </div>
    <p role="status" className="cx-muted">{result}</p>
  </details>
}
