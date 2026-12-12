import assert from 'node:assert/strict'

// Run against the same in-memory compiled pages as verify-studio. Do not
// connect this flow to a writing server or to the author's browser profile.
export async function verifyReading({ page, base, button }) {
  const layout = () => page.evaluate(async () => {
    await document.fonts.ready
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    return document.documentElement.scrollWidth - innerWidth
  })
  const visit = async route => {
    await page.goto(base + route, { waitUntil:'networkidle' })
    assert.ok(await layout() <= 1, route + ' overflow')
  }
  const size = async (width,height) => {
    await page.setViewportSize({width,height})
    assert.ok(await layout() <= 1, width + 'px overflow on ' + page.url())
  }
  const click = label => button(label).first().click()
  const media = async reducedMotion => {
    await page.emulateMedia({ reducedMotion })
    await page.waitForFunction(expected => document.documentElement.dataset.motion === expected,
      reducedMotion === 'reduce' ? 'off' : 'on')
  }
  const clear = () => page.evaluate(() => {
    for (const key of ['chestnut-reading-size','chestnut-board-position','chestnut-studio-position']) localStorage.removeItem(key)
  })
  const active = page.locator('.carousel-item[data-active=true] a')
  const viewport = page.locator('.carousel')
  await visit('/')
  await media('no-preference')
  assert.ok(await page.evaluate(() => document.fonts.check('18px ChestnutText') &&
    document.fonts.check('32px ChestnutDisplay') && document.fonts.check('16px ChestnutUI')))
  for (const [width, height] of [[1440,900],[1280,720],[820,1024],[390,844],[320,690],[320,568],[568,320],[844,390]]) {
    await size(width,height)
    const metrics = await page.evaluate(() => {
      const box = cls => document.querySelector(cls).getBoundingClientRect()
      return [box('.read-button').bottom, box('.cover-picture').width, box('.world-hero').height]
    })
    assert.ok(metrics[0] <= height && metrics[1] > 225 && metrics[2] < height*1.15, width+' hero '+metrics.join(','))
  }
  await size(390,844)
  await page.locator('.site-nav__menu').click()
  await page.locator('.site-nav__mobile').waitFor()
  await page.keyboard.press('Escape')
  await page.locator('.site-nav__mobile').waitFor({state:'detached'})
  assert.ok(await page.locator('.site-nav__menu').evaluate(el => el === document.activeElement))
  await page.waitForFunction(() => document.querySelector('.cover-picture').style.getPropertyValue('--pass'))
  const before = await page.locator('.cover-picture').getAttribute('style')
  await page.mouse.move(180,380)
  await page.mouse.wheel(0,270)
  await page.waitForFunction(() => scrollY > 150)
  await page.waitForFunction(prev => document.querySelector('.cover-picture').getAttribute('style') !== prev, before)
  await media('reduce')
  await page.waitForFunction(() => !document.querySelector('.cover-picture').style.getPropertyValue('--pass'))
  await media('no-preference')
  await click('页面动效')
  await page.waitForFunction(() => document.documentElement.dataset.motion === 'off')
  const n = await page.locator('.carousel-dots button').count()
  assert.ok(n > 1 && n <= 5)
  const first = await active.getAttribute('href')
  assert.equal(first, await page.locator('.read-button').getAttribute('href'))
  await viewport.scrollIntoViewIfNeeded()
  await viewport.press('ArrowLeft')
  assert.equal(await page.locator('.carousel-dots button').last().getAttribute('aria-current'),'true')
  await viewport.press('ArrowRight')
  assert.equal(await active.getAttribute('href'),first)
  await click('页面动效')
  await page.waitForFunction(() => document.documentElement.dataset.motion === 'on')
  await viewport.scrollIntoViewIfNeeded()
  const box = await active.boundingBox()
  const x = box.x + box.width*.75, y = box.y + box.height*.5
  await page.mouse.move(x,y)
  await page.mouse.down()
  await page.mouse.move(x - box.width*.46,y+2,{ steps:9 })
  await page.mouse.up()
  await page.waitForFunction(() => Number(document.querySelector('.carousel').style.getPropertyValue('--offset')) === 0)
  const next = await active.getAttribute('href')
  assert.notEqual(next,first,'drag must turn exactly one card')
  assert.equal(await page.locator('.carousel-dots button').nth(1).getAttribute('aria-current'),'true')
  assert.equal(new URL(page.url()).pathname,'/','a drag followed the link')
  await viewport.press('End')
  await viewport.press('Home')
  await page.waitForFunction(() => Number(document.querySelector('.carousel').style.getPropertyValue('--offset')) === 0)
  await active.click()
  await page.waitForURL(url => url.pathname === first)
  console.info('Native page scroll, motion preference changes, keyboard wrapping, drag and link activation passed')

  await visit('/fragments/sylph-corridor')
  const paragraph = page.locator('.story-post__body p').first()
  const text = await paragraph.textContent()
  const measure = () => paragraph.evaluate(el => parseFloat(getComputedStyle(el).fontSize))
  const initial = await measure()
  await click('放大字号')
  await click('放大字号')
  await layout()
  assert.equal(await measure(),initial+4)
  await page.reload({waitUntil:'networkidle'})
  assert.equal(await measure(),initial+4)
  assert.equal(await paragraph.textContent(),text)
  await click('恢复默认字号')
  const word = page.locator('p.cx-anchor .definition-term').first()
  const href = await word.getAttribute('href')
  const line = await word.evaluate(el => el.closest('p').id)
  await word.click()
  await page.waitForURL(url => url.pathname === '/defn' && url.hash === new URL(href,base).hash)
  await page.locator('.dictionary-index a.cx-link').waitFor()
  await page.waitForFunction(() => {
    const rect = document.getElementById(location.hash.slice(1))?.getBoundingClientRect()
    return rect && rect.top >= document.querySelector('.site-nav').getBoundingClientRect().bottom - 1 && rect.top < innerHeight
  })
  await page.locator(new URL(href,base).hash + ' .term-heading a').click()
  await page.waitForURL(url => url.hash === '#'+line)
  await page.locator('#'+line+'[data-selected]').waitFor()
  await page.locator('.line-number').nth(1).click()
  await page.waitForURL(url => url.hash === '#line-2')
  await page.locator('.story-post__body .cx-link').click()
  await page.waitForURL(url => url.pathname === '/storyboard' && url.searchParams.get('frame') === '1')
  await page.locator('.cx-line[data-active=true]').getByText('02',{ exact:true }).waitFor()
  console.info('Font resizing, text integrity, term return, line hash and storyboard handoff passed')

  await visit('/storyboard')
  await page.locator('.cx-screen').waitFor()
  const screen = page.locator('.cx-screen')
  const oldY = await page.evaluate(() => scrollY)
  await click('专注阅读')
  await page.locator('.cx-stage[aria-modal=true]').waitFor()
  await page.waitForFunction(() => document.activeElement.matches('.cx-screen'))
  assert.ok(await page.locator('.site-nav').evaluate(el => el.closest('[inert]') !== null))
  await screen.press('ArrowRight')
  await screen.press('Escape')
  await page.locator('.cx-stage[aria-modal=true]').waitFor({state:'detached'})
  await page.waitForFunction(() => !document.querySelector('.site-nav').closest('[inert]'))
  assert.ok(Math.abs(await page.evaluate(() => scrollY)-oldY)<=1)
  assert.ok(await button('专注阅读').evaluate(el => el === document.activeElement))
  await page.locator('.cx-strip button').last().click()
  await page.waitForFunction(() => document.querySelector('.cx-strip button:last-child').getAttribute('aria-pressed') === 'true')
  await page.waitForFunction(() => {
    const track = document.querySelector('.cx-strip')
    return track.lastElementChild.getBoundingClientRect().right <= track.getBoundingClientRect().right+1
  })
  await click('时间线')
  await page.locator('.cx-time').first().click()
  await page.waitForFunction(() => {
    const rect = document.querySelector('.cx-inspector')?.getBoundingClientRect()
    return rect && rect.top >= 0 && rect.top < innerHeight
  })
  await page.locator('button.cx-excerpt').first().click()
  await screen.waitFor()
  await page.waitForFunction(() => document.querySelector('.cx-screen').getBoundingClientRect().top < innerHeight)
  await size(320,690)
  await click('关联图')
  await page.locator('button.cx-point').first().waitFor()
  assert.ok(await page.locator('.cx-point small').evaluateAll(elements => elements.every(el =>
    el.clientWidth >= el.scrollWidth - 1 && el.clientHeight >= el.scrollHeight - 1)))
  const linkedTitle = await page.locator('button.cx-point b').first().textContent()
  await page.locator('button.cx-point').first().click()
  await page.waitForFunction(title => document.querySelector('.cx-center b')?.textContent === title, linkedTitle)
  await click('查看详情')
  assert.equal(await page.locator('.cx-inspector h2').textContent(),linkedTitle)
  await click('分镜')
  await screen.waitFor()
  await page.getByRole('link',{name:'进入创作'}).click()
  await page.locator('.cx-tabs a').waitFor()
  for (const [width,height] of [[320,690],[390,844],[820,1024],[1024,768],[1440,960]]) {
    await size(width,height)
    assert.ok(await page.locator('.cx-tabs').evaluate(el => el.children.length === 8 &&
      el.scrollWidth <= el.clientWidth+1 &&
      Array.from(el.children).every(child => child.scrollWidth <= child.clientWidth+1 && child.clientHeight >= 40)))
  }
  await clear()
  await media('no-preference')
  console.info('Focus and Escape, film strip, timeline handoff and all eight studio tabs passed')

  await visit('/')
  await page.locator('.site-nav a[href="/cast"]').first().click()
  await page.locator('a[href="/cast/qi"]').first().click()
  await page.locator('.dialog-frontispiece img').waitFor()
  await page.locator('canvas.character-puppet[data-ready=true]').waitFor()
  await size(390,844)
  await click('阅读设置')
  await page.locator('.dialog-window__content').waitFor()
  await click('继续故事')
  const draft = page.locator('.dialog-composer textarea')
  const value = '1\n2\n3\n4\n5\n6'
  await draft.fill(value)
  await page.locator('.dialog-composer.is-expanded').waitFor()
  for (const [width,height] of [[390,844],[320,690],[568,320],[844,390],[1440,900]]) {
    await size(width,height)
    assert.ok(await page.evaluate(() => {
      const [choices,controls,box] = ['.dialog-choices','.dialog-controls','.dialog-window']
        .map(selector => document.querySelector(selector).getBoundingClientRect())
      const free = (a,b) => a.bottom <= b.top || a.top >= b.bottom || a.right <= b.left || a.left >= b.right
      return free(choices,controls) && free(box,choices) && free(box,controls) &&
        Math.max(box.bottom,choices.bottom,controls.bottom) <= innerHeight+1 &&
        document.documentElement.scrollHeight <= innerHeight+1
    }), 'Dialogue overlaps at '+width)
  }
  await draft.press('Escape')
  assert.equal(await draft.inputValue(),value)
  await media('reduce')
  await page.locator('canvas.character-puppet').waitFor({state:'detached'})
  await page.locator('img.character-stage__sprite').first().waitFor()
  await media('no-preference')
  console.info('Character rig, inline settings, draft retention and compact playback controls passed')
}
