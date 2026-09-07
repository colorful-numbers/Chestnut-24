import { fail } from './store.mjs'

export function providerSettings(agent, override = {}, env = process.env) {
  const defaultBase = env.NARRATIVE_API_BASE_URL || 'https://api.openai.com/v1'
  const base = String(override.baseURL || defaultBase).replace(/\/+$/, '')
  let url
  try { url = new URL(base) } catch { fail('无法连接模型：narrative/provider — API地址格式无效。') }
  if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password || url.search || url.hash) fail('无法连接模型：narrative/provider — 地址只允许不含凭据和查询参数的HTTP(S)地址。')
  // Never forward an environment credential to a browser-supplied endpoint.
  const sameBase = base === defaultBase.replace(/\/+$/, '')
  const key = override.apiKey || (sameBase ? env.NARRATIVE_API_KEY : '')
  const model = override[agent === 'A' ? 'modelA' : 'modelB'] || env[`NARRATIVE_MODEL_${agent}`]
  if (!model) fail(`无法生成：narrative/provider — 请在设置或.env.local中填写模型${agent}。`, 422)
  if (!key) fail('无法生成：narrative/provider — 当前API地址没有可用密钥，请在设置中填写。', 422)
  return { base, key, model }
}

export async function complete(agent, system, context, override, fetcher = fetch) {
  const config = providerSettings(agent, override)
  const serialized = JSON.stringify(context)
  if (serialized.length > 250000) fail('无法生成：narrative/context — 上下文超过250000字符，请缩小资料范围；未静默丢弃历史。', 413)
  let response
  try {
    response = await fetcher(`${config.base}/chat/completions`, {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(120000),
      headers: { Authorization: `Bearer ${config.key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: config.model, messages: [{ role: 'system', content: system }, { role: 'user', content: serialized }], response_format: { type: 'json_object' }, stream: false }),
    })
  } catch {
    fail(`生成未完成：narrative/provider ${agent} — 请求超时或连接失败；当前故事未改变。`, 502)
  }
  if (!response.ok) fail(`生成未完成：narrative/provider ${agent} — 接口返回HTTP ${response.status}，请检查模型、额度与接口配置。`, 502)
  let value
  try {
    const envelope = await response.json()
    if (envelope.choices?.[0]?.finish_reason === 'length') throw new Error('truncated')
    value = JSON.parse(envelope.choices?.[0]?.message?.content)
  } catch {
    fail(`生成未完成：narrative/provider ${agent} — 接口未返回完整JSON，请使用支持JSON输出的模型。`, 502)
  }
  return value
}
