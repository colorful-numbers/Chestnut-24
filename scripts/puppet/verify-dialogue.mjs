import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'
import {pathToFileURL} from 'node:url'

const {chromium}=await import(pathToFileURL(process.env.PUPPET_PLAYWRIGHT).href)
const base=process.env.PUPPET_TEST_URL || 'http://localhost:3100'
const browser=await chromium.launch({headless:true,channel:process.env.PUPPET_BROWSER_CHANNEL || 'msedge'})
const output=path.join(process.cwd(),'.next-qa','puppet-qa')
await fs.mkdir(output,{recursive:true})
const errors=[]
const context=await browser.newContext({viewport:{width:1440,height:900}})
const page=await context.newPage()
page.on('pageerror',e=>errors.push(e.message))
await context.addInitScript(()=>{
  localStorage.setItem('chestnut-dialogue-speed','instant')
  localStorage.setItem('chestnut-narrative-settings-v1',JSON.stringify({baseURL:'http://127.0.0.1:4317/v1',modelA:'fixture',modelB:'fixture'}))
  sessionStorage.setItem('chestnut-narrative-credentials-v1',JSON.stringify({apiKey:'local-fixture'}))
})
const requests=[]
page.on('request',r=>{if(r.url().endsWith('/api/narrative/generate'))requests.push(r.postDataJSON())})
const waitReply=async()=>{
  await page.waitForFunction(()=>{
    const chat=JSON.parse(localStorage.getItem('chestnut-narrative-editor-chat-v1') || '[]')
    return chat.at(-1)?.role==='assistant'
  })
  await page.waitForFunction(()=>document.querySelector('textarea[aria-label="自定义对话"]')?.disabled===false)
}
const inspect=async()=>page.evaluate(()=>{
  const p=document.querySelector('.dialog-window__pages'), box=document.querySelector('.dialog-window')
  const range=document.createRange();range.selectNodeContents(p)
  const rects=[...range.getClientRects()].filter(r=>r.width>0 && r.height>0)
  const tops=[...new Set(rects.map(r=>Math.round(r.top)))]
  const style=getComputedStyle(p)
  return {lines:tops.length,height:p.clientHeight,scroll:p.scrollHeight,lineHeight:parseFloat(style.lineHeight),window:box.getBoundingClientRect().toJSON(),text:p.textContent}
})
try {
  await page.goto(`${base}/cast/artifact101`)
  await waitReply()
  assert.equal(requests.filter(r=>r.opening).length,1)
  await page.waitForSelector('canvas[data-ready="true"]')
  const canvas=await page.locator('canvas').elementHandle()
  assert.equal(await page.locator('.dialog-window__speaker strong').textContent(),'故事之前的')
  assert.equal(await page.getByRole('textbox',{name:'自定义对话'}).getAttribute('aria-description'),'这个细节为什么让她停下来？')
  const log=await page.locator('.dialog-request-log').textContent()
  for(const stage of ['发送消息','等待远程','接收模型','解析模型','校验'])assert.ok(log.includes(stage),stage)
  assert.ok((await page.locator('.dialog-window__status').textContent()).includes('编辑对话已自动保存'))
  const full=await page.evaluate(()=>JSON.parse(localStorage.getItem('chestnut-narrative-editor-chat-v1')).at(-1).text)
  const collected=[]
  for(let i=0;i<100;i++) {
    const result=await inspect()
    assert.ok(result.lines<=3,JSON.stringify(result))
    assert.ok(result.scroll<=result.height+1,JSON.stringify(result))
    collected.push(result.text)
    const next=page.getByRole('button',{name:'下一句',exact:true})
    if(await next.isDisabled())break
    await next.click();await page.waitForTimeout(60)
  }
  assert.equal(collected.join(''),full,'all reply text must be reachable without omissions or duplication')
  const input=page.getByRole('textbox',{name:'自定义对话'})
  const initial=await input.boundingBox()
  await input.click();await page.waitForTimeout(350)
  assert.ok((await input.boundingBox()).width>initial.width*1.5)
  await input.fill('一\n二\n三\n四\n五\n六\n七\n'+'verylongword'.repeat(40))
  await page.waitForTimeout(250)
  const dimensions=await input.evaluate(n=>({height:n.clientHeight,scroll:n.scrollHeight,width:n.clientWidth,scrollWidth:n.scrollWidth,line:parseFloat(getComputedStyle(n).lineHeight)}))
  assert.ok(dimensions.height<=dimensions.line*5+22)
  assert.ok(dimensions.scroll>dimensions.height)
  assert.ok(dimensions.scrollWidth<=dimensions.width+1)
  await input.press('Escape')
  assert.ok((await input.inputValue()).startsWith('一\n二'))
  assert.equal(await page.locator('dialog').count(),0)
  await input.fill('我们换到话题B。')
  await input.press('Control+Enter')
  await waitReply()
  await page.waitForTimeout(250)
  assert.ok((await input.boundingBox()).height<60,'empty input must shrink after sending')
  assert.equal(await canvas.evaluate(n=>n===document.querySelector('canvas')),true,'reply must retain the same character renderer')
  assert.equal(await page.locator('.dialog-window__speaker strong').textContent(),'话题B的转折')
  assert.equal(await input.getAttribute('aria-description'),'话题B中她最在意什么？')
  assert.equal(await page.locator('canvas').getAttribute('data-expression'),'happy')
  assert.equal(requests.at(-1).history.filter(m=>m.text==='我们换到话题B。').length,0,'current message must not be duplicated in history')
  await page.screenshot({path:path.join(output,'dialogue-desktop.png')})
  await page.reload();await waitReply()
  assert.equal(requests.filter(r=>r.opening).length,1,'reload must not send another opening')
  assert.equal(await input.getAttribute('aria-description'),'话题B中她最在意什么？')
  for(const viewport of [{width:390,height:844},{width:844,height:390}]) {
    await page.setViewportSize(viewport)
    await input.click();await input.fill('长输入文字自动换行'.repeat(45));await page.waitForTimeout(400)
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
    const fit=await inspect();assert.ok(fit.lines<=3,JSON.stringify(fit))
    assert.ok(fit.window.height>=fit.lineHeight*3+60,'dialogue window must physically contain all three lines and heading')
    const composerBox=await input.boundingBox()
    assert.ok(composerBox.y>=56 && composerBox.y+composerBox.height<=viewport.height)
    await page.screenshot({path:path.join(output,`dialogue-${viewport.width}.png`)})
  }
  await page.setViewportSize({width:1440,height:900})
  await page.goto(`${base}/cast/qi`)
  await page.getByRole('button',{name:'对话回顾',exact:true}).click()
  await page.getByRole('button',{name:'自定义对话',exact:true}).click()
  const readerInput=page.getByRole('textbox',{name:'自定义对话'})
  await readerInput.fill('请继续这个故事。');await readerInput.press('Control+Enter')
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('chestnut-narrative-sessions-v1') || '[]')[0]?.turns.length===1)
  await page.waitForSelector('canvas[data-ready="true"]')
  const readerCanvas=await page.locator('canvas').elementHandle()
  const expected=await page.evaluate(()=>JSON.parse(localStorage.getItem('chestnut-narrative-sessions-v1'))[0].turns[0].beats.map(b=>b.text).join(''))
  const readReply=async()=>{
    const read=[]
    for(let i=0;i<100;i++) {
      const fit=await inspect();assert.ok(fit.lines<=3);read.push(fit.text)
      const next=page.getByRole('button',{name:'下一句',exact:true})
      if(await next.isDisabled())break
      await next.click();await page.waitForTimeout(60)
    }
    return read.join('')
  }
  assert.equal(await readReply(),expected,'opening-to-generated transition must start with the first passage')
  await page.getByRole('button',{name:'继续询问',exact:true}).click()
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('chestnut-narrative-sessions-v1') || '[]')[0]?.turns.length===2)
  await page.waitForTimeout(100)
  assert.equal(await readerCanvas.evaluate(n=>n===document.querySelector('canvas')),true,'reader turns must also preserve the renderer')
  const second=await page.evaluate(()=>JSON.parse(localStorage.getItem('chestnut-narrative-sessions-v1'))[0].turns[1].beats.map(b=>b.text).join(''))
  assert.equal(await readReply(),second,'consecutive replies must reset to their first page')
  const lastPage=(await inspect()).text
  await page.reload()
  await page.waitForFunction(()=>document.querySelector('.dialog-window__pages')?.textContent?.length>0)
  assert.equal((await inspect()).text,lastPage,'reloading a saved episode must restore its page')
  assert.deepEqual(errors,[])
  console.log(JSON.stringify({openingRequests:requests.filter(r=>r.opening===true).length,pages:collected.length,dimensions,errors,output},null,2))
} finally {await browser.close()}
