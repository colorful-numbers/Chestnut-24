// Run after scripts/motion/build.mjs. Isolated file tests, with no running server.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'

const dir = path.resolve('.next-qa/motion')
const read = name => fs.readFileSync(path.join(dir,name),'utf8')
const channel = process.env.PUPPET_BROWSER_CHANNEL || (process.platform === 'win32' &&
  !fs.existsSync(chromium.executablePath()) ? 'msedge' : '')
const browser = await chromium.launch({headless:true,...(channel && {channel})})
const failures = []
const page = await browser.newPage({viewport:{width:820,height:582}})
await page.route(/^https?:/,route=>{failures.push(route.request().url());return route.abort()})
page.on('pageerror',error=>failures.push(error.message))
const tick = () => page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
const send = (name,detail) => page.evaluate(([name,detail])=>{
  window.dispatchEvent(new CustomEvent('pin:'+name,{detail}))
},[name,detail])
try {
  for (const {id} of JSON.parse(read('index.json'))) {
    const file = id+(process.env.EXPORT_TEST?'-export':'')+'.html'
    await page.goto(pathToFileURL(path.join(dir,file)).href)
    await page.emulateMedia({reducedMotion:'no-preference'})
    const slide = page.locator('input')
    const sample = () => page.locator('canvas').evaluate(c=>c.toDataURL())
    const buttons = page.locator('button')
    for (const [width,height] of [[280,184],[375,468],[820,582]]) {
      await page.setViewportSize({width,height})
      await tick()
      const box = await page.locator('canvas').boundingBox()
      assert.ok(box.width>=width*.88 && box.height>height*.53)
      assert.ok(await page.evaluate(()=>document.body.scrollWidth<=innerWidth && document.body.scrollHeight<=innerHeight))
      if(width>300) await page.screenshot({path:path.join(dir,id+'-'+width+'.png')})
    }
    const seek = progress => send('viewport',{manual:true,visible:true,progress})
    await seek(.21)
    const a = await sample()
    await seek(.88)
    assert.equal(await slide.inputValue(),'880')
    assert.ok(await sample() !== a,id+' unchanged during scrub')
    await seek(.21)
    assert.ok(await sample() === a,id+' not reversible')
    await send('config',{title:'TEST',marks:false})
    assert.ok(await sample() !== a,id+' did not accept edits')
    await send('config',{})
    await buttons.click()
    await page.waitForFunction(()=>document.querySelector('input').value!=='210')
    await send('viewport',{visible:false})
    const paused = await slide.inputValue()
    await tick()
    assert.equal(await slide.inputValue(),paused)
    await seek(.34)
    await page.emulateMedia({reducedMotion:'reduce'})
    await tick()
    await buttons.click()
    const value = await slide.inputValue()
    await tick()
    assert.equal(value,await slide.inputValue())
    assert.ok(['900','150'].includes(value))
    await slide.press('ArrowRight')
    assert.equal(+await slide.inputValue(),Number(value)+1)
    console.log(file,'passed')
  }
  assert.deepEqual(failures,[])
} finally {
  await browser.close()
}
