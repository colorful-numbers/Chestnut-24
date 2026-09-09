import { useEffect, useRef, useState } from 'react'
import { supportsPuppet } from '../lib/puppetSupport'
import { resolvePuppet } from '../lib/puppetRigs'
import { createPuppetRuntime } from '../lib/puppet/runtime.mjs'

export { moodFromExpression } from '../lib/puppet/motion.mjs'

export default function LayeredCharacterPuppet({ src, alt = '', characterId, speaking = false, onUnavailable,
  playback, onFrame, onStatus, fallback = true, allowReducedMotion = false }) {
  const canvasRef = useRef(null)
  const runtimeRef = useRef(null)
  const inputRef = useRef(null)
  inputRef.current = { src, ...playback, speaking, onUnavailable, onFrame, onStatus }
  const [supported, setSupported] = useState(false)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)')
    const sync = () => {
      const supported = supportsPuppet({allowReducedMotion})
      setSupported(supported)
      if (!supported) inputRef.current.onStatus?.(preference.matches && !allowReducedMotion
        ? {code:'reduced-motion',message:'动画未启动：系统启用了减少动态效果，可在此页手动启用测试。'}
        : {code:'unsupported',message:'动画不可用：puppet/canvas — 浏览器不支持 Canvas 2D 或动画帧。'})
    }
    sync()
    preference.addEventListener('change', sync)
    return () => preference.removeEventListener('change', sync)
  }, [allowReducedMotion])

  useEffect(() => {
    if (!supported || !canvasRef.current) return undefined
    setReady(false)
    inputRef.current.onStatus?.({code:'loading',message:'正在载入分层模型纹理…'})
    const fail = (error) => {
      console.warn(error.message)
      setReady(false)
      inputRef.current.onStatus?.({code:'error',message:error.message})
      inputRef.current.onUnavailable?.()
    }
    try {
      const runtime = createPuppetRuntime(canvasRef.current, {
        characterId,
        resolve: resolvePuppet,
        input: () => inputRef.current,
        onReady: () => {
          setReady(true)
          inputRef.current.onStatus?.({code:'ready',message:'模型已载入，正在绘制骨骼动画。'})
        },
        onError: fail,
        onFrame: inputRef.current.onFrame ? frame => inputRef.current.onFrame?.(frame) : undefined,
      })
      runtimeRef.current = runtime
      runtime.setExpression(inputRef.current.src)
      return () => { runtime.dispose(); runtimeRef.current = null }
    } catch (error) {
      fail(error)
      return undefined
    }
  }, [characterId, supported])

  useEffect(() => { runtimeRef.current?.setExpression(src) }, [src])

  return (
    <>
      {fallback && (!supported || !ready) && (
        <img className="character-display__main character-stage__sprite" src={src} alt={alt} draggable="false" />
      )}
      {supported && (
        <canvas
          ref={canvasRef}
          width="1024"
          height="1536"
          className="character-display__main character-stage__sprite character-puppet"
          data-puppet-runtime="decomposed-mesh-2d"
          data-ready={ready ? 'true' : 'false'}
          style={{ opacity: ready ? 1 : 0 }}
          role="img"
          aria-label={alt}
        />
      )}
    </>
  )
}
