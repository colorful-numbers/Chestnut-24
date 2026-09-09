import { generateEpisode, consultEditor } from '../../../lib/narrative/engine.mjs'
import { generationSettings, handleError } from '../../../lib/narrative/access.mjs'
import { complete } from '../../../lib/narrative/provider.mjs'

export const config = { api: { bodyParser: { sizeLimit: '1mb' } }, maxDuration: 300 }

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  if (req.method !== 'POST') return res.status(405).end()
  const controller=new AbortController()
  const closed=()=>{if (!res.writableEnded) controller.abort()}
  res.on('close',closed)
  let streaming=false
  const send=value=>{if (!res.destroyed && !res.writableEnded) res.write(`${JSON.stringify(value)}\n`)}
  try {
    const body = { ...req.body, settings: generationSettings(req, req.body || {}) }
    streaming=req.headers.accept?.includes('application/x-ndjson')
    if (streaming) {
      res.setHeader('Content-Type','application/x-ndjson; charset=utf-8')
      res.setHeader('X-Accel-Buffering','no')
      res.flushHeaders()
      send({type:'progress',stage:'context',at:Date.now(),message:'正在读取本地故事，准备对话上下文'})
    }
    const call=(agent,system,context,settings)=>complete(agent,system,context,settings,fetch,{
      signal:controller.signal,onProgress:streaming ? event=>send({type:'progress',...event}) : undefined,
    })
    const result = body.mode === 'editor' ? await consultEditor(body,call) : await generateEpisode(body,call)
    if (streaming) {
      send({type:'progress',stage:'ready',at:Date.now(),message:'校验完成，正在排版三行对话'})
      send({type:'result',value:result}); res.end()
    } else res.json(result)
  } catch (error) {
    if (!res.destroyed) {
      if (streaming) { send({type:'error',error:error.status ? error.message : '操作未完成：narrative/server — 处理对话时发生错误。'});res.end() }
      else handleError(res,error)
    }
  } finally { res.removeListener('close',closed) }
}
