import AnimationContainer from './AnimationContainer'
import CharacterAnimationScene from './CharacterAnimationScene'
import SeamlessCorridor from './SeamlessCorridor'
import { useEffect, useState } from 'react'

export default function CharacterGateway({ copy, locale, characters }) {
  const [canEdit, setCanEdit] = useState(false)
  useEffect(() => { fetch('/api/narrative/config').then((res) => res.json()).then((value) => setCanEdit(value.canEdit === true)).catch(() => {}) }, [])
  const featuredCharacters = ['artifact101', 'qi']
    .map((id) => characters.find((character) => character.id === id))
    .filter(Boolean)

  if (!featuredCharacters.length) return null

  return (
    <section id="cast-entry" className="character-corridor">
      <SeamlessCorridor
        items={featuredCharacters}
        getItemLabel={(item) => {
          const itemCopy = item.locales?.[locale] || item.locales?.zh || item.zh
          return itemCopy.title
        }}
        selectLabel={copy.selectLabel}
      >
        {({ item, controls }) => {
          const characterCopy = item.locales?.[locale] || item.locales?.zh || item.zh
          return (
            <AnimationContainer
              key={item.id}
              className={`animation-container--${item.id}`}
              height={220}
            >
              <CharacterAnimationScene
                character={item}
                canEdit={canEdit}
                characterCopy={characterCopy}
                copy={copy}
                controls={controls}
              />
            </AnimationContainer>
          )
        }}
      </SeamlessCorridor>
    </section>
  )
}
