import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import {pathToFileURL} from 'node:url'

const {chromium}=await import(process.env.PUPPET_PLAYWRIGHT ? pathToFileURL(process.env.PUPPET_PLAYWRIGHT).href : 'playwright')
const browser=await chromium.launch({headless:true,channel:process.env.PUPPET_BROWSER_CHANNEL || 'msedge'})
const output=await fs.mkdtemp(path.join(os.tmpdir(),'chestnut-gestures-'))
try {
  const page=await browser.newPage(), errors=[]
  page.on('pageerror',error=>errors.push(error.message))
  const rig=JSON.parse(await fs.readFile('public/characters/models/artifact101/model.json','utf8'))
  await page.route('**/__gesture/*.mjs',async route=>{
    const name=new URL(route.request().url()).pathname.split('/').pop()
    assert.ok(['draw.mjs','motion.mjs','bind.mjs','gestures.mjs','secondary.mjs','hands.mjs'].includes(name))
    await route.fulfill({contentType:'text/javascript',body:await fs.readFile(`lib/puppet/${name}`,'utf8')})
  })
  await page.goto(process.env.PUPPET_TEST_URL || 'http://localhost:3000')
  const result=await page.evaluate(async rig=>{
    const {drawPuppet}=await import('/__gesture/draw.mjs')
    const {createMotion,MOODS,stepMotion}=await import('/__gesture/motion.mjs')
    const image=new Image();image.src=rig.atlas;await image.decode()
    const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=1536
    const ctx=canvas.getContext('2d'), images={}, poses={}, renderTimes={}
    for(const [mood,target] of Object.entries(MOODS)) {
      const state={...createMotion(),...target,mouthOpen:target.jawOpen,time:0,energy:0}
      ctx.clearRect(0,0,1024,1536)
      const start=performance.now();drawPuppet(ctx,image,rig,state)
      renderTimes[mood]=Math.round((performance.now()-start)*10)/10
      images[mood]=canvas.toDataURL()
      poses[mood]=state
    }
    const sheet=document.createElement('canvas');sheet.width=1400;sheet.height=1120
    const sheetCtx=sheet.getContext('2d');sheetCtx.fillStyle='#aaa';sheetCtx.fillRect(0,0,1400,1120)
    let i=0
    for(const [mood,url] of Object.entries(images)) {
      const image=new Image();image.src=url;await image.decode()
      const x=i%4*350,y=Math.floor(i/4)*560
      sheetCtx.drawImage(image,0,0,1024,1536,x,y+25,350,525)
      sheetCtx.fillStyle='#111';sheetCtx.font='20px sans-serif';sheetCtx.fillText(mood,x+10,y+23);i++
    }
    const strips={}
    for(const [from,to] of [['tired','focused'],['happy','neutral']]) {
      const state={...createMotion(()=>0.5),...MOODS[from]}
      const strip=document.createElement('canvas');strip.width=1500;strip.height=470
      const paint=strip.getContext('2d');paint.fillStyle='#aaa';paint.fillRect(0,0,1500,470)
      let tile=0
      for(let frame=0;frame<=64;frame++) {
        if([0,16,32,48,64].includes(frame)) {
          ctx.clearRect(0,0,1024,1536);drawPuppet(ctx,image,rig,state)
          paint.drawImage(canvas,0,0,1024,1536,tile*300,20,300,450)
          paint.fillStyle='#111';paint.font='16px sans-serif';paint.fillText(`${from} → ${to}: ${(frame/60).toFixed(2)}s`,tile*300+8,16);tile++
        }
        stepMotion(state,1/60,{mood:to,model:rig},()=>0.5)
      }
      strips[`${from}-${to}`]=strip.toDataURL()
    }
    return {images,sheet:sheet.toDataURL(),poses,strips,renderTimes}
  },rig)
  for(const [name,url] of Object.entries({...result.images,sheet:result.sheet,...result.strips}))
    await fs.writeFile(path.join(output,`${name}.png`),Buffer.from(url.split(',')[1],'base64'))
  assert.equal(new Set(Object.values(result.images)).size,Object.keys(result.poses).length)
  assert.deepEqual(errors,[])
  console.log(JSON.stringify({output,renderTimes:result.renderTimes,errors,status:`rendered ${Object.keys(result.poses).length} deterministic poses`},null,2))
} finally {await browser.close()}
