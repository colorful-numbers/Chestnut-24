export default function DialogueSettings({ value, onChange, defaults, canEdit }) {
  const field = (key) => ({ value: value[key] || '', onChange: (event) => onChange({ ...value, [key]: event.target.value }) })
  return <div className="dialog-inline-fields">
    <p>留空使用站点默认值。密钥只保留在当前浏览器会话。</p>
    <label>API 地址<input {...field('baseURL')} disabled={!canEdit} placeholder={defaults.baseURL || 'https://api.openai.com/v1'} /></label>
    <label>API key<input type="password" autoComplete="off" {...field('apiKey')} placeholder={defaults.hasServerKey ? '已配置站点密钥' : '填写 API key'} /></label>
    <label>A · 角色模型<input {...field('modelA')} placeholder={defaults.modelA || '模型标识'} /></label>
    <label>B · 作品101模型<input {...field('modelB')} placeholder={defaults.modelB || '模型标识'} /></label>
    {canEdit && <label>作者访问口令<input type="password" autoComplete="off" {...field('editorToken')} /></label>}
  </div>
}
