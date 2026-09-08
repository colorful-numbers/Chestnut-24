import { useEffect, useRef, useState } from 'react'
import { supportsPuppet } from '../lib/puppetSupport'
import { resolvePuppet } from '../lib/puppetRigs'
import { createPuppetRuntime } from '../lib/puppet/runtime.mjs'

export { moodFromExpression } from '../lib/puppet/motion.mjs'

export default function LayeredCharacterPuppet({ src, alt = '', characterId, speaking = false, onUnavailable }) {
  const canvasRef = useRef(null)
  const runtimeRef = useRef(null)
  const inputRef = useRef({ src, speaking, onUnavailable })
  inputRef.current = { src, speaking, onUnavailable }
  const [supported, setSupported] = useState(false)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)')
    const sync = () => setSupported(supportsPuppet())
    sync()
    preference.addEventListener('change', sync)
    return () => preference.removeEventListener('change', sync)
  }, [])

  useEffect(() => {
    if (!supported || !canvasRef.current) return undefined
    setReady(false)
    const fail = (error) => {
      console.warn(error.message)
      inputRef.current.onUnavailable?.()
    }
    try {
      const runtime = createPuppetRuntime(canvasRef.current, {
        characterId,
        resolve: resolvePuppet,
        input: () => inputRef.current,
        onReady: () => setReady(true),
        onError: fail,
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
      {(!supported || !ready) && (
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
