import { publicAtlas } from '../../../lib/atlas-loader'
import { handleError } from '../../../lib/narrative/access.mjs'
import { requireStudio } from '../../../lib/studio/access.mjs'
import { studioCatalog } from '../../../lib/studio/catalog.mjs'
import { reviewChange } from '../../../lib/studio/approval.mjs'

export default function library(req, res) {
  try {
    requireStudio(req, res)
    if (req.method === 'GET') return res.json(studioCatalog(publicAtlas()))
    if (req.method !== 'POST') return res.status(405).end()
    const result = reviewChange(req.body, publicAtlas())
    if (req.body.action === 'save') result.catalog = studioCatalog(publicAtlas())
    return res.json(result)
  } catch (error) { handleError(res, error) }
}
