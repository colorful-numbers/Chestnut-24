import test from 'node:test'
import assert from 'node:assert/strict'
import {paginateDialogue,graphemeOffsets,DEFAULT_SECTION_TITLE} from '../lib/narrative/dialogue.mjs'
import {inspirationFrom,conversationMeta} from '../lib/narrative/inspiration.mjs'
import {readProviderStream,readResultStream} from '../lib/narrative/stream.mjs'
import {consultEditor} from '../lib/narrative/engine.mjs'
import {validateArchive} from '../lib/narrative/archive.mjs'
import {complete} from '../lib/narrative/provider.mjs'

const bytes=new TextEncoder()
const chunks=text=>new ReadableStream({start(controller){for(const byte of bytes.encode(text))controller.enqueue(new Uint8Array([byte]));controller.close()}})
test('pagination preserves all Chinese, whitespace, long words and complete graphemes',()=>{
  const text=('话题 A 👨‍👩‍👧‍👦 é\n\n这是一段测试。\n'+ 'verylongword'.repeat(5)).repeat(8)
  const offsets=graphemeOffsets(text)
  for (const width of [12,30,70]) {
    const pages=paginateDialogue(text,candidate=>graphemeOffsets(candidate).length-1<=width*3)
    assert.equal(pages.map(p=>p.text).join(''),text)
    for(const page of pages) {assert.ok(offsets.includes(page.start));assert.ok(offsets.includes(page.end));assert.ok(graphemeOffsets(page.text).length-1<=width*3)}
  }
})
test('section changes require an explicit topic change; opening keeps the initial title',()=>{
  assert.equal(conversationMeta({title:'new',topicChanged:false},'old').sectionTitle,'old')
  assert.equal(conversationMeta({title:'new',topicChanged:true},'old').sectionTitle,'new')
  assert.equal(conversationMeta({sectionTitle:'new',topicChanged:true},DEFAULT_SECTION_TITLE,true).sectionTitle,DEFAULT_SECTION_TITLE)
  assert.equal(conversationMeta({placeholder:'  说说\n那个细节  '}).placeholder,'说说 那个细节')
})
test('opening inspiration uses a bounded actual story passage with provenance',()=>{
  const passage='这一句是已有故事中的文字。'.repeat(300)
  const seed=inspirationFrom([{path:'prompts/editor.md',content:'不要使用'.repeat(400)},{path:'characters/qi/opening/zh/story.md',content:passage}],()=>0.5)
  assert.equal(seed.path,'characters/qi/opening/zh/story.md')
  assert.ok(Array.from(seed.text).length>=1000 && Array.from(seed.text).length<=2000)
  assert.ok(passage.includes(seed.text))
  assert.equal(inspirationFrom([]),null)
})
test('SSE handles split UTF8 and reports content counts without exposing reasoning',async()=>{
  const events=[{choices:[{delta:{reasoning_content:'PRIVATE'}}]},{choices:[{delta:{content:'{"reply":"你好👋"}'}}]},{choices:[{delta:{},finish_reason:'stop'}]}]
  const stream=events.map(e=>`data: ${JSON.stringify(e)}\r\n\r\n`).join('')+'data: [DONE]\n\n'
  const counts=[]
  assert.equal(await readProviderStream(chunks(stream),count=>counts.push(count)),'{"reply":"你好👋"}')
  assert.ok(counts.every(Number.isInteger))
  await assert.rejects(()=>readProviderStream(chunks('data: {"choices":[{"delta":{"content":"partial"}}]}\n\n')),/未正常完成/)
})
test('NDJSON handles progress, full result, cancellation and truncated responses',async()=>{
  const progress=[]
  const result=await readResultStream(chunks('{"type":"progress","message":"等待远程服务"}\n{"type":"result","value":{"reply":"完成"}}\n'),e=>progress.push(e))
  assert.equal(result.reply,'完成');assert.equal(progress.length,1)
  await assert.rejects(()=>readResultStream(chunks('{"type":"progress","message":"等待"}\n')),/没有收到完整结果/)
  const controller=new AbortController();controller.abort()
  await assert.rejects(()=>readResultStream(chunks(''),null,controller.signal),{name:'AbortError'})
})
test('automatic editor opening supplies actual inspiration and cannot propose writes',async()=>{
  let context
  const result=await consultEditor({opening:true,history:[],draft:{changes:[{path:'preserved'}]}},async(agent,system,value)=>{
    context=value
    return {reply:'一起谈谈这个细节。',questions:[],suggestions:[{path:'untrusted',content:'must not apply'}],topicChanged:true,sectionTitle:'unexpected',preserveDraft:false}
  })
  assert.ok(context.inspiration.text.length>=200)
  assert.equal(context.opening,true)
  assert.equal(result.sectionTitle,DEFAULT_SECTION_TITLE)
  assert.equal(result.preserveDraft,true)
  assert.deepEqual(result.suggestions,[])
})
test('ZIP validation retains page offsets and conversation metadata',()=>{
  const archive=validateArchive({format:'chestnut-dialogue',version:1,characters:[],sessions:[],openings:[],
    discussions:[{messages:[{role:'assistant',text:'你好',sectionTitle:'话题A',placeholder:'再说说A？',emotion:'happy'}]}],
    progress:[{key:'chestnut-dialogue-progress-v2:qi:zh',value:{node:'beat-0',line:0,offset:24,history:[{node:'beat-0',line:0,offset:0,end:24}]}}]})
  assert.equal(archive.discussions[0].messages[0].placeholder,'再说说A？')
  assert.equal(archive.discussions[0].messages[0].emotion,'happy')
  assert.equal(archive.progress[0].value.offset,24)
  assert.equal(archive.progress[0].value.history[0].end,24)
})
test('provider progress follows the actual stream and parsing lifecycle',async()=>{
  const progress=[]
  const stream='data: '+JSON.stringify({choices:[{delta:{content:'{"reply":"好了"}'},finish_reason:'stop'}]})+'\n\n'
  const result=await complete('B','test',{}, {baseURL:'http://localhost:4317/v1',apiKey:'fixture',modelB:'fixture'},async(url,options)=>{
    assert.equal(JSON.parse(options.body).stream,true)
    return new Response(chunks(stream),{headers:{'Content-Type':'text/event-stream'}})
  },{onProgress:e=>progress.push(e.stage)})
  assert.equal(result.reply,'好了')
  assert.deepEqual([...new Set(progress)],['sending','waiting','receiving','parsing','validating'])
})
