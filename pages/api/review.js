import { privateHeaders } from '../../lib/studio/access.mjs'
import { reviewRequest } from '../../lib/studio/review-access.mjs'
import { handleError } from '../../lib/narrative/access.mjs'

export const config = { api: { bodyParser: { sizeLimit: '2kb' } } }
export default function review(req, res) {
  privateHeaders(res)
  try { res.json(reviewRequest(req, res)) }
  catch (error) { handleError(res, error) }
}
