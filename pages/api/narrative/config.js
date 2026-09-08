export default function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).end()
  res.setHeader('Cache-Control', 'no-store')
  res.json({ ...deploymentAccess(req), baseURL: process.env.NARRATIVE_API_BASE_URL || 'https://api.openai.com/v1', modelA: process.env.NARRATIVE_MODEL_A || '', modelB: process.env.NARRATIVE_MODEL_B || '', hasServerKey: Boolean(process.env.NARRATIVE_API_KEY), requiresToken: deploymentAccess(req).canEdit && Boolean(process.env.NARRATIVE_EDITOR_TOKEN) })
}
import { deploymentAccess } from '../../../lib/narrative/access.mjs'
