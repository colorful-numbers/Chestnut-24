import { generateEpisode, consultEditor } from '../../../lib/narrative/engine.mjs'
import { generationSettings, handleError } from '../../../lib/narrative/access.mjs'

export const config = { api: { bodyParser: { sizeLimit: '1mb' } }, maxDuration: 300 }

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  if (req.method !== 'POST') return res.status(405).end()
  try {
    const body = { ...req.body, settings: generationSettings(req, req.body || {}) }
    const result = body.mode === 'editor' ? await consultEditor(body) : await generateEpisode(body)
    res.json(result)
  } catch (error) { handleError(res, error) }
}
