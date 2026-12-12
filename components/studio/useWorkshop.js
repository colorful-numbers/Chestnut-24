import { useEffect, useRef, useState } from 'react'
import { request, readSettings } from '../../lib/narrative/client.mjs'
import { sourceKey } from '../../lib/studio/forms.mjs'
import { emptyWork, restoreWork, WORK_KEY, makeRoute } from '../../lib/studio/drafts.mjs'

export default function useWorkshop() {
  const [catalog, setCatalog] = useState(null)
  const [work, update] = useState(emptyWork)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [loaded, setLoaded] = useState(false)
  const [progress, setProgress] = useState('')
  const runner = useRef(null)
  const connections = useRef(new Map())
  const last = useRef(null)
  const conflict = useRef(false)
  useEffect(() => {
    if (!message) return
    const timeout = setTimeout(() => setMessage(''), 8000)
    return () => clearTimeout(timeout)
  }, [message])
  useEffect(() => {
    const controller = new AbortController()
    try {
      last.current = localStorage.getItem(WORK_KEY)
      update(restoreWork(last.current))
      setLoaded(true)
    } catch (err) { setError(err.message) }
    request('/api/studio/library', {}, 'GET', controller.signal)
      .then(value => { if (!controller.signal.aborted) setCatalog(value) })
      .catch(err => { if (!controller.signal.aborted) setError(err.message) })
    const changed = event => {
      if (event.key === WORK_KEY && event.newValue !== last.current) {
        conflict.current = true
        setError('其他窗口更新了草稿。本页暂停保存，请备份后刷新。')
      }
    }
    window.addEventListener('storage', changed)
    return () => {
      controller.abort()
      runner.current?.controller.abort()
      window.removeEventListener('storage', changed)
    }
  }, [])
  useEffect(() => {
    if (!loaded || conflict.current) return
    try {
      if (localStorage.getItem(WORK_KEY) !== last.current) {
        conflict.current = true
        setError('其他窗口修改了资料。为保留两个版本，请先备份本页再刷新。')
        return
      }
      const raw = JSON.stringify(work)
      localStorage.setItem(WORK_KEY, raw)
      last.current = raw
    } catch { setError('草稿未能写入浏览器，请下载备份，检查存储空间。') }
  }, [work, loaded])

  const pin = ref => {
    const same = item => sourceKey(item) === sourceKey(ref)
    if (work.pins.length >= 11 && !work.pins.some(same)) {
      setMessage('已固定 11 段，另留一个位置给分支起点。请先取消固定其他段落。')
      return
    }
    update(old => ({ ...old, pins: old.pins.some(same) ? old.pins.filter(item => !same(item)) : [...old.pins, ref] }))
  }
  const saved = result => {
    setCatalog(result.catalog)
    setMessage('已保存至本地 · data/narrative/' + result.path)
  }
  const changeJob = (id, patch) => update(old => ({
    ...old, jobs: patch ? old.jobs.map(job => job.id === id ? { ...job, ...patch } : job) : old.jobs.filter(job => job.id !== id),
  }))
  const cancel = id => {
    connections.current.delete(id)
    if (runner.current?.id === id) runner.current.controller.abort()
    changeJob(id, null)
  }
  const enqueue = input => {
    const job = { id: crypto.randomUUID(), version: catalog.version, input, status: 'queued' }
    if (work.jobs.length >= 6) return
    // A change to a different provider in another tab must not redirect
    // already queued private material. Credentials are never serialized.
    connections.current.set(job.id, readSettings())
    update(old => old.jobs.length >= 6 ? old : { ...old, jobs: [...old.jobs, job] })
  }
  useEffect(() => {
    const job = work.jobs.find(item => item.status === 'queued')
    if (!job || runner.current || !catalog || conflict.current) return
    const settings = connections.current.get(job.id) || readSettings()
    connections.current.delete(job.id)
    if (job.version !== catalog.version) {
      changeJob(job.id, { status: 'failed', error: '资料有变化，请移除此项，重新核对原文再生成。' })
      return
    }
    const controller = new AbortController()
    runner.current = { id: job.id, controller }
    setProgress('正在准备固定原文')
    changeJob(job.id, { status: 'running' })
    request('/api/studio/branches', { input: job.input, version: job.version, settings }, 'POST', controller.signal,
      event => setProgress((event.step === 2 ? '审校 · ' : '构思 · ') + event.message))
      .then(value => {
        if (controller.signal.aborted) return
        const routes = value.branches.map(branch => makeRoute(job.input, branch, job.version))
        update(old => ({ ...old, jobs: old.jobs.filter(item => item.id !== job.id), routes: [...routes, ...old.routes] }))
        setMessage('已生成三个试演分支，等待作者核对。原文保持不变。')
      })
      .catch(err => { if (!controller.signal.aborted) changeJob(job.id, { status: 'failed', error: err.message }) })
      .finally(() => {
        runner.current = null
        setProgress('')
        // Wake the next queued item even when a canceled job was already removed.
        update(old => ({ ...old, jobs: [...old.jobs] }))
      })
  }, [work.jobs, catalog])
  return { catalog, work, update, pin, saved, enqueue, cancel, changeJob, progress, loaded, error, message, setMessage }
}
