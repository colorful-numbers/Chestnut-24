import { useEffect, useState } from 'react'
import NarrativeEditor from './NarrativeEditor'
import NarrativeReader from './NarrativeReader'
import ModelSettings from './ModelSettings'
import { readSettings } from '../../lib/narrative/client.mjs'

export default function NarrativeWorkspace({ character, characters, definitions, tracks }) {
  const [mode, setMode] = useState(character.id === 'artifact101' ? 'editor' : 'reader')
  const [settings, setSettings] = useState({})
  const [defaults, setDefaults] = useState({})
  const [showSettings, setShowSettings] = useState(false)
  useEffect(() => {
    setSettings(readSettings())
    fetch('/api/narrative/config').then((r) => r.json()).then(setDefaults).catch(() => {})
  }, [])
  return <div className="narrative-workspace">
    {mode === 'editor' ? <NarrativeEditor settings={settings} characters={characters} onSettings={() => setShowSettings(true)} onOpening={() => setMode('reader')} /> : <NarrativeReader character={character} characters={characters} definitions={definitions} tracks={tracks} settings={settings} onSettings={() => setShowSettings(true)} onEditor={character.id === 'artifact101' ? () => setMode('editor') : null} />}
    {showSettings && <ModelSettings settings={settings} defaults={defaults} onSave={setSettings} onClose={() => setShowSettings(false)} />}
  </div>
}
