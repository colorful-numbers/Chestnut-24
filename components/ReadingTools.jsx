import { useEffect, useState } from 'react'
import { Minus, Plus } from 'lucide-react'

const key = 'chestnut-reading-size'

export default function ReadingTools({ article }) {
  const [size, setSize] = useState(0)
  useEffect(() => {
    try {
      const saved = Number(localStorage.getItem(key))
      if (Number.isInteger(saved) && saved >= -1 && saved <= 2) setSize(saved)
    } catch {}
  }, [])
  useEffect(() => {
    article.current?.style.setProperty('--size-step',size)
  }, [size,article])
  const change = value => {
    setSize(value)
    try { localStorage.setItem(key,String(value)) } catch {}
  }
  return <div className="reading-size" role="group" aria-label="正文字号">
    <button type="button" disabled={size <= -1} aria-label="缩小字号" onClick={() => change(size - 1)}>
      <Minus size={15} />
    </button>
    <button type="button" className="reading-size__value" aria-label="恢复默认字号" onClick={() => change(0)}>
      <span aria-hidden="true">字</span><span className="visually-hidden" aria-live="polite">
        {['较小','默认','较大','最大'][size+1]}
      </span>
    </button>
    <button type="button" disabled={size >= 2} aria-label="放大字号" onClick={() => change(size + 1)}>
      <Plus size={15} />
    </button>
  </div>
}
