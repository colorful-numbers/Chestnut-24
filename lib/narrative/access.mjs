import { fail } from './store.mjs'

export function deploymentAccess(req, env = process.env) {
  const loopback = ['127.0.0.1', '::1', '::ffff:127.0.0.1']
  const localHost = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/
  const headers = req.headers || {}
  const forwardedAddress = headers['x-forwarded-for']
  const canEdit = (!env.NARRATIVE_DEPLOYMENT_MODE || env.NARRATIVE_DEPLOYMENT_MODE === 'auto')
    && process.env.NEXT_PUBLIC_READER_ONLY !== '1'
    && !env.VERCEL && !env.NETLIFY
    && loopback.includes(req.socket?.remoteAddress)
    && localHost.test(headers.host || '')
    && !headers.forwarded && !headers['cf-connecting-ip'] && !headers['x-real-ip']
    && (!headers['x-forwarded-host'] || headers['x-forwarded-host'] === headers.host)
    && (!forwardedAddress || loopback.includes(forwardedAddress))
  return { mode: canEdit ? 'local' : 'preview', canEdit: Boolean(canEdit) }
}

export function sameOrigin(req) {
  const origin = req.headers.origin
  const site = req.headers['sec-fetch-site']
  if (site === 'cross-site') fail('请求被拒绝：narrative/access — 请从本站页面操作。', 403)
  if (origin) {
    let source
    try { source = new URL(origin) } catch { fail('请求被拒绝：narrative/access — 来源地址无效。', 403) }
    const protocol = req.socket?.encrypted ? 'https:' : 'http:'
    if (!['https:', 'http:'].includes(source.protocol) || source.origin !== origin || source.host !== req.headers.host ||
      (deploymentAccess(req).canEdit && source.protocol !== protocol)) {
      fail('请求被拒绝：narrative/access — 请求来源与本站不一致。', 403)
    }
  }
}

export function requireAuthor(req) {
  sameOrigin(req)
  if (!deploymentAccess(req).canEdit) fail('操作不可用：narrative/access — 网页版仅供阅读与续写，不能读取作者资料或写入项目目录。请在本地部署中编辑。', 403)
}

export function generationSettings(req, body) {
  sameOrigin(req)
  if (body.mode === 'editor' || deploymentAccess(req).canEdit) {
    requireAuthor(req)
    return body.settings || {}
  }
  // Public callers may not redirect unpublished model context to their server.
  const settings = body.settings || {}
  const base = (process.env.NARRATIVE_API_BASE_URL || 'https://api.openai.com/v1').replace(/\/+$/, '')
  if (settings.baseURL && (typeof settings.baseURL !== 'string' || settings.baseURL.replace(/\/+$/, '') !== base)) fail('无法续写：narrative/access — 网页版只能使用站点配置的模型服务地址，请在模型设置中恢复站点地址。', 403)
  if (typeof settings.apiKey !== 'string' || !settings.apiKey.trim()) fail('公开阅读需要自己的模型密钥。请在对话回顾中打开模型设置。', 403)
  return { apiKey: settings.apiKey, modelA: settings.modelA, modelB: settings.modelB }
}

export function handleError(res, error) {
  res.status(error.status || 500).json({ error: error.status ? error.message : '操作未完成：narrative/server — 读取或保存失败，请检查服务端文件权限和资料格式。' })
}
