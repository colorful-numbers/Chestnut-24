export default function unavailable(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  res.status(404).end()
}
