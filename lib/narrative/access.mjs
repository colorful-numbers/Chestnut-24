import crypto from 'node:crypto'
import { fail } from './store.mjs'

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
  fail('无法打开作者资料：narrative/access — 请在设置中填写作者访问口令；远程使用需配置NARRATIVE_EDITOR_TOKEN。', 403)
}

export function handleError(res, error) {
  res.status(error.status || 500).json({ error: error.status ? error.message : '操作未完成：narrative/server — 读取或保存失败，请检查服务端文件权限和资料格式。' })
}
