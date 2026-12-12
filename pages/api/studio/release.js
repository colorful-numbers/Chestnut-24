import { publicAtlas } from '../../../lib/atlas-loader'
import { handleError } from '../../../lib/narrative/access.mjs'
import { documents } from '../../../lib/narrative/store.mjs'
import { requireStudio } from '../../../lib/studio/access.mjs'
import { studioCatalog } from '../../../lib/studio/catalog.mjs'
import { checkVersion } from '../../../lib/studio/validation.mjs'
import { prepareRelease } from '../../../lib/studio/release.mjs'

export default function release(req, res) {
  try {
    requireStudio(req, res)
    if (req.method !== 'POST') return res.status(405).end()
    const docs = documents()
    const catalog = studioCatalog(publicAtlas(), docs)
    checkVersion(req.body.version, catalog)
    return res.json(prepareRelease(req.body.input, catalog, docs))
  } catch (error) { handleError(res, error) }
}
