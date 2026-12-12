import { publicAtlas } from '../../../lib/atlas-loader'
import { handleError } from '../../../lib/narrative/access.mjs'
import { fail } from '../../../lib/narrative/store.mjs'
import { runJob } from '../../../lib/narrative/job.mjs'
import { requireStudio } from '../../../lib/studio/access.mjs'
import { studioCatalog } from '../../../lib/studio/catalog.mjs'
import { createBranches } from '../../../lib/studio/factory.mjs'

export const config = { api: { bodyParser: { sizeLimit: '512kb' } }, maxDuration: 300 }

export default async function branches(req, res) {
  try {
    requireStudio(req, res)
    if (req.method !== 'POST') return res.status(405).end()
    return await runJob(req, res, async call => {
      if (req.body?.action === 'probe') {
        for (const agent of ['A', 'B']) {
          const value = await call(agent, 'Reply with the JSON object {"ok":true}.', { test: true }, req.body.settings)
          if (value?.ok !== true) fail('模型 ' + agent + ' 未通过 JSON 格式检查。', 422)
        }
        return { ok: true }
      }
      return createBranches(req.body, studioCatalog(publicAtlas()), call)
    })
  } catch (error) { handleError(res, error) }
}
