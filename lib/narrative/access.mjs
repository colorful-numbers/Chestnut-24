import crypto from 'node:crypto'
import { fail } from './store.mjs'

export function deploymentAccess(req, env = process.env) {
  const loopback = ['127.0.0.1', '::1', '::ffff:127.0.0.1']
  const localHost = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/
  const headers = req.headers || {}
  const forwardedAddress = headers['x-forwarded-for']
  const canEdit = (!env.NARRATIVE_DEPLOYMENT_MODE || env.NARRATIVE_DEPLOYMENT_MODE === 'auto')
    && !env.VERCEL && !env.NETLIFY
    && loopback.includes(req.socket?.remoteAddress)
    && localHost.test(headers.host || '')
    && !headers.forwarded
    && (!headers['x-forwarded-host'] || localHost.test(headers['x-forwarded-host']))
    && (!forwardedAddress || loopback.includes(forwardedAddress))
  return { mode: canEdit ? 'local' : 'preview', canEdit: Boolean(canEdit) }
}

export function sameOrigin(req) {
  const origin = req.headers.origin
  const site = req.headers['sec-fetch-site']
  if (site === 'cross-site') fail('请求被拒绝：narrative/access — 请从本站页面操作。', 403)
  if (origin) {
    let host
    try { host = new URL(origin).host } catch { fail('请求被拒绝：narrative/access — 来源地址无效。', 403) }
    if (host !== req.headers.host) fail('请求被拒绝：narrative/access — 请求来源与本站不一致。', 403)
  }
}

export function requireAuthor(req) {
  sameOrigin(req)
  if (!deploymentAccess(req).canEdit) fail('操作不可用：narrative/access — 网页版仅供阅读与续写，不能读取作者资料或写入项目目录。请在本地部署中编辑。', 403)
  const expected = process.env.NARRATIVE_EDITOR_TOKEN
  if (expected) {
    const supplied = String(req.headers['x-narrative-token'] || '')
    const a = Buffer.from(expected), b = Buffer.from(supplied)
    if (a.length === b.length && crypto.timingSafeEqual(a, b)) return
  } else {
    const address = req.socket?.remoteAddress || ''
    const host = req.headers.host || ''
    if (['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(address) && /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host)) return
  }
  fail('无法打开作者资料：narrative/access — 请在设置中填写本地部署配置的作者访问口令。', 403)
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
  if (settings.baseURL && settings.baseURL.replace(/\/+$/, '') !== base) fail('无法续写：narrative/access — 网页版只能使用站点配置的模型服务地址，请在模型设置中恢复站点地址。', 403)
  return { apiKey: settings.apiKey, modelA: settings.modelA, modelB: settings.modelB }
}

export function handleError(res, error) {
  res.status(error.status || 500).json({ error: error.status ? error.message : '操作未完成：narrative/server — 读取或保存失败，请检查服务端文件权限和资料格式。' })
}
