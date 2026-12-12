import { getCharacters } from '../data/characters/index.js'
import { getDefinitions } from './definitions'
import { getSideStories } from './sideStories'
import { publishedNodes } from './atlas.mjs'
import { profiles } from './narrative/store.mjs'

// The public card owns the current display name. Keep distinct speaker
// labels from the original opening, including explicit role aliases.
export function publicCast() {
  const names = new Map(profiles().map(person => [person.id, person.name]))
  return getCharacters().map(character => {
    const { id, locales } = character
    const name = names.get(id)
    if (!name || name === id) return character
    const zh = { ...locales.zh }
    if (zh.speaker === id || zh.speaker === zh.title) zh.speaker = name
    zh.title = name
    return { ...character, locales: { ...locales, zh } }
  })
}

export function publicAtlas() {
  return publishedNodes(getSideStories(), getDefinitions(), publicCast())
}
