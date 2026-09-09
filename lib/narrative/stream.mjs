const MAX_RESULT = 2_000_000

export async function readLines(body, visit, signal) {
  const reader = body.getReader(), decoder = new TextDecoder()
  let pending = '', total = 0
  const cancel = () => reader.cancel().catch(()=>{})
  signal?.addEventListener('abort',cancel,{once:true})
  try {
    while (true) {
      if (signal?.aborted) throw new DOMException('Request canceled','AbortError')
      const {done,value} = await reader.read()
      if (done) break
      total += value.byteLength
      if (total > MAX_RESULT) throw new Error('响应未接纳：narrative/stream — 模型响应超过2MB限制。')
      pending += decoder.decode(value,{stream:true})
      let newline
      while ((newline=pending.indexOf('\n')) !== -1) {
        visit(pending.slice(0,newline).replace(/\r$/,''))
        pending=pending.slice(newline+1)
      }
    }
    pending += decoder.decode()
    if (signal?.aborted) throw new DOMException('Request canceled','AbortError')
    if (pending) visit(pending.replace(/\r$/,''))
  } finally { signal?.removeEventListener('abort',cancel); await reader.cancel().catch(()=>{}); reader.releaseLock() }
}

export async function readProviderStream(body, onProgress, signal) {
  let content = '', finish = '', data = []
  const flush = () => {
    if (!data.length) return
    const raw = data.join('\n'); data=[]
    if (raw==='[DONE]') return
    let event
    try { event=JSON.parse(raw) } catch { throw new Error('结果未接纳：narrative/stream — 模型流包含无效JSON。') }
    if (event.error) throw new Error('结果未接纳：narrative/stream — 远程模型返回流错误。')
    const choice=event.choices?.[0]
    if (choice?.finish_reason) finish=choice.finish_reason
    // Never forward reasoning or B's private output to the browser.
    if (typeof choice?.delta?.content==='string') {
      content+=choice.delta.content
      onProgress?.(content.length)
    }
  }
  await readLines(body,line=>{
    if (!line) flush()
    else if (line.startsWith('data:')) data.push(line.slice(5).trimStart())
  },signal)
  flush()
  if (finish!=='stop' || !content) throw new Error('结果未接纳：narrative/stream — 模型输出未正常完成。')
  return content
}

export async function readResultStream(body, onProgress, signal) {
  let result, received=false
  await readLines(body,line=>{
    if (!line.trim()) return
    let event
    try { event=JSON.parse(line) } catch { throw new Error('结果未接纳：narrative/stream — 本地服务返回了无效JSON。') }
    if (event.type==='progress' && typeof event.message==='string') onProgress?.(event)
    if (event.type==='error') throw new Error(event.error)
    if (event.type==='result') { result=event.value; received=true }
  },signal)
  if (!received) throw new Error('结果未接纳：narrative/stream — 连接结束前没有收到完整结果，请重试。')
  return result
}
