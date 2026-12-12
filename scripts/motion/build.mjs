// Build standalone HTML. This script never contacts a service or modifies the pin library.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const read = name => fs.readFileSync(path.resolve(here,name),'utf8').trim().replace(/\r\n/g,'\n')
const output = path.resolve(here,'../../.next-qa/motion')
const range = (label,min,max,step,value) => ({label,type:'range',min,max,step,default:value})
const plates = [
  ['flora','花谱','STAFF','花瓣舒展，标题沿五线谱显现。',
    'https://www.youtube.com/watch?v=p-65hw01vgw&t=86s',
    ['#122f45','#fdfcf6','#f8ac34','#208da8']],
  ['contact','潮汐相纸','CONTACT','拖动相纸，让海平线重合。',
    'https://www.youtube.com/watch?v=VEi1_ABHhIM&t=16s',
    ['#182446','#f3f4fa','#fff3d5','#708cca'],{spread:range('相纸倾角',0,2,.05,1)}],
  ['prism','折光','PRISM','镜头打开，光谱穿过取景框。',
    'https://www.youtube.com/watch?v=QxWu3sB9JMA&t=135s',
    ['#12233f','#fbfaf5','#fdaa74','#357992'],{light:range('漏光强度',0,1,.05,.93)}],
  ['spring','远空','SPRING','轻点或横拖画幅，松手时沿惯性展开或收起。',
    'https://developer.apple.com/videos/play/wwdc2023/10158/',
    ['#0c3650','#fffdf8','#ffac47','#49b3e7'],{response:range('回弹速度',5,25,1,12)}],
]
const template = read('plate.html')
fs.mkdirSync(output,{recursive:true})
const index = plates.map(([id,name,mark,description,reference,[ink,paper,accent,sky],extra],i) => {
  const number = '0'+(i+1)
  const controls = {
    title: {type:'text',label:'标题',default:'栗世界'},
    ...(extra?.response ? {} : {seconds:range('播放秒数',1,12,.25,4)}),
    ...extra, marks:{type:'toggle',label:'辅助线',default:true},
  }
  const fields = {
    name,number,mark,description,reference,ink,paper,accent,sky,controls:JSON.stringify(controls),
    tools:read('drawing.js'),painting:read(id+'.js'),player:read('player.js'),
    math:read('../../lib/motion.mjs').replace(/^export /gm,''),
  }
  const html = template.replace(/@(\w+)/g,(all,key)=>fields[key] || all)
  const title = 'Chestnut 24 · '+number+'  '+name+'  /  '+mark+(id==='prism'?'  ·  02':'')
  fs.writeFileSync(path.join(output,id+'.html'),html)
  return {id,title,reference}
})
fs.writeFileSync(path.join(output,'index.json'),JSON.stringify(index,null,2))
console.log('Wrote',index.length,'offline motion studies to',output)
