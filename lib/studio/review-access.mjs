import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { fail } from '../narrative/store.mjs'
import { sameOrigin } from '../narrative/access.mjs'
import { verifyRelease } from './release.mjs'

const name = '__Host-chestnut-review'
const ttl = 1800
const denied = () => fail('审阅凭据无效或已到期。', 401)
const digest = value => createHash('sha256').update(value).digest()
const sign = (key, text) => createHmac('sha256', key).update(text).digest('base64url')
const cookie = (value, age) => name + '=' + value + '; Path=/; Max-Age=' + age + '; HttpOnly; Secure; SameSite=Strict'

function policy(req, env) {
  const origin = env.NARRATIVE_REVIEW_ORIGIN
  const key = env.NARRATIVE_REVIEW_KEY
  const raw = env.NARRATIVE_REVIEW_JSON
  if (!origin || origin !== 'https://' + req.headers.host || !/^[A-Za-z0-9_-]{43,128}$/.test(key || '') || !raw) {
    fail('本站没有开放内部审阅。', 404)
  }
  sameOrigin(req)
  if (req.method !== 'GET' && (req.headers.origin !== origin || !/^application\/json(?:;|$)/i.test(req.headers['content-type'] || ''))) {
    fail('请从审阅页面登录。', 403)
  }
  const bundle = verifyRelease(JSON.parse(raw), 'review')
  return { bundle, key, scope: origin + '/' + bundle.sha256 }
}

// A reviewer session can only read its one exported package. It does not
// participate in deploymentAccess, author permissions or API key selection.
export function reviewRequest(req, res, env = process.env, now = Math.floor(Date.now() / 1000)) {
  const { bundle, key, scope } = policy(req, env)
  if (req.method === 'DELETE') {
    res.setHeader('Set-Cookie', cookie('', 0))
    return { signedOut: true }
  }
  if (req.method === 'POST') {
    const supplied = req.body?.key
    if (typeof supplied !== 'string' || !timingSafeEqual(digest(key), digest(supplied))) denied()
    const payload = (now + ttl) + '.' + randomBytes(16).toString('hex')
    res.setHeader('Set-Cookie', cookie(payload + '.' + sign(key, scope + '/' + payload), ttl))
    return { bundle, expiresAt: (now + ttl) * 1000 }
  }
  if (req.method !== 'GET') fail('不支持此操作。', 405)
  const values = (req.headers.cookie || '').split(/;\s*/).filter(part => part.startsWith(name + '='))
  if (values.length !== 1) denied()
  const token = values[0].slice(name.length + 1)
  if (!/^\d{1,12}\.[a-f0-9]{32}\.[\w-]{43}$/.test(token)) denied()
  const [expiry, salt, mac] = token.split('.')
  const expected = sign(key, scope + '/' + expiry + '.' + salt)
  if (+expiry <= now || +expiry > now + ttl || !timingSafeEqual(Buffer.from(expected), Buffer.from(mac))) denied()
  return { bundle, expiresAt: +expiry * 1000 }
}
