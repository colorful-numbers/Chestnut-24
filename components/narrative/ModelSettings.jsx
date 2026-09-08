import { useState } from 'react'
import { writeSettings } from '../../lib/narrative/client.mjs'

export default function ModelSettings({ settings, defaults, canEdit, onSave, onClose }) {
  const [value, setValue] = useState(canEdit ? settings : { ...settings, baseURL: '', editorToken: '' })
  const [error, setError] = useState('')
  const field = (key) => ({ value: value[key] || '', onChange: (e) => setValue({ ...value, [key]: e.target.value }) })
  return <div className="narrative-modal" role="dialog" aria-modal="true" aria-label="模型设置">
    <form className="narrative-settings" onSubmit={(e) => {
      e.preventDefault()
      try { writeSettings(value); onSave(value); onClose() } catch { setError('设置未保存：narrative/storage — 浏览器存储不可用，请允许本站保存数据。') }
    }}>
      <div className="narrative-heading"><h2>模型设置</h2><button type="button" onClick={onClose}>关闭</button></div>
      <p>留空使用服务端默认值。密钥仅保留在当前浏览器会话。{!canEdit && '网页版使用站点指定的模型服务，续写只保存到浏览器缓存。'}</p>
      <label>API 地址<input {...field('baseURL')} disabled={!canEdit} placeholder={defaults.baseURL || 'https://api.openai.com/v1'} /></label>
      <label>API key<input type="password" autoComplete="off" {...field('apiKey')} placeholder={defaults.hasServerKey ? '已配置服务端密钥' : '填写你的 API key'} /></label>
      <label>A · 角色模型<input {...field('modelA')} placeholder={defaults.modelA || '使用接口支持的模型标识'} /></label>
      <label>B · 作品101模型<input {...field('modelB')} placeholder={defaults.modelB || '使用接口支持的模型标识'} /></label>
      {canEdit && <label>作者访问口令<input type="password" autoComplete="off" {...field('editorToken')} placeholder="本地部署默认无需口令" /></label>}
      <p>使用支持 JSON 输出的 Chat Completions 兼容接口。生成时，相关故事与对话会发送至所配置的服务。</p>
      {error && <p role="alert">{error}</p>}
      <button type="submit">保存设置</button>
    </form>
  </div>
}
