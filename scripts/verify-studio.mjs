// Exercise a production Pages Router build entirely in memory. This script
// never starts a server, reads credentials, or saves to the working manuscript.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'

const require = createRequire(import.meta.url)
const { chromium } = await import(process.env.PUPPET_PLAYWRIGHT ? pathToFileURL(process.env.PUPPET_PLAYWRIGHT).href : 'playwright')
const root = fs.realpathSync(process.cwd())
const dist = path.resolve(root, process.env.CHESTNUT_BUILD_DIR || '.next')
const out = path.join(root, '.next-qa', 'studio-smoke')
const build = fs.readFileSync(path.join(dist, 'BUILD_ID'), 'utf8').trim()
const pages = path.join(dist, 'server/pages')
const base = 'http://localhost:3197'
const reviewHost = 'https://screening.test'
const fixture = fs.mkdtempSync(path.join(os.tmpdir(), 'chestnut-ui-'))
const issues = []
const notes = []
fs.mkdirSync(out, { recursive: true })
for (const key of Object.keys(process.env)) if (key.startsWith('NARRATIVE_')) delete process.env[key]
process.env.NARRATIVE_DEPLOYMENT_MODE = 'auto'
process.env.NARRATIVE_API_BASE_URL = 'https://mock.invalid/v1'
process.env.NARRATIVE_MODEL_A = process.env.NARRATIVE_MODEL_B = 'stub'
process.env.NARRATIVE_API_KEY = 'fixture-local-key'
for (const name of ['data/sideStories', 'data/definitions']) fs.cpSync(path.join(root, name), path.join(fixture, name), { recursive: true })
const put = (name, data) => {
  const file = path.join(fixture, name)
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, data)
}
const published = JSON.parse(fs.readFileSync(path.join(pages, 'storyboard.json'))).pageProps.nodes
for (const person of published.filter(item => item.kind === 'cast')) {
  const dir = 'data/narrative/characters/' + person.id
  put(dir + '/profile.json', JSON.stringify({ name: person.title, summary: person.lines[0] || '', mainCg: person.media }))
  if (['artifact101','qi'].includes(person.id)) {
    put(dir + '/opening/zh/index.md', ['---','title: '+person.title,'speaker: '+person.title,
      'defaultExpression: expression-neutral.png','---',''].join('\n'))
  }
  put(dir + '/memory/index.md', '# Test memory\n\nPRIVATE_FIXTURE')
  if (!fs.existsSync(path.join(root, 'public/characters', person.id))) continue
  for (const file of fs.readdirSync(path.join(root, 'public/characters', person.id), { withFileTypes: true }).filter(item => item.isFile())) {
    put('public/characters/' + person.id + '/' + file.name, '')
  }
}
put('data/narrative/events/2199XXXX.md', '---\ncharacters: [qi]\n---\n# Fixture event\n\nFIXTURE_EVENT')
put('data/narrative/prompts/a.md', 'PRIVATE_PROMPT_ACTOR')
put('data/narrative/prompts/b.md', 'PRIVATE_PROMPT_REVIEW')
process.chdir(fixture)
const originalFetch = globalThis.fetch
const dialogueCalls = []
let calls = 0, retryFixture = true, reviewPackage, readerPackage
globalThis.fetch = async (url, params) => {
  assert.equal(url, 'https://mock.invalid/v1/chat/completions')
  calls++
  const input = JSON.parse(JSON.parse(params.body).messages[1].content)
  if (input.test) assert.deepEqual(input, { test: true })
  if (input.media || input.episode) {
    dialogueCalls.push({ request: params.body, auth: params.headers.Authorization })
    const payload = input.media
      ? { title: 'Fixture', elapsedMinutes: 1, beats: [{ speaker: 'A', text: 'A'.repeat(160), expression: 'EMPTY', background: '', bgm: 'none' }] }
      : { approved: true, choices: [{ label: 'OK', action: 'Next' }], occurredEvents: [] }
    return Response.json({ choices: [{ message: { content: JSON.stringify(payload) } }] })
  }
  if (retryFixture && !input.test) {
    retryFixture = false
    return new Response('Fixture unavailable', { status: 503 })
  }
  const value = input.test ? { ok: true } : input.branches ? { reviews: [{ issues: [] }, { issues: ['Test warning'] }, { issues: [] }] } : {
    branches: [1, 2, 3].map(n => ({ title: 'Test route ' + n, evidence: [1], inference: 'Fixture inference', beats: [
      { speaker: 'qi', text: 'Test dialogue ' + n, expression: '/characters/qi/expression-neutral.png' },
      { speaker: '', text: 'Test narration ' + n, expression: '' },
    ] })),
  }
  return Response.json({ choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(value) } }] })
}

