// A local comparison is ephemeral. Never put file data or object URLs into
// the review model, history, downloads or the public background catalog.
export const MAX_REFERENCE_BYTES = 8 * 1024 * 1024
export const REFERENCE_TYPES = ['image/png', 'image/jpeg', 'image/webp']

function reject(reason) {
  throw new Error('无法对照参考图，art/reference — ' + reason)
}

function dimensions(width, height) {
  if (!width || !height || width > 4096 || height > 4096 || width * height > 12000000)
    reject('单边不得超过 4096 像素，画面最多 1200 万像素。')
  return { width, height }
}

// Bound raster dimensions before requesting a decode. The browser is still
// responsible for validating actual compressed pixels and color profiles.
export function inspectReference(bytes, type) {
  if (!(bytes instanceof Uint8Array) || bytes.length < 24 || bytes.length > MAX_REFERENCE_BYTES)
    reject('请使用大小不超过 8 MB 的完整图片。')
  const header = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const tag = (pos, text) => [...text].every((char, i) => bytes[pos + i] === char.charCodeAt(0))
  if (type === 'image/png' && tag(0, '\x89PNG\r\n\x1a\n') && tag(12, 'IHDR') && header.getUint32(8) === 13) {
    for (let at = 33; at + 12 <= bytes.length; at += 12 + header.getUint32(at)) {
      if (tag(at + 4, 'acTL')) reject('请使用静态 PNG。')
      if (tag(at + 4, 'IDAT')) return dimensions(header.getUint32(16), header.getUint32(20))
    }
  }
  if (type === 'image/jpeg' && bytes[0] === 255 && bytes[1] === 216) {
    let at = 2
    while (at + 9 <= bytes.length && bytes[at] === 255) {
      while (bytes[at] === 255) at++
      if (at + 8 > bytes.length) break
      const marker = bytes[at++]
      const length = header.getUint16(at)
      if (length < 2 || length > bytes.length - at || marker === 218 || marker === 217) break
      if (marker >= 192 && marker <= 207 && ![196, 200, 204].includes(marker))
        return dimensions(header.getUint16(at + 5), header.getUint16(at + 3))
      at += length
    }
  }
  if (type === 'image/webp' && tag(0, 'RIFF') && tag(8, 'WEBP') && bytes.length >= 30) {
    if (tag(12, 'VP8X')) {
      if (bytes[20] & 2) reject('请使用静态 WebP。')
      const size = i => 1 + bytes[i] + 256 * bytes[i + 1] + 65536 * bytes[i + 2]
      return dimensions(size(24), size(27))
    }
    if (tag(12, 'VP8L') && bytes[20] === 47) {
      const data = header.getUint32(21, true)
      return dimensions(1 + (data & 16383), 1 + ((data >>> 14) & 16383))
    }
    if (tag(12, 'VP8 ') && tag(23, '\x9d\x01\x2a'))
      return dimensions(header.getUint16(26, true) & 16383, header.getUint16(28, true) & 16383)
  }
  reject('图片内容和类型不符，请使用 PNG、JPEG 或 WebP 静帧。')
}

export async function openReference(file) {
  if (!REFERENCE_TYPES.includes(file.type)) reject('仅支持 PNG、JPEG 或 WebP 静帧。')
  if (!file.size || file.size > MAX_REFERENCE_BYTES) reject('请使用大小不超过 8 MB 的图片。')
  const bytes = new Uint8Array(await file.arrayBuffer())
  inspectReference(bytes, file.type)
  const blob = new Blob([bytes], { type: file.type })
  let image
  try {
    image = await createImageBitmap(blob)
  } catch {
    reject('浏览器无法解码此图片，请检查文件。')
  }
  try {
    const size = dimensions(image.width, image.height)
    return { ...size, url: URL.createObjectURL(blob) }
  } finally {
    image.close()
  }
}
