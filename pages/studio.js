import { useEffect, useRef, useState } from 'react'
import StoryBoard from '../components/story/StoryBoard'
import Bible from '../components/studio/Bible'
import Writer from '../components/studio/Writer'
import Publish from '../components/studio/Publish'
import Direction from '../components/studio/Direction'
import { lineShots } from '../lib/story-shots.mjs'
import useWorkshop from '../components/studio/useWorkshop'
import { download } from '../lib/narrative/client.mjs'
import { ART_REVIEW_KEY, readApprovedArt, readArtStatus } from '../lib/art/review.mjs'
import { activeRoutes } from '../lib/studio/drafts.mjs'
import { privateBackup } from '../lib/studio/backup.mjs'
import { allowStudio } from '../lib/studio/access.mjs'

export async function getServerSideProps({ req, res }) {
  if (!allowStudio(req, res)) return { notFound: true }
  return { props: {} }
}

export default function Studio() {
  const workshop = useWorkshop()
  const { catalog, work, update, pin, saved, error, loaded, message } = workshop
  const [media, setMedia] = useState({ art: {}, status: {} })
  const portraits = useRef(new Map())
  const [trials, showTrials] = useState(new Map())
  const setTrial = (id, url) => {
    const all = portraits.current
    if (all.has(id)) URL.revokeObjectURL(all.get(id))
    if (url) all.set(id, url)
    else all.delete(id)
    showTrials(new Map(all))
  }
  useEffect(() => () => {
    for (const url of portraits.current.values()) URL.revokeObjectURL(url)
    portraits.current.clear()
  }, [])
  useEffect(() => {
    if (!catalog) return
    const refresh = event => {
      if (event?.type === 'storage' && event.key !== ART_REVIEW_KEY) return
      const art = {}, status = {}
      catalog.nodes.filter(n => n.kind === 'scene').forEach(scene => {
        art[scene.id] = readApprovedArt(scene.id)
        status[scene.id] = readArtStatus(scene.id)
      })
      setMedia({ art, status })
    }
    refresh()
    window.addEventListener('storage', refresh)
    window.addEventListener('focus', refresh)
    return () => {
      window.removeEventListener('storage', refresh)
      window.removeEventListener('focus', refresh)
    }
  }, [catalog])
  if (!catalog || !loaded || error) return <main className="cx-wrap"><section className="cx-shell" role="status">
    {error || '正在读取本地故事资料…'}
    {error && loaded && <button className="cx-btn" onClick={() => download('studio-private-backup.json', privateBackup(work))}>下载本页草稿</button>}
    {error && <button className="cx-btn" onClick={() => window.location.reload()}>重新载入</button>}
  </section></main>

  const renderTool = nav => {
    if (nav.view === 'bible') return <Bible {...{ catalog, work, update, saved, nav }} />
    if (nav.view === 'publish') return <Publish key={nav.play.scene.id} {...{ nav, workshop }} ready={Boolean(media.status[nav.play.scene.id]?.ready)} />
    return <Writer {...{ nav, workshop }} />
  }
  const art = Object.fromEntries(catalog.nodes.filter(n => n.kind === 'scene').map(scene =>
    [scene.id, { ...media.art[scene.id], shots: lineShots(work.shots, scene) }]))
  // Only the rehearsal renderer receives blob URLs. The catalogue, model
  // context, private backup, approval request and release use original data.
  const people = catalog.people.map(person => trials.has(person.id) ? { ...person, mainCg: trials.get(person.id) } : person)
  const direction = props => <Direction {...props} {...{ work, update, people, trials, setTrial }} />
  return <StoryBoard nodes={catalog.nodes} routes={activeRoutes(work.routes, catalog.nodes)}
    local={{ catalog, ...media, art, people, pins: work.pins, pin, renderTool, direction, message }} />
}
