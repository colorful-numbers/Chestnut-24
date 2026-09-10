import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import {pathToFileURL} from 'node:url'
import {MOODS} from '../../lib/puppet/motion.mjs'

const {chromium}=await import(process.env.PUPPET_PLAYWRIGHT ? pathToFileURL(process.env.PUPPET_PLAYWRIGHT).href : 'playwright')
const browser=await chromium.launch({headless:true,channel:process.env.PUPPET_BROWSER_CHANNEL || 'msedge'})
const base=process.env.PUPPET_TEST_URL || 'http://localhost:3000'
const output=await fs.mkdtemp(path.join(os.tmpdir(),'chestnut-sample-'))
const context=await browser.newContext({viewport:{width:1440,height:900}})
// A saved still-art preference must not silently disable this explicit test page.
await context.addInitScript(()=>localStorage.setItem('chestnut-character-motion','off'))
const page=await context.newPage(), errors=[], requests=[]
page.on('pageerror',error=>errors.push(error.message))
page.on('request',request=>requests.push(new URL(request.url()).pathname))
const ready='canvas[data-ready="true"]'
const pose=()=>page.locator('[data-pose="smile"]').textContent().then(Number)
try {
  assert.equal((await page.goto(`${base}/cast/sample`)).status(),200)
  await page.waitForSelector(ready)
  const canvas=await page.locator(ready).elementHandle()
  assert.equal(await canvas.getAttribute('data-model'),'artifact101')
  assert.equal(await page.locator('[aria-label="下一表情状态"] button').count(),7)
  await page.getByText('实际绘制参数',{exact:true}).click()
  assert.ok(await page.getByLabel('视线跟随指针',{exact:true}).isChecked())
  assert.ok(await page.getByLabel('手势跟随指针',{exact:true}).isChecked())
  const pointAt=async(x,y)=>{
    const box=await canvas.boundingBox()
    const scale=Math.min(box.width/1024,box.height/1536)
    await page.mouse.move(box.x+(box.width-1024*scale)/2+x*scale,box.y+(box.height-1536*scale)+y*scale)
    await page.waitForTimeout(900)
  }
  await pointAt(220,180)
  const left=await page.locator('[data-pose="lookX"]').textContent().then(Number)
  assert.ok(left<-0.6)
  assert.ok(Number(await page.locator('[data-pose="wristTurn"]').textContent())<-0.6)
  await page.screenshot({path:path.join(output,'pointer-left-up.png')})
  await pointAt(870,660)
  assert.ok(Number(await page.locator('[data-pose="lookX"]').textContent())>0.6)
  assert.ok(Number(await page.locator('[data-pose="fingerCurl"]').textContent())>0.5)
  await page.screenshot({path:path.join(output,'pointer-right-down.png')})
  await page.getByLabel('手势跟随指针',{exact:true}).uncheck()
  await pointAt(870,660)
  assert.ok(Math.abs(Number(await page.locator('[data-pose="wristTurn"]').textContent()))<0.03)
  await page.getByLabel('手势跟随指针',{exact:true}).check()
  await page.getByLabel('放大面部',{exact:true}).check()
  await pointAt(740,490)
  assert.ok(Number(await page.locator('[data-pose="lookX"]').textContent())>0.4)
  await page.screenshot({path:path.join(output,'pointer-zoom.png')})
  await page.getByLabel('放大面部',{exact:true}).uncheck()
  console.log('Independent iris tracking, cursor-driven hand joints and zoomed pointer coordinates passed.')
  await page.getByRole('combobox',{name:'播放速度'}).selectOption('0.1')
  await page.getByRole('button',{name:'开心',exact:true}).click()
  await page.waitForFunction(()=>{
    const value=Number(document.querySelector('[data-pose="smile"]')?.textContent)
    return value>0.08 && value<0.9
  })
  await page.getByRole('button',{name:'暂停动画',exact:true}).click()
  await page.waitForTimeout(160)
  const intermediate=await pose(), frozen=await canvas.evaluate(node=>node.toDataURL())
  assert.ok(intermediate>0 && intermediate<1)
  await page.getByLabel('放大面部',{exact:true}).check()
  await page.screenshot({path:path.join(output,'intermediate-paused.png')})
  await page.getByLabel('放大面部',{exact:true}).uncheck()
  // Zoom changes only the inspection view, not the model's motion clock.
  await page.waitForTimeout(350)
  assert.equal(await pose(),intermediate)
  assert.equal(await canvas.evaluate(node=>node.toDataURL()),frozen)
  await page.getByRole('button',{name:'疲倦',exact:true}).click()
  await page.waitForTimeout(160)
  assert.equal(await pose(),intermediate,'selecting another target while paused must not snap the pose')
  await page.getByRole('button',{name:'继续动画',exact:true}).click()
  await page.waitForFunction(value=>Number(document.querySelector('[data-pose="smile"]').textContent)<value,intermediate)
  await page.getByRole('combobox',{name:'播放速度'}).selectOption('1')
  const states=[['平静','neutral'],['开心','happy'],['真诚','open'],['专注','focused'],['疲倦','tired'],['疑惑','uncertain'],['淡然','reserved']]
  for(const [label,mood] of states) {
    await page.getByRole('button',{name:label,exact:true}).click()
    await page.waitForFunction(mood=>document.querySelector('canvas')?.dataset.expression===mood,mood)
    await page.waitForFunction(()=>document.querySelector('[data-transition]')?.dataset.transition==='settled')
    assert.ok(Math.abs(await pose()-MOODS[mood].smile)<0.003)
    assert.equal(await canvas.evaluate(node=>node===document.querySelector('canvas')),true)
  }
  console.log('Seven states, real intermediate deformation, slow playback, pause and interruption passed.')
  await page.getByLabel('放大面部',{exact:true}).check()
  await page.screenshot({path:path.join(output,'desktop.png')})
  for(const viewport of [{width:390,height:844},{width:844,height:390}]) {
    await page.setViewportSize(viewport)
    for(const [label] of states)await page.getByRole('button',{name:label,exact:true}).click()
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
    await page.screenshot({path:path.join(output,`sample-${viewport.width}.png`),fullPage:true})
  }
  assert.equal(requests.filter(url=>url.endsWith('/texture.webp')).length,1)
  assert.equal(requests.filter(url=>url.includes('/expression-')).length,0)
  assert.equal(requests.filter(url=>url.startsWith('/api/narrative/')).length,0)
  assert.equal(await page.evaluate(()=>localStorage.getItem('chestnut-character-motion')),'off')
  console.log('Responsive controls, one texture, no expression portraits or provider calls passed.')
  const reduced=await browser.newContext({reducedMotion:'reduce'})
  const reducedPage=await reduced.newPage()
  await reducedPage.goto(`${base}/cast/sample`)
  await reducedPage.waitForSelector('[data-renderer-status="reduced-motion"]')
  assert.equal(await reducedPage.locator('canvas').count(),0)
  await reducedPage.getByRole('button',{name:'在此页启用动画测试',exact:true}).click()
  await reducedPage.waitForSelector(ready)
  await reduced.close()
  const failed=await browser.newContext(), failedPage=await failed.newPage()
  await failedPage.route('**/characters/models/**/texture.webp',route=>route.abort())
  await failedPage.goto(`${base}/cast/sample`)
  await failedPage.waitForSelector('[data-renderer-status="error"]')
  assert.equal(await failedPage.locator('img[src*="expression-"]').count(),0)
  await failedPage.unroute('**/characters/models/**/texture.webp')
  await failedPage.getByRole('button',{name:'重新载入模型',exact:true}).click()
  await failedPage.waitForSelector(ready)
  await failed.close()
  assert.deepEqual(errors,[])
  console.log(JSON.stringify({output,intermediate,errors,status:'passed'},null,2))
} finally {await browser.close()}
