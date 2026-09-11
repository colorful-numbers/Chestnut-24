import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const { chromium } = await import(process.env.PUPPET_PLAYWRIGHT
  ? pathToFileURL(process.env.PUPPET_PLAYWRIGHT).href : 'playwright')
const root = process.cwd()
const base = process.env.PUPPET_TEST_URL || 'http://localhost:3000'
const output = path.join(root,'.next-qa','puppet-qa')
await fs.mkdir(output,{recursive:true})
const rigs = JSON.parse(await fs.readFile(path.join(root,'lib/puppet/rigs.json'),'utf8'))
const browser = await chromium.launch({headless:true, ...(process.env.PUPPET_BROWSER_CHANNEL ? {channel:process.env.PUPPET_BROWSER_CHANNEL} : {})})
const errors = []
const context = await browser.newContext({viewport:{width:1440,height:900}})
await context.addInitScript(()=>{
  localStorage.setItem('chestnut-narrative-settings-v1',JSON.stringify({baseURL:'http://127.0.0.1:4317/v1',modelA:'fixture',modelB:'fixture'}))
  sessionStorage.setItem('chestnut-narrative-credentials-v1',JSON.stringify({apiKey:'local-fixture'}))
})
const page = await context.newPage()
page.on('pageerror',error => errors.push(error.message))
const ready = 'canvas[data-puppet-runtime="decomposed-mesh-2d"][data-ready="true"]'
try {
  for (const route of ['/','/defn','/fragments','/cast','/cast/qi','/cast/artifact101']) {
    const response = await page.goto(`${base}${route}`)
    assert.equal(response.status(),200,route)
    if (route.startsWith('/cast/')) await page.waitForSelector(ready)
  }
  console.log('Routes and both character rigs passed.')
  await page.goto(`${base}/cast/qi`)
  await page.waitForSelector(ready)
  const canvas = await page.locator(ready).elementHandle()
  const first = await canvas.evaluate(node => node.toDataURL())
  await page.mouse.move(120,180)
  await page.waitForTimeout(700)
  assert.notEqual(await canvas.evaluate(node => node.toDataURL()),first)
  await page.screenshot({path:path.join(output,'desktop.png')})
  for (let i = 0; i < 8; i += 1) {
    const expression = await canvas.getAttribute('data-expression')
    if (expression === 'neutral') break
    await page.getByRole('button',{name:'下一句',exact:true}).click()
    await page.waitForTimeout(120)
  }
  await page.waitForFunction(() => document.querySelector('canvas')?.dataset.expression === 'neutral')
  assert.equal(await canvas.evaluate(node => node === document.querySelector('canvas')),true,'expression change must preserve the runtime')
  await page.getByRole('button',{name:'快捷键与设置',exact:true}).click()
  await page.getByRole('button',{name:'静态立绘',exact:true}).click()
  assert.equal(await page.locator('canvas').count(),0)
  await page.reload()
  assert.equal(await page.locator('canvas').count(),0)
  await page.getByRole('button',{name:'快捷键与设置',exact:true}).click()
  await page.getByRole('button',{name:'开启',exact:true}).click()
  await page.waitForSelector(ready)
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.waitForFunction(() => !document.querySelector('canvas'))
  await page.emulateMedia({reducedMotion:'no-preference'})
  await page.waitForSelector(ready)
  console.log('Pointer response, persistent expression changes, saved toggle and live reduced-motion changes passed.')

  const mobile = await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:3})
  const phone = await mobile.newPage()
  phone.on('pageerror',error=>errors.push(error.message))
  await phone.goto(`${base}/cast/qi`)
  await phone.waitForSelector(ready)
  assert.equal(await phone.evaluate(() => document.documentElement.scrollWidth<=innerWidth),true)
  await phone.screenshot({path:path.join(output,'mobile.png')})
  assert.ok(await phone.locator('canvas').evaluate(node => node.width*node.height<=1024*1536))
  await mobile.close()

  const fallback = await browser.newContext()
  const fallbackPage = await fallback.newPage()
  await fallbackPage.route('**/characters/models/**',route=>route.abort())
  await fallbackPage.goto(`${base}/cast/qi`)
  await fallbackPage.waitForSelector('.character-stage__sprite-layer > img')
  await fallbackPage.waitForFunction(() => !document.querySelector('canvas'))
  assert.ok(await fallbackPage.locator('.character-stage__sprite-layer > img').last().evaluate(node=>node.complete && node.naturalWidth>0))
  await fallback.close()
  console.log('Touch layout, backing-store limit and failed-texture fallback passed.')

  // Isolated local fixture imports the same production drawing modules. It is
  // served only by Playwright interception; no diagnostic page ships to users.
  await page.route('**/__puppet-test/*.mjs',async route=>{
    const name = new URL(route.request().url()).pathname.split('/').pop()
    assert.ok(['draw.mjs','motion.mjs','runtime.mjs','bind.mjs','gestures.mjs','hands.mjs','secondary.mjs'].includes(name))
    await route.fulfill({contentType:'text/javascript',body:await fs.readFile(path.join(root,'lib/puppet',name),'utf8')})
  })
  await page.goto(base)
  await page.evaluate(() => { document.body.innerHTML='<canvas id="qa" width="2048" height="1536"></canvas>'; document.body.style.cssText='margin:0;background:#888' })
  const timings = []
  for (const [character, rig] of Object.entries(rigs)) {
    for (const expression of ['neutral','happy','tired','uncertain']) {
      const result = await page.evaluate(async ({character,expression,rig})=>{
        const {drawPuppet} = await import('/__puppet-test/draw.mjs')
        const {createMotion,stepMotion} = await import('/__puppet-test/motion.mjs')
        const image = new Image()
        image.src=rig.atlas
        await image.decode()
        const canvas=document.querySelector('#qa'), ctx=canvas.getContext('2d')
        ctx.clearRect(0,0,canvas.width,canvas.height)
        const state=createMotion(()=>0.5)
        for(let i=0;i<120;i++)stepMotion(state,1/60,{mood:expression,model:rig})
        const start=performance.now()
        drawPuppet(ctx,image,rig,state,character)
        const duration=performance.now()-start
        ctx.save(); ctx.translate(1024,0)
        state.eyeOpen=0; state.hair=9; state.lookX=0.4; state.mouth=0.8;state.mouthOpen=0.8
        drawPuppet(ctx,image,rig,state,character)
        ctx.restore()
        return {duration,data:canvas.toDataURL()}
      },{character,expression,rig})
      await fs.writeFile(path.join(output,`${character}-${expression}.png`),Buffer.from(result.data.split(',')[1],'base64'))
      timings.push({character,expression,ms:Math.round(result.duration*100)/100})
    }
  }
  assert.deepEqual(errors,[])
  console.log(JSON.stringify({renderTimes:timings,output,errors},null,2))
} finally {
  await browser.close()
}
