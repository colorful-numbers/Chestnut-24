import { useEffect, useRef, useState } from 'react'
import { ART_REVIEW_KEY, loadReview, newReview, persistReview } from '../../lib/art/review.mjs'

function storageError(error) {
  if (error.message?.includes('art/review')) return error.message
  const why = error.name === 'QuotaExceededError' ? '浏览器空间不足' : '浏览器禁止访问本机缓存'
  return '无法保存审片单，art/storage — ' + why + '。请先导出本镜头，避免丢失修改。'
}

export default function useReview(sceneId) {
  const [review, setReview] = useState(newReview)
  const current = useRef(review)
  const lastSaved = useRef(null)
  const [ready, setReady] = useState(false)
  const [problem, setProblem] = useState('')
  const [feedback, setFeedback] = useState('')

  function show(value) {
    current.current = value
    setReview(value)
  }

  function reload(external = false) {
    try {
      const fresh = loadReview(sceneId)
      if (external && JSON.stringify(fresh) === JSON.stringify(lastSaved.current)) return
      lastSaved.current = fresh
      show(fresh)
      setProblem('')
      setFeedback(external ? '本镜头已载入另一窗口保存的审片单。' : '')
    } catch (error) {
      setProblem(storageError(error))
    }
    setReady(true)
  }

  useEffect(() => {
    reload()
    const sync = event => {
      if (event.key !== ART_REVIEW_KEY && event.key !== null) return
      if (current.current === lastSaved.current) reload(true)
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [sceneId])

  useEffect(() => {
    if (!feedback || feedback.includes('art/')) return
    const id = window.setTimeout(() => setFeedback(''), 4800)
    return () => window.clearTimeout(id)
  }, [feedback])

  useEffect(() => {
    if (!problem) return
    function protect(event) {
      event.preventDefault()
      event.returnValue = true
    }
    window.addEventListener('beforeunload', protect)
    return () => window.removeEventListener('beforeunload', protect)
  }, [problem])

  function change(operation, message = '') {
    let next
    try {
      next = operation(current.current)
    } catch (error) {
      setFeedback(error.message)
      return false
    }
    setFeedback(message)
    if (next === current.current) return true
    try {
      const saved = persistReview(sceneId, next, lastSaved.current)
      lastSaved.current = saved
      show(saved)
      setProblem('')
    } catch (error) {
      show(next)
      setFeedback('')
      setProblem(storageError(error))
    }
    return true
  }

  return { review, ready, problem, feedback, setFeedback, change, reload }
}
