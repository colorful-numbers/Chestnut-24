import { deploymentAccess, handleError } from '../../../lib/narrative/access.mjs'
import { providerAddress } from '../../../lib/narrative/provider.mjs'

export default function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).end()
  res.setHeader('Cache-Control', 'no-store')
  const access = deploymentAccess(req)
  try {
    res.json({
      ...access, baseURL: providerAddress(process.env.NARRATIVE_API_BASE_URL),
      modelA: process.env.NARRATIVE_MODEL_A || '', modelB: process.env.NARRATIVE_MODEL_B || '',
      hasServerKey: access.canEdit && Boolean(process.env.NARRATIVE_API_KEY),
    })
  } catch (error) { handleError(res, error) }
}
