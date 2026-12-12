// Prepare a fresh, independently deployable directory. Never move files out
// of the artist's checkout, and never copy a working tree wholesale.
import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { documents, profiles, validId } from '../lib/narrative/store.mjs'
import { confirmReaderText, verifyRelease } from '../lib/studio/release.mjs'
import { resolveShot } from '../lib/story-shots.mjs'

const root = fs.realpathSync(process.cwd())
function insist(ok, msg) { if (!ok) throw new Error('Reader build — ' + msg) }

function projectOpening(source) {
  const header = source.match(/^---\r?\n([\s\S]*?)\r?\n---/)
  if (!header) return ''
  const allowed = header[1].split(/\r?\n/).filter(line => /^["']?(title|speaker|defaultExpression|defaultBGM)["']?\s*:/.test(line))
  return '---\n' + allowed.join('\n') + '\n---\n'
}

export function stageReader(files = []) {
  const packages = files.map(file => verifyRelease(JSON.parse(fs.readFileSync(file, 'utf8')), 'reader'))
  insist(new Set(packages.map(bundle => bundle.scene.id)).size === packages.length, 'select one export per scene')
  if (packages.length) {
    const docs = documents(), cast = profiles()
    for (const bundle of packages) confirmReaderText(bundle, docs, cast)
  }
  const build = path.join(root, 'build')
  fs.mkdirSync(build, { recursive: true })
  insist(fs.realpathSync(build) === build, 'output must be a real directory inside this checkout')
  const out = fs.mkdtempSync(path.join(build, 'reader-'))
  function write(name, bytes) {
    const target = path.resolve(out, name)
    insist(target.startsWith(out + path.sep), 'unexpected output path')
    fs.mkdirSync(path.dirname(target), { recursive: true })
    fs.writeFileSync(target, bytes, { flag: 'wx' })
  }
  function read(name) {
    const target = path.resolve(root, name)
    insist(target.startsWith(root + path.sep) && fs.realpathSync(target) === target, 'unexpected source link at ' + name)
    return fs.readFileSync(target)
  }
  function include(dir, allowed) {
    if (!fs.existsSync(dir)) return
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const name = dir + '/' + entry.name
      if (entry.isDirectory()) include(name, allowed)
      else if (entry.isFile() && allowed.test(name)) write(name, read(name))
    }
  }
  for (const file of ['package-lock.json', 'VERSION', 'RIGHTS.md', 'LICENSE', 'next.config.js', 'postcss.config.js',
    'tailwind.config.js', 'data/siteContent.js', 'data/characters/index.js', 'public/favicon.ico']) {
    write(file, read(file))
  }
  const pkg = JSON.parse(read('package.json'))
  pkg.scripts = { build: 'next build', start: 'next start' }
  write('package.json', JSON.stringify(pkg, null, 2))
  write('reader-only.json', JSON.stringify({ packages }, null, 2))
  include('pages', /^pages\/(?!api\/(?:studio\/|narrative\/documents\.js)|studio\.js|art-review\.js).*\.js$/)
  include('components', /^components\/(?!studio\/|art\/).*\.jsx?$/)
  include('lib', /^lib\/.*\.(?:m?js|json)$/)
  include('styles', /^styles\/(?!art-review).*\.css$/)
  include('public/fonts', /^public\/fonts\/(?:display|reading|ui)(?:\.woff2|-OFL\.txt)$/)
  include('docs/versions', /\.md$/)
  include('data/definitions', /^data\/definitions\/[a-z0-9-]+\/(?:zh|en)\.md$/)
  include('data/sideStories', /^data\/sideStories\/[a-z0-9-]+\/(?:zh|en)\.md$/)
  include('public', /^public\/(?:music\/[^/]+\.ogg|story-media\/[^/]+\.(?:png|webp|jpg)|animation\/cast\/[a-z0-9-]+\/[^/]+\.png|characters\/(?:[a-z0-9-]+\/(?:expression-[a-z0-9-]+|bg-[a-z0-9-]+|[a-z0-9-]+-main-cg)\.(?:png|webp)|models\/[a-z0-9-]+\/(?:texture\.webp|model\.json)))$/)
  for (const person of profiles()) {
    insist(validId(person.id), 'bad cast id')
    const dir = 'data/narrative/characters/' + person.id + '/'
    write(dir + 'profile.json', JSON.stringify(person, null, 2))
    for (const locale of ['zh', 'en']) {
      const name = dir + 'opening/' + locale + '/index.md'
      if (fs.existsSync(name)) write(name, projectOpening(read(name).toString('utf8')))
    }
  }
  for (const item of packages) {
    const shots = [...item.shots, ...item.routes.flatMap(route => route.beats.map(beat => beat.shot))].filter(Boolean)
    const media = [item.scene.media, item.art?.backgroundUrl, item.art?.portraitUrl,
      ...shots.flatMap(shot => {
        const visual = resolveShot(null, null, null, shot)
        return [visual.backgroundUrl, visual.portraitUrl]
      }),
      ...item.people.map(person => person.mainCg), ...item.routes.flatMap(route => route.beats.map(beat => beat.expression))]
    for (const url of media.filter(Boolean)) insist(fs.existsSync(path.join(out, 'public', url)), 'missing runtime media ' + url)
  }
  return out
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url))) {
  const staged = stageReader(process.argv.slice(2))
  console.info('Building reader from ' + staged)
  const env = { ...process.env, NEXT_TELEMETRY_DISABLED: '1' }
  for (const key of Object.keys(env)) if (/^(?:NARRATIVE_|CHESTNUT_|NEXT_PUBLIC_)/.test(key)) delete env[key]
  const next = createRequire(import.meta.url).resolve('next/dist/bin/next')
  const result = spawnSync(process.execPath, [next, 'build'], { cwd: staged, stdio: 'inherit', env })
  if (result.error) throw result.error
  if (result.status) process.exit(result.status)
  const verify = fileURLToPath(new URL('./verify-reader.mjs', import.meta.url))
  const audit = spawnSync(process.execPath, [verify], { cwd: staged, stdio: 'inherit', env })
  if (audit.error) throw audit.error
  insist(audit.status === 0, 'the staged reader did not pass verification')
  console.info('Reader ready at ' + staged)
}
