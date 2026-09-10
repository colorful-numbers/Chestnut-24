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
    assert.ok(['draw.mjs','motion.mjs','bind.mjs'].includes(name))
    await route.fulfill({contentType:'text/javascript',body:await fs.readFile(`lib/puppet/${name}`,'utf8')})
  })
  await page.goto(process.env.PUPPET_TEST_URL || 'http://localhost:3000')
  const result=await page.evaluate(async rig=>{
    const {drawPuppet}=await import('/__gesture/draw.mjs')
    const {createMotion,MOODS}=await import('/__gesture/motion.mjs')
    const image=new Image();image.src=rig.atlas;await image.decode()
    const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=1536
    const ctx=canvas.getContext('2d'), images={}, poses={}
    for(const [mood,target] of Object.entries(MOODS)) {
      const state={...createMotion(),...target,time:0,energy:0}
      ctx.clearRect(0,0,1024,1536)
      drawPuppet(ctx,image,rig,state)
      images[mood]=canvas.toDataURL()
      poses[mood]=state
    }
    const sheet=document.createElement('canvas');sheet.width=1400;sheet.height=1120
    const sheetCtx=sheet.getContext('2d');sheetCtx.fillStyle='#aaa';sheetCtx.fillRect(0,0,1400,1120)
    let i=0
    for(const [mood,url] of Object.entries(images)) {
      const image=new Image();image.src=url;await image.decode()
      const x=i%4*350,y=Math.floor(i/4)*560
      sheetCtx.drawImage(image,200,180,824,1220,x,y+25,350,518)
      sheetCtx.fillStyle='#111';sheetCtx.font='20px sans-serif';sheetCtx.fillText(mood,x+10,y+23);i++
    }
    return {images,sheet:sheet.toDataURL(),poses}
  },rig)
  for(const [name,url] of Object.entries({...result.images,sheet:result.sheet}))
    await fs.writeFile(path.join(output,`${name}.png`),Buffer.from(url.split(',')[1],'base64'))
  assert.equal(new Set(Object.values(result.images)).size,7)
  assert.deepEqual(errors,[])
  console.log(JSON.stringify({output,errors,status:'rendered seven deterministic poses'},null,2))
} finally {await browser.close()}
