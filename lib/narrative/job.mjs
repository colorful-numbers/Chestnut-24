import { complete } from './provider.mjs'
import { handleError } from './access.mjs'

// The response contains progress and validated results only. Nothing is
// committed if either model fails, disconnects or returns partial JSON.
export async function runJob(req, res, work, messages = {}) {
  const controller = new AbortController()
  const closed = () => { if (!res.writableEnded) controller.abort() }
  res.on('close', closed)
  const streaming = req.headers.accept?.includes('application/x-ndjson')
  const send = value => {
    if (streaming && !res.destroyed && !res.writableEnded) res.write(JSON.stringify(value) + '\n')
  }
  try {
    if (streaming) {
      res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8')
      res.setHeader('X-Accel-Buffering', 'no')
      res.flushHeaders()
      if (messages.start) send({ type: 'progress', stage: 'context', at: Date.now(), message: messages.start })
    }
    let step = 0
    const call = (agent, system, context, settings) => {
      controller.signal.throwIfAborted()
      step++
      return complete(agent, system, context, settings, fetch, {
        signal: controller.signal,
        onProgress: event => send({ type: 'progress', step, ...event }),
      })
    }
    const value = await work(call)
    if (res.destroyed) return
    if (!streaming) return res.json(value)
    if (messages.done) send({ type: 'progress', stage: 'ready', at: Date.now(), message: messages.done })
    send({ type: 'result', value })
    res.end()
  } catch (error) {
    if (res.destroyed) return
    if (!streaming) return handleError(res, error)
    send({ type: 'error', error: error.status ? error.message : '没有收到完整结果，请稍后重试。' })
    res.end()
  } finally { res.removeListener('close', closed) }
}
