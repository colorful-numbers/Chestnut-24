import { fail } from './store.mjs'
import { readProviderStream } from './stream.mjs'

export function providerAddress(address) {
  const base = String(address || 'https://api.openai.com/v1').replace(/\/+$/, '')
  let url
  try { url = new URL(base) } catch { fail('无法连接模型：narrative/provider — API地址格式无效。') }
  if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password || url.search || url.hash) fail('无法连接模型：narrative/provider — 地址只允许不含凭据和查询参数的HTTP(S)地址。')
  return base
}

export function providerSettings(agent, override = {}, env = process.env) {
  const defaultBase = env.NARRATIVE_API_BASE_URL || 'https://api.openai.com/v1'
  const base = providerAddress(override.baseURL || defaultBase)
  // Never forward an environment credential to a browser-supplied endpoint.
  const sameBase = base === defaultBase.replace(/\/+$/, '')
  const key = override.apiKey || (sameBase ? env.NARRATIVE_API_KEY : '')
  const model = override[agent === 'A' ? 'modelA' : 'modelB'] || env[`NARRATIVE_MODEL_${agent}`]
  if (!model) fail(`无法生成：narrative/provider — 请在设置或.env.local中填写模型${agent}。`, 422)
  if (!key) fail('无法生成：narrative/provider — 当前API地址没有可用密钥，请在设置中填写。', 422)
  return { base, key, model }
}

export async function complete(agent, system, context, override, fetcher = fetch, options = {}) {
  const config = providerSettings(agent, override)
  const serialized = JSON.stringify(context)
  if (serialized.length > 250000) fail('无法生成：narrative/context — 上下文超过250000字符，请缩小资料范围；未静默丢弃历史。', 413)
  let response
  const controller = new AbortController()
  const cancel = () => controller.abort()
  options.signal?.addEventListener('abort',cancel,{once:true})
  if (options.signal?.aborted) cancel()
  const timer = setTimeout(cancel,120000)
  const report = (stage,message) => options.onProgress?.({agent,stage,message:`${agent==='A' ? '角色演绎' : '作品101'} · ${message}`,at:Date.now()})
  try {
    report('sending','正在发送消息到远程模型服务')
    const pending = fetcher(`${config.base}/chat/completions`, {
      method: 'POST', redirect: 'error', signal: controller.signal,
      headers: { Authorization: `Bearer ${config.key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: config.model, messages: [{ role: 'system', content: system }, { role: 'user', content: serialized }], response_format: { type: 'json_object' }, stream: true }),
    })
    report('waiting','等待远程模型服务返回')
    response = await pending
    if (!response.ok) fail(`生成未完成：narrative/provider ${agent} — 接口返回HTTP ${response.status}，请检查模型、额度与接口配置。`, 502)
    report('receiving','已连接，正在接收模型结果')
    let content, lastReport=0
    if (response.headers?.get('content-type')?.includes('text/event-stream')) {
      content=await readProviderStream(response.body,count=>{
        if (Date.now()-lastReport>1000) { lastReport=Date.now(); report('receiving',`正在接收模型结果（${count} 字符）`) }
      },controller.signal)
    } else {
      const envelope = await response.json()
      if (['length','content_filter'].includes(envelope.choices?.[0]?.finish_reason)) throw new Error('结果未接纳：narrative/provider — 模型输出被截断或过滤。')
      content = envelope.choices?.[0]?.message?.content
    }
    report('parsing','正在解析模型结果')
    const value=JSON.parse(content)
    report('validating','正在校验对话结构与本地资源')
    return value
  } catch (error) {
    if (error.status) throw error
    fail(`生成未完成：narrative/provider ${agent} — ${controller.signal.aborted ? '请求取消或超过120秒' : response ? '接口未返回完整JSON' : '网络连接失败'}；当前故事未改变。`,502)
  } finally { clearTimeout(timer); options.signal?.removeEventListener('abort',cancel) }
}
