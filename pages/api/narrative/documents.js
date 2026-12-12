import { documents, saveDocument, createCharacter, validId, validEventId, validMemoryId, fail } from '../../../lib/narrative/store.mjs'
import { handleError } from '../../../lib/narrative/access.mjs'
import { requireStudio } from '../../../lib/studio/access.mjs'

export const config = { api: { bodyParser: { sizeLimit: '1mb' } } }

export default function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  try {
    requireStudio(req, res)
    if (req.method === 'GET') return res.json({ documents: documents() })
    if (req.method === 'PUT') {
      if (req.body.confirm !== true) fail('修改尚未保存：narrative/editor — 请确认本次具体内容。')
      return res.json(saveDocument(req.body.path, req.body.content, req.body.revision))
    }
    if (req.method === 'POST') {
      if (req.body.confirm !== true) fail('内容尚未保存：narrative/editor — 请确认本次具体内容。')
      const { kind, id, name, content, characterId } = req.body
      if (!(kind === 'event' ? validEventId(id) : kind === 'memory' ? validMemoryId(id) : validId(id))) fail('无法添加：narrative/editor — 人物标识须为小写字母、数字和连字符；记忆使用日期或index，日期支持YYYYMMDD、YYYYMMXX、YYYYXXXX。')
      if (kind === 'character') return res.json(createCharacter(id, name, content))
      if (kind === 'event') return res.json(saveDocument(`events/${id}.md`, content, null))
      if (kind === 'memory' && validId(characterId) && documents().some((doc) => doc.path === `characters/${characterId}/profile.json`)) return res.json(saveDocument(`characters/${characterId}/memory/${id}.md`, content, null))
      fail('无法添加：narrative/editor — 未识别的文档类型。')
    }
    return res.status(405).end()
  } catch (error) { handleError(res, error) }
}
