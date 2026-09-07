import { documents, saveDocument, createCharacter, validId, fail } from '../../../lib/narrative/store.mjs'
import { requireAuthor, handleError } from '../../../lib/narrative/access.mjs'

export const config = { api: { bodyParser: { sizeLimit: '1mb' } } }

export default function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  try {
    requireAuthor(req)
    if (req.method === 'GET') return res.json({ documents: documents() })
    if (req.method === 'PUT') {
      if (req.body.confirm !== true) fail('修改尚未保存：narrative/editor — 请确认本次具体内容。')
      return res.json(saveDocument(req.body.path, req.body.content, req.body.revision))
    }
    if (req.method === 'POST') {
      if (req.body.confirm !== true) fail('内容尚未保存：narrative/editor — 请确认本次具体内容。')
      const { kind, id, name, content, characterId } = req.body
      if (!validId(id)) fail('无法添加：narrative/editor — 标识须为小写字母、数字和连字符。')
      if (kind === 'character') return res.json(createCharacter(id, name, content))
      if (kind === 'event') return res.json(saveDocument(`events/${id}.md`, content, null))
      if (kind === 'canon' && validId(characterId)) return res.json(saveDocument(`characters/${characterId}/canon/${id}.md`, content, null))
      fail('无法添加：narrative/editor — 未识别的文档类型。')
    }
    return res.status(405).end()
  } catch (error) { handleError(res, error) }
}
