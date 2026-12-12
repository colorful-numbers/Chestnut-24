// Run in the staged reader tree after Next builds, with no author environment.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'

const root = fs.realpathSync(process.cwd())
const read = name => fs.readFileSync(path.join(root, name), 'utf8')
const require = createRequire(import.meta.url)
const json = name => JSON.parse(read(name))
const output = '.next/server/pages/'
const pages = json('.next/server/pages-manifest.json')
const includes = page => Object.hasOwn(pages, page)
for (const font of ['reading', 'ui', 'display']) {
  assert.equal(read('public/fonts/' + font + '.woff2').slice(0, 4), 'wOF2')
  assert.match(read('public/fonts/' + font + '-OFL.txt'), /SIL Open Font License/i)
}
assert.ok(includes('/storyboard') && includes('/review') && includes('/api/review'))
assert.ok(!Object.keys(pages).some(page => /^\/(?:studio|art-review|api\/studio|api\/narrative\/documents)/.test(page)), 'author route in reader build')
for (const entry of fs.readdirSync(root)) assert.doesNotMatch(entry, /^(?:\.env|\.git|\.narrative-local)/)
for (const entry of fs.readdirSync('public', { recursive: true })) {
  assert.doesNotMatch(entry.replaceAll('\\', '/'), /(?:^|\/)(source|rigs|layers)(\/|$)|\.(?:ora|psd|md|blend)$/i)
}
for (const name of fs.readdirSync('data/narrative', { recursive: true })) {
  const file = path.join('data/narrative', name)
  if (!fs.statSync(file).isFile()) continue
  assert.match(name.replaceAll('\\', '/'), /^characters\/[a-z0-9-]+\/(?:profile\.json|opening\/(?:en|zh)\/index\.md)$/)
  if (name.endsWith('.json')) {
    assert.deepEqual(Object.keys(json(file)).sort(), ['id', 'mainCg', 'name', 'summary'])
  } else {
    const metadata = read(file)
    assert.ok(!metadata || /^---\n(?:(?:["']?(?:title|speaker|defaultExpression|defaultBGM)["']?\s*:.*)?\n)*---\n$/.test(metadata), 'opening must be presentation-only')
  }
}

const packages = json('reader-only.json').packages
const atlas = json(output + 'storyboard.json').pageProps
assert.deepEqual(atlas.routes, packages.flatMap(bundle => bundle.routes))
assert.ok(atlas.nodes.every(node => ['scene', 'cast', 'term'].includes(node.kind)))
assert.ok(atlas.rights && atlas.rights.includes('Colorful numbers Lab'))
for (const item of packages) assert.equal(atlas.credits[item.scene.id].sha256, item.sha256)
for (const node of atlas.nodes) {
  if (node.media) assert.ok(fs.statSync(path.join(root, 'public', node.media)).isFile(), 'missing media for ' + node.id)
}

// This would grant author access in a normal checkout. The deployable build
// must keep its read-only boundary even when run directly on localhost.
delete process.env.VERCEL
delete process.env.NETLIFY
process.env.NARRATIVE_DEPLOYMENT_MODE = 'auto'
process.env.NARRATIVE_API_KEY = 'audit-placeholder'
const req = { method: 'GET', headers: { host: 'localhost:3010' }, socket: { remoteAddress: '127.0.0.1' } }
let configuration
const res = { setHeader() {}, json(value) { configuration = value } }
const load = page => require(path.join(root, output, page + '.js'))
await (await load('api/narrative/config')).default(req, res)
assert.equal(configuration.canEdit, false)
assert.equal(configuration.hasServerKey, false)
const cast = await (await load('cast')).getServerSideProps({ req, res, query: {} })
assert.equal(cast.props.canEdit, false)
assert.equal(cast.props.characters.length, atlas.nodes.filter(node => node.kind === 'cast').length)
for (const person of cast.props.characters) {
  const detail = await (await load('cast/[id]')).getServerSideProps({ req, res, params: { id: person.id } })
  assert.equal(detail.props.canEdit, false)
  for (const locale of Object.values(detail.props.character.locales)) {
    assert.deepEqual(locale.lines, {})
    assert.deepEqual(locale.graph, {})
  }
}
console.info('Reader verified with %d cast members, %d public scenes and %d selected routes. Author controls absent on loopback.',
  cast.props.characters.length, atlas.nodes.filter(node => node.kind === 'scene').length, atlas.routes.length)
