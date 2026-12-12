import { useEffect, useState } from 'react'
import NarrativeEditor from './NarrativeEditor'
import NarrativeReader from './NarrativeReader'
import { readSettings } from '../../lib/narrative/client.mjs'

export default function NarrativeWorkspace({ character, characters, definitions, tracks, canEdit = false }) {
  const [mode, setMode] = useState(character.id === 'artifact101' && canEdit ? 'editor' : 'reader')
  const [settings, setSettings] = useState({})
  const [defaults, setDefaults] = useState({})
  useEffect(() => {
    setSettings(readSettings(canEdit))
    fetch('/api/narrative/config').then((r) => r.json()).then(setDefaults).catch(() => {})
  }, [canEdit])
  const shared = { character, characters, definitions, tracks, settings, defaults, canEdit, onSettings: setSettings }
  return <div className="narrative-workspace">
    {mode === 'editor' && canEdit ? <NarrativeEditor {...shared} onOpening={() => setMode('reader')} />
      : <NarrativeReader {...shared} onEditor={character.id === 'artifact101' && canEdit ? () => setMode('editor') : null} />}
  </div>
}
