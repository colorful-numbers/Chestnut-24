import { BACKGROUNDS, DEFAULT_ASSETS, backgroundFor, castFor, portraitFor } from './art/catalog.mjs'
import { checkAssets } from './art/schema.mjs'

export const LIGHTS = {
  original: { title: '原色' },
  daylight: { title: '晴日', colors: ['0a2035', '204b65', '538fa6', 'a6d7dc', 'fff7e2'] },
  sunset: { title: '落日', colors: ['16233e', '504466', 'b17474', 'efb371', 'fff6db'] },
  twilight: { title: '入夜', colors: ['081424', '192e4a', '3f5981', '739db6', 'dceff3'] },
}

// A shot changes presentation only. The character on screen can be a
// listener, so selecting a portrait must never change the speaker or text.
export function validateShot(raw) {
  const assets = checkAssets(raw, { allowStill: true })
  if (backgroundFor(assets.background).url.startsWith('/api/') || !Number.isInteger(raw.seconds) ||
      raw.seconds < 0 || raw.seconds > 60) throw new Error('镜头需要本地运行素材，停留时间为 0 至 60 秒。')
  if (raw.light !== undefined && (typeof raw.light !== 'string' || !Object.hasOwn(LIGHTS, raw.light))) {
    throw new Error('镜头光色不在可用清单中。')
  }
  return { ...assets, seconds: raw.seconds, ...(raw.light ? { light: raw.light } : {}) }
}

export function initialShot(art, beat) {
  const id = beat?.speaker || art?.characterId
  const actor = castFor(id)
  const background = BACKGROUNDS.find(item => !item.url.startsWith('/api/') && item.url === art?.backgroundUrl)?.id || 'scene'
  const initial = { ...DEFAULT_ASSETS, seconds: 0, background }
  if (!actor?.id) return id ? { ...initial, characterId: id } : initial
  const expression = actor.expressions.find(key => portraitFor(id, key) === (beat?.expression || art?.portraitUrl))
  return { ...initial, characterId: id, expression: expression || 'neutral', motion: art?.motion || 'still',
    framing: art?.framing || 'wide', placement: art?.placement || 'center', gaze: art?.gaze || 'camera' }
}

export function reviseShot(original, key, value) {
  const next = { ...original, [key]: value }
  if (key === 'characterId') {
    next.expression = 'neutral'
    if (!castFor(value)) next.motion = 'still'
    if (!value) return validateShot({ ...DEFAULT_ASSETS, background: next.background, seconds: next.seconds, light: next.light })
  }
  if (next.motion === 'still') next.gaze = 'camera'
  return validateShot(next)
}

export function resolveShot(art, beat, actor, override, people = []) {
  if (override) {
    const shot = validateShot(override)
    const subject = people.find(person => person.id === shot.characterId)
    return { ...shot, backgroundUrl: backgroundFor(shot.background).url,
      portraitUrl: portraitFor(shot.characterId, shot.expression) || subject?.mainCg || '', animated: shot.motion !== 'still' }
  }
  return {
    ...art, characterId: actor?.id || art?.characterId,
    portraitUrl: beat?.expression || (actor && actor.id !== art?.characterId ? actor.mainCg : art?.portraitUrl),
  }
}

export function lineShots(records, scene) {
  return scene.lines.map((text, index) => {
    const item = records?.[scene.id]?.[index]
    return item && item.text === text ? item.shot : null
  })
}
