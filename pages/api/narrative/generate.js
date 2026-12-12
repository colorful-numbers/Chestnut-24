import { generateEpisode, consultEditor } from '../../../lib/narrative/engine.mjs'
import { deploymentAccess, generationSettings, handleError } from '../../../lib/narrative/access.mjs'
import { runJob } from '../../../lib/narrative/job.mjs'
import { requireStudio } from '../../../lib/studio/access.mjs'

export const config = { api: { bodyParser: { sizeLimit: '1mb' } }, maxDuration: 300 }

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  if (req.method !== 'POST') return res.status(405).end()
  try {
    const publicOnly = !deploymentAccess(req).canEdit
    if (!publicOnly) requireStudio(req, res)
    const body = { ...req.body, settings: generationSettings(req, req.body || {}) }
    return await runJob(req, res, call => body.mode === 'editor'
      ? consultEditor(body, call)
      : generateEpisode(body, call, { publicOnly }), {
      start: publicOnly ? '正在准备公开资料与对话上下文' : '正在读取本地故事，准备对话上下文',
      done: '校验完成，正在排版三行对话',
    })
  } catch (error) { handleError(res, error) }
}
