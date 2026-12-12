import { requireAuthor } from '../narrative/access.mjs'
import { fail } from '../narrative/store.mjs'

export function privateHeaders(res) {
  res.setHeader('Cache-Control', 'private, no-store, max-age=0')
  res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin')
}

export function requireStudio(req, res) {
  privateHeaders(res)
  requireAuthor(req)
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    if (!req.headers.origin || !/^application\/json(?:;|$)/i.test(req.headers['content-type'] || '')) {
      fail('请从本地工作室提交。', 403)
    }
  }
}

export function allowStudio(req, res) {
  try {
    requireStudio(req, res)
    return true
  } catch (error) {
    if (error.status === 403) return false
    throw error
  }
}
