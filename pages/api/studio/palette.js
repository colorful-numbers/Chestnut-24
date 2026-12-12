import fs from 'node:fs'
import path from 'node:path'
import { allowStudio } from '../../../lib/studio/access.mjs'

export default function palette(req, res) {
  if (!allowStudio(req, res) || req.method !== 'GET') return res.status(404).end()
  const { id } = req.query
  if (!['sky-cyan', 'golden-hour', 'ocean-dusk'].includes(id)) return res.status(404).end()
  const file = path.join(process.cwd(), 'public/source/imagegen/color-studies-20261127', id + '.webp')
  if (!fs.existsSync(file)) return res.status(404).end()
  res.setHeader('Content-Type', 'image/webp')
  res.send(fs.readFileSync(file))
}
