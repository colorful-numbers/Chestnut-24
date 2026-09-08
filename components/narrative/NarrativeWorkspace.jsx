import { useEffect, useState } from 'react'
import NarrativeEditor from './NarrativeEditor'
import NarrativeReader from './NarrativeReader'
import ModelSettings from './ModelSettings'
import HistoryArchive from './HistoryArchive'
import { readSettings } from '../../lib/narrative/client.mjs'

export default function NarrativeWorkspace({ character, characters, definitions, tracks, canEdit = false }) {
  const [mode, setMode] = useState(character.id === 'artifact101' && canEdit ? 'editor' : 'reader')
  const [settings, setSettings] = useState({})
  const [defaults, setDefaults] = useState({})
  const [showSettings, setShowSettings] = useState(false)
  const [showArchive, setShowArchive] = useState(false)
  const [activeSession, setActiveSession] = useState(null)
  const [cacheVersion, setCacheVersion] = useState(0)
  useEffect(() => {
    setSettings(readSettings())
    fetch('/api/narrative/config').then((r) => r.json()).then(setDefaults).catch(() => {})
  }, [])
  return <div className="narrative-workspace">
    {mode === 'editor' && canEdit ? <NarrativeEditor key={cacheVersion} settings={settings} character={character} characters={characters} definitions={definitions} tracks={tracks} onArchive={() => { setActiveSession(null); setShowArchive(true) }} onSettings={() => setShowSettings(true)} onOpening={() => setMode('reader')} /> : <NarrativeReader key={cacheVersion} character={character} characters={characters} definitions={definitions} tracks={tracks} settings={settings} canEdit={canEdit} onArchive={(session) => { setActiveSession(session); setShowArchive(true) }} onSettings={() => setShowSettings(true)} onEditor={character.id === 'artifact101' && canEdit ? () => setMode('editor') : null} />}
    {showSettings && <ModelSettings settings={settings} defaults={defaults} canEdit={canEdit} onSave={setSettings} onClose={() => setShowSettings(false)} />}
    {showArchive && <HistoryArchive characters={characters} activeSession={activeSession} canEdit={canEdit} onRestore={() => { setActiveSession(null); setCacheVersion((value) => value + 1) }} onClose={() => setShowArchive(false)} />}
  </div>
}