function response() {
  const res = new EventEmitter()
  Object.assign(res, {
    statusCode: 200, headers: {}, chunks: [],
    setHeader(name, value) { res.headers[name] = String(value) },
    status(code) { res.statusCode = code; return res },
    json(obj) { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(obj)) },
    send(value) { res.end(value) },
    write(part) { res.chunks.push(Buffer.from(part)) },
    end(part) { if (part) res.write(part); res.writableEnded = true },
    flushHeaders() {},
  })
  return res
}

async function verifyDialogue() {
  const api = (await require(path.join(pages, 'api/narrative/generate.js'))).default
  const run = async (origin, settings, mode = 'reader') => {
    const res = response()
    const headers = { host: new URL(origin).host, origin, 'content-type': 'application/json', accept: 'application/x-ndjson' }
    const body = { characterId: 'qi', viewpointId: 'artifact101', action: 'Hello', readingMinutes: 1, settings, mode }
    await api({ method: 'POST', socket: { remoteAddress: '127.0.0.1' }, headers, body }, res)
    const events = res.chunks.map(chunk => JSON.parse(chunk.toString()))
    if (res.statusCode === 200) {
      assert.equal(events[0].stage, 'context')
      assert.equal(events.at(-2).stage, 'ready')
      assert.equal(events.at(-1).value.choices[0].label, 'OK')
      assert.doesNotMatch(JSON.stringify(events), /PRIVATE_|FIXTURE_EVENT|fixture-local-key/)
    }
    return res.statusCode
  }
  assert.equal(await run(base, {}), 200)
  assert.ok(dialogueCalls.slice(0, 2).every(item => item.auth === 'Bearer fixture-local-key'))
  assert.match(dialogueCalls[0].request, /PRIVATE_FIXTURE/)
  assert.doesNotMatch(dialogueCalls[0].request, /FIXTURE_EVENT/)
  assert.match(dialogueCalls[1].request, /FIXTURE_EVENT/)
  assert.equal(await run(reviewHost, {}), 403)
  assert.equal(await run(reviewHost, { apiKey: 'test-reader' }, 'editor'), 403)
  assert.equal(await run(reviewHost, { apiKey: 'test-reader' }), 200)
  assert.equal(dialogueCalls.length, 4)
  for (const call of dialogueCalls.slice(2)) {
    assert.equal(call.auth, 'Bearer test-reader')
    assert.doesNotMatch(call.request, /PRIVATE_|FIXTURE_EVENT|Fixture child line/)
  }
  console.info('Compiled local and public A/B dialogue, credential isolation and progress messages passed')
}

