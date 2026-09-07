import { generateEpisode, consultEditor } from '../../../lib/narrative/engine.mjs'
import { requireAuthor, sameOrigin, handleError } from '../../../lib/narrative/access.mjs'

export const config = { api: { bodyParser: { sizeLimit: '1mb' } }, maxDuration: 300 }

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  if (req.method !== 'POST') return res.status(405).end()
  try {
    sameOrigin(req)
    // Both models receive unpublished manuscript material. A supplied provider
    // key must not let an unauthenticated remote caller export that context.
    requireAuthor(req)
    const result = req.body.mode === 'editor' ? await consultEditor(req.body) : await generateEpisode(req.body)
    res.json(result)
  } catch (error) { handleError(res, error) }
}
