export const DEFAULT_SECTION_TITLE = '故事之前的'
export const DEFAULT_PLACEHOLDER = '自定义对话'

export function cleanLabel(value, fallback = '', limit = 100) {
  if (typeof value !== 'string') return fallback
  return value.replace(/[\r\n\t]+/g, ' ').trim().slice(0, limit) || fallback
}

export function graphemeOffsets(text) {
  if (typeof Intl.Segmenter === 'function') {
    return [...new Intl.Segmenter('zh', { granularity: 'grapheme' }).segment(text)].map(item => item.index).concat(text.length)
  }
  const offsets = [0]
  for (const char of text) offsets.push(offsets.at(-1) + char.length)
  return offsets
}

// fits() uses the browser's actual font, width and wrapping. Keep source offsets
// so resizing never loses text, splits an emoji, or invalidates the saved page.
export function paginateDialogue(text, fits) {
  const source = String(text ?? '')
  if (!source) return [{ text: '', start: 0, end: 0 }]
  const offsets = graphemeOffsets(source), pages = []
  let from = 0
  while (from < offsets.length-1) {
    let low = from+1, high = offsets.length-1, end = low
    while (low <= high) {
      const middle = Math.floor((low+high)/2)
      if (fits(source.slice(offsets[from],offsets[middle]))) { end = middle; low = middle+1 }
      else high = middle-1
    }
    // Prefer complete sentences/words near the end; preserve every character.
    if (end < offsets.length-1) {
      for (let candidate=end; candidate>from+(end-from)*0.7; candidate-=1) {
        if (/[。！？!?；;\s]$/u.test(source.slice(offsets[candidate-1],offsets[candidate]))) { end=candidate; break }
      }
    }
    pages.push({ text: source.slice(offsets[from],offsets[end]), start: offsets[from], end: offsets[end] })
    from = end
  }
  return pages
}

export function pageForOffset(pages, offset) {
  return pages.findIndex(page => offset < page.end) < 0 ? Math.max(0,pages.length-1)
    : pages.findIndex(page => offset < page.end)
}