async function routeBuild(route) {
  const request = route.request()
  const url = new URL(request.url())
  if (![base, reviewHost].includes(url.origin)) return route.abort()
  const name = decodeURIComponent(url.pathname)
  const method = request.method()
  const headers = { ...await request.allHeaders(), host: url.host }
  if (method !== 'GET') headers.origin = url.origin
  const query = Object.fromEntries(url.searchParams)
  const req = { headers, socket: { remoteAddress: '127.0.0.1' }, method, query, body: request.postDataJSON() }
  const res = response()
  const file = (dir, local) => {
    const target = path.resolve(dir, local)
    if (target.startsWith(dir + path.sep) && fs.existsSync(target) && fs.statSync(target).isFile()) return route.fulfill({ path: target })
    notes.push('missing ' + name)
    return route.fulfill({ status: 404, body: '' })
  }
  if (name.startsWith('/api/')) {
    assert.doesNotMatch(request.postData() || '', /blob:|data:image\//, 'local portrait escaped the browser')
    assert.match(name, /^\/api\/[a-z/-]+$/)
    if (name === '/api/studio/palette') {
      const target = 'public/source/imagegen/color-studies-20261127/' + query.id + '.webp'
      assert.match(query.id, /^(sky-cyan|ocean-dusk|golden-hour)$/)
      put(target, fs.readFileSync(path.join(root, target)))
    }
    const api = require(path.join(pages, name.slice(1) + '.js')).default
    await api(req, res)
    if (name === '/api/studio/release' && res.statusCode === 200) {
      const bundle = Buffer.concat(res.chunks).toString()
      if (JSON.parse(bundle).audience === 'reader') readerPackage = bundle
      else reviewPackage = bundle
    }
    return route.fulfill({ status: res.statusCode, body: Buffer.concat(res.chunks), headers: res.headers })
  }
  if (name.startsWith('/_next/data/' + build + '/')) {
    const page = name.slice(('/_next/data/' + build + '/').length, -5)
    if (fs.existsSync(path.join(pages, page + '.json'))) return file(pages, page + '.json')
    const id = page.match(/^cast\/([a-z0-9-]+)$/)?.[1]
    const local = await require(path.join(pages, (id ? 'cast/[id]' : page) + '.js'))
    const result = await local.getServerSideProps({ req, res, query, params: { id } })
    return route.fulfill({ json: { pageProps: result.props, __N_SSP: true } })
  }
  if (name.startsWith('/_next/')) return file(dist, name.slice('/_next/'.length))
  if (/^\/(?:storyboard|review|defn|fragments(?:\/[a-z0-9-]+)?|cast\/sample)?$/.test(name)) {
    return file(pages, (name.slice(1) || 'index') + '.html')
  }
  if (name === '/studio' || name === '/art-review') notes.push('unexpected navigation ' + name)
  return file(path.join(root, 'public'), name.slice(1))
}

const channel = process.env.PUPPET_BROWSER_CHANNEL || (process.platform === 'win32' &&
  !fs.existsSync(chromium.executablePath()) ? 'msedge' : '')
const browser = await chromium.launch({ headless: true, ...(channel ? { channel } : {}) })
const page = await browser.newPage({ viewport: { width: 1440, height: 960 }, serviceWorkers: 'block' })
page.setDefaultTimeout(6000)
page.on('pageerror', err => issues.push(String(err)))
page.on('console', msg => { if (msg.type() === 'error') notes.push(msg.text().slice(0, 250)) })
await page.route('**/*', async route => {
  try { await routeBuild(route) } catch (error) { issues.push(String(error)); await route.abort().catch(() => {}) }
})
const button = (name, base = page) => base.getByRole('button', { name, exact: true })
const click = name => button(name).first().click()
const snap = async (name, width = 1440, height = 960) => {
  await page.setViewportSize({ width, height })
  await page.evaluate(async () => { await document.fonts.ready; await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))) })
  await page.screenshot({ path: path.join(out, name + '.png'), fullPage: true })
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
  assert.ok(overflow <= 1, name + ' horizontal overflow: ' + overflow)
}
const link = name => page.getByRole('link', { name, exact: true }).first().click()
try {
  const { verifyReading } = await import('./verify-reading.mjs')
  await verifyReading({ page, base, button })
  for (const route of ['/', '/defn', '/fragments', '/storyboard']) {
    await page.goto(base + route, { waitUntil: 'networkidle' })
    assert.ok((await page.locator('main').innerText()).length > 4, route)
  }
  await page.getByText('进入创作').waitFor()
  const checkHeader = async () => assert.ok(await page.evaluate(() => {
    return document.querySelector('.cx-header').getBoundingClientRect().top >=
      document.querySelector('.site-nav').getBoundingClientRect().bottom
  }), 'fixed navigation is obscuring the storyboard header')
  await checkHeader()
  await snap('board')
  await snap('mobile-board', 390, 844)
  await checkHeader()
  await page.setViewportSize({ width: 1440, height: 960 })
  await click('后一格')
  await page.locator('.cx-line[data-active="true"]').getByText('02', { exact: true }).waitFor()
  await page.locator('.cx-screen').press('ArrowLeft')
  await page.locator('.cx-line[data-active="true"]').getByText('01', { exact: true }).waitFor()
  await page.locator('.cx-screen').press('Space')
  await page.locator('.cx-line[data-active="true"]').getByText('02', { exact: true }).waitFor()
  await click('时间线')
  await page.locator('.cx-time').first().waitFor()
  await snap('timeline')
  await click('关联图')
  await page.locator('button.cx-point').first().click()
  await snap('graph')
  await snap('mobile-graph', 360, 820)
  await page.setViewportSize({ width: 1440, height: 960 })
  await click('分镜')
  await page.locator('.cx-strip button').nth(1).click()
  await link('阅读全文')
  await page.locator('.story-post__body a.definition-term').first().click()
  await page.locator('.cx-evidence summary').first().click()
  assert.match(await page.locator('.cx-evidence a').first().getAttribute('href'), /#line-\d+$/)
  await page.getByText(/回到《.*》原段/).click()
  await page.waitForURL(/#line-/)
  console.info('Public storyboard, timeline, connections and glossary return passed')
  await link('故事板')
  await link('进入创作')
  await page.getByRole('heading', { name: '创作工作室' }).waitFor()
  await page.locator('.cx-direction summary').click()
  const direction = name => page.locator('.cx-direction').getByRole('combobox', { name, exact: true })
  await direction('画面人物').selectOption('qi')
  await direction('站位').selectOption('left')
  await direction('景别').selectOption('medium')
  await direction('光色').selectOption('daylight')
  await direction('动作').selectOption('idle')
  await page.locator('.cx-actor canvas[data-ready="true"]').waitFor()
  await page.locator('.cx-direction summary').click()
  await snap('shot')
  await click('后一格')
  await page.locator('.cx-actor').waitFor({ state: 'detached' })
  await click('前一格')
  await page.locator('.cx-actor canvas[data-ready="true"]').waitFor()
  await click('固定第1段')
  await click('从此处写分支')
  await page.locator('.cx-writer').waitFor()
  await page.locator('.cx-connection summary').click()
  await click('测试连接')
  await page.getByText(/均通过 JSON 测试/).waitFor()
  assert.equal(calls, 2)
  await page.locator('.cx-connection summary').click()
  await page.getByPlaceholder('年 / 年-月 / 年-月-日').fill('2200-02')
  await click('构思三条路线')
  await click('重试')
  await page.getByText('Test route 2', { exact: true }).first().waitFor()
  assert.equal(await page.locator('.cx-options > button').count(), 3)
  await snap('writer')
  await snap('mobile-writer', 375, 812)
  await page.setViewportSize({ width: 1440, height: 960 })
  await click('试演')
  await page.locator('.cx-caption').getByText('Test dialogue 1').waitFor()
  await click('前一格')
  await page.locator('.cx-choices button').first().waitFor()
  assert.ok(await button('后一格').isDisabled())
  await page.locator('.cx-screen').press('Space')
  assert.ok(await page.locator('.cx-choices button').first().evaluate(node => node === document.activeElement))
  await snap('choices')
  await click('Test route 3')
  await page.locator('.cx-caption').getByText('Test dialogue 3').waitFor()
  await click('路线')
  await page.locator('.cx-lane').nth(1).waitFor()
  await snap('path')
  await snap('path-mobile', 375, 810)
  await page.setViewportSize({ width: 1440, height: 960 })
  await page.locator('.cx-lane').nth(1).locator('.cx-frame').first().click()
  await page.locator('.cx-caption').getByText('Test dialogue 3').waitFor()
  await click('从此处写分支')
  await click('手写')
  await page.getByLabel('第1格', { exact: true }).fill('Fixture child line')
  await click('预览正式记录')
  const dialog = page.getByRole('dialog')
  await dialog.waitFor()
  assert.ok(!fs.existsSync('data/narrative/events/220002XX.md'))
  await click('确认写入本地资料')
  await page.getByText(/已保存至本地/).first().waitFor()
  assert.ok(fs.readFileSync('data/narrative/events/220002XX.md', 'utf8').includes('Fixture child line'))
  await click('设定集')
  await click('核对全书连续性')
  await page.locator('.cx-report').getByText(/两种时间标记待核对/).first().waitFor()
  await snap('bible')
  await click('新人物')
  await page.getByPlaceholder('小写字母、数字、连字符').fill('test-studio')
  await page.getByPlaceholder('对外显示的姓名').fill('Fixture')
  await click('预览修改')
  await dialog.waitFor()
  await click('确认写入本地资料')
  await page.getByText('test-studio', { exact: true }).first().waitFor()
  assert.ok(fs.existsSync('data/narrative/characters/test-studio/profile.json'))
  await snap('mobile-bible', 320, 800)
  await page.setViewportSize({ width: 1440, height: 960 })
  await click('分镜')
  await page.locator('.cx-direction summary').click()
  await direction('画面人物').selectOption('test-studio')
  await page.getByLabel('试用本机立绘').setInputFiles(path.join(root, 'public/characters/qi/expression-neutral.png'))
  await page.locator('.cx-actor img[src^="blob:"]').waitFor()
  await page.locator('.cx-slate').getByText(/临时立绘/).waitFor()
  assert.doesNotMatch(await page.evaluate(() => localStorage.getItem('chestnut-studio-v1')), /blob:|data:image\//)
  await click('审阅与发布')
  await page.locator('.cx-checks input').first().check()
  await page.getByLabel(/加入逐格调度/).check()
  await click('核对放映内容')
  await page.getByText(/尚无可发布的立绘/).waitFor()
  await click('分镜')
  await page.locator('.cx-direction summary').click()
  await click('移除临时立绘')
  await page.locator('.cx-actor img[src^="blob:"]').waitFor({ state: 'detached' })
  await click('恢复场景默认')
  console.info('A new character can use an ephemeral portrait, with no upload, persistence or export')
  await click('审阅与发布')
  await page.locator('.cx-checks input').first().check()
  await page.getByLabel(/加入逐格调度/).check()
  await click('核对放映内容')
  await page.locator('.cx-confirm').waitFor()
  await snap('publish')
  assert.equal(calls, 5)
  assert.equal(JSON.parse(reviewPackage).shots[0].characterId, 'qi')
  assert.equal(JSON.parse(reviewPackage).shots[0].light, 'daylight')
  assert.doesNotMatch(reviewPackage, /PRIVATE_FIXTURE|FIXTURE_EVENT|fixture-local-key|Fixture inference/)
  await page.getByText('工作室草稿备份', { exact: true }).click()
  const downloading = page.waitForEvent('download')
  await click('下载私人备份')
  const backup = fs.readFileSync(await (await downloading).path())
  assert.equal(JSON.parse(backup).routes.length, 4)
  assert.doesNotMatch(backup.toString(), /fixture-local-key|apiKey|settings/)
  const restore = page.getByLabel('读取私人备份')
  await restore.setInputFiles({ name: 'wrong.json', mimeType: 'application/json', buffer: Buffer.from('{}') })
  await page.getByText(/备份格式有误/).waitFor()
  await restore.setInputFiles({ name: 'studio.json', mimeType: 'application/json', buffer: backup })
  assert.ok(await button('恢复本机草稿').isDisabled())
  await page.getByLabel(/已保管当前草稿/).check()
  await click('恢复本机草稿')
  await page.getByText(/已在本机恢复草稿/).waitFor()
  assert.equal(calls, 5)
  console.info('Private backup validation, explicit restoration and credential exclusion passed')
  await click('读者版')
  assert.ok(await page.locator('.cx-checks input').first().isDisabled(), 'an unapproved parent must exclude its child')
  await page.locator('.cx-tabs').getByRole('button', { name: /写分支/ }).click()
  await click('全部 4')
  await page.locator('.cx-options button').filter({ hasText: 'Test route 3' }).click()
  await click('预览正式记录')
  await dialog.waitFor()
  await page.getByLabel(/我已逐条核对/).check()
  await click('确认写入本地资料')
  await dialog.waitFor({ state: 'detached' })
  await click('审阅与发布')
  await click('读者版')
  await page.locator('.cx-checks input').first().check()
  await page.getByLabel(/加入逐格调度/).check()
  await page.getByLabel('创作与素材署名').fill('Fixture credit')
  await click('核对放映内容')
  await page.locator('.cx-confirm').waitFor()
  const release = JSON.parse(readerPackage)
  assert.equal(release.routes.length, 2)
  assert.equal(release.routes[1].parentId, release.routes[0].id)
  assert.doesNotMatch(readerPackage, /PRIVATE_FIXTURE|FIXTURE_EVENT|fixture-local-key|Fixture inference|Test route 1/)
  put('reader-only.json', JSON.stringify({ packages: [release] }))
  const builtPage = await require(path.join(pages, 'storyboard.js'))
  const released = (await builtPage.getStaticProps()).props
  assert.equal(released.credits[release.scene.id].credit, 'Fixture credit')
  assert.equal(released.artwork[release.scene.id].shots[0].characterId, 'qi')
  assert.deepEqual(released.routes, release.routes)
  console.info('Reader package approval, ancestry, selected shots and compiled storyboard ingestion passed')
  await page.locator('.cx-tabs a').first().click()
  await page.locator('main').getByText('场景背景').first().waitFor()
  await snap('review-art')
  console.info('Two model calls, parent and child playback, preview/save, OC and review passed in isolated fixture')
  await page.goto(base + '/storyboard', { waitUntil: 'networkidle' })
  await page.locator('nav a[href="/cast"]').first().click()
  await page.locator('.cast-dossier').first().waitFor()
  assert.equal(await page.locator('.cast-dossier').count(), 5)
  process.env.NARRATIVE_REVIEW_ORIGIN = reviewHost
  process.env.NARRATIVE_REVIEW_JSON = reviewPackage
  process.env.NARRATIVE_REVIEW_KEY = 'x'.repeat(43)
  await page.goto(reviewHost + '/review', { waitUntil: 'networkidle' })
  await page.getByLabel('审阅密钥').fill(process.env.NARRATIVE_REVIEW_KEY)
  await click('进入只读试演')
  await page.locator('.cx-choices button').first().waitFor()
  await page.reload({ waitUntil: 'networkidle' })
  await page.locator('.cx-choices button').first().waitFor()
  await snap('private')
  await click('退出审阅')
  await page.getByLabel('审阅密钥').waitFor()
  console.info('Expiry-scoped read-only login, reload and sign-out passed')
  await verifyDialogue()
  assert.deepEqual(issues, [])
  assert.deepEqual(notes.filter(note => !note.includes('401 (Unauthorized)') && !note.includes('status of 422')), [])
  console.info('No browser errors or page overflow')
} catch (error) {
  console.error('At', page.url(), issues, notes.slice(0, 10))
  await page.screenshot({ path: path.join(out, 'failure.png'), fullPage: true })
  throw error
} finally {
  await browser.close()
  process.chdir(root)
  globalThis.fetch = originalFetch
  assert.ok(fixture.startsWith(path.join(os.tmpdir(), 'chestnut-ui-')))
  fs.rmSync(fixture, { recursive: true })
}
