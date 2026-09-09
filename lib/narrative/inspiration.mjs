import { DEFAULT_SECTION_TITLE, DEFAULT_PLACEHOLDER, cleanLabel } from './dialogue.mjs'

export function inspirationFrom(documents, random = Math.random) {
  const passages = documents.filter(doc => /\/(opening\/zh|memory|canon)\/|^sideStories\//.test(doc.path))
    .map(doc=>({path:doc.path,text:doc.content.replace(/^---\r?\n[\s\S]*?\r?\n---/, '')
      .replace(/^\s*(?:#{1,6}\s.*|!\[.*|[-*]\s*\[.*)$/gm,'').trim()}))
    .filter(doc=>doc.text.length>=200)
  if (!passages.length) return null
  const preferred=passages.filter(doc=>doc.text.length>=1000)
  const pool=preferred.length ? preferred : passages
  const selected=pool[Math.floor(random()*pool.length)]
  const chars=Array.from(selected.text)
  const length=Math.min(chars.length,1000+Math.floor(random()*1001))
  const start=Math.floor(random()*Math.max(1,chars.length-length+1))
  return {path:selected.path,text:chars.slice(start,start+length).join('')}
}

export function conversationMeta(result, previousTitle = DEFAULT_SECTION_TITLE, opening = false) {
  return {
    emotion: ['neutral','happy','focused','tired','uncertain','sincerely','indifference'].includes(result.emotion) ? result.emotion : 'neutral',
    sectionTitle: !opening && result.topicChanged === true
      ? cleanLabel(result.sectionTitle || result.title,previousTitle,80) : cleanLabel(previousTitle,DEFAULT_SECTION_TITLE,80),
    placeholder: cleanLabel(result.placeholder,DEFAULT_PLACEHOLDER,100),
    topicChanged: !opening && result.topicChanged === true,
  }
}
