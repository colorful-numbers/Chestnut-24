import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { inspectReference, MAX_REFERENCE_BYTES, openReference } from '../lib/art/reference.mjs'

const read = name => readFileSync(new URL('../public/' + name, import.meta.url))
const png = read('story-media/hero-sylph.png')
const webp = read('source/imagegen/color-studies-20261127/sky-cyan.webp')

test('reference dimensions are bounded before decoding PNG, WebP and JPEG', () => {
  assert.deepEqual(inspectReference(png, 'image/png'), { width: 1536, height: 1024 })
  assert.deepEqual(inspectReference(webp, 'image/webp'), { width: 1344, height: 768 })
  const jpegHeader = Uint8Array.of(255, 216, 255, 224, 0, 4, 1, 2, 255, 194, 0, 11, 8, 2, 0, 4, 0, 1, 1, 2, 3, 255, 217, 0)
  assert.deepEqual(inspectReference(jpegHeader, 'image/jpeg'), { width: 1024, height: 512 })
  const huge = Buffer.from(png)
  huge.writeUInt32BE(20000, 16)
  assert.throws(() => inspectReference(huge, 'image/png'), /4096/)
  huge.writeUInt32BE(4096, 16)
  huge.writeUInt32BE(4096, 20)
  assert.throws(() => inspectReference(huge, 'image/png'), /1200/)
})

test('reject mislabeled, malformed, animated and oversized files before storing any image data', async () => {
  assert.throws(() => inspectReference(png, 'image/jpeg'), /类型不符/)
  assert.throws(() => inspectReference(new TextEncoder().encode('<svg onload="alert(42)"></svg>'), 'image/png'), /类型不符/)
  const animated = Buffer.from(png)
  animated.write('acTL', 37)
  assert.throws(() => inspectReference(animated, 'image/png'), /静态 PNG/)
  const animatedWebp = Buffer.from(webp)
  animatedWebp.write('VP8X', 12)
  animatedWebp[20] |= 2
  assert.throws(() => inspectReference(animatedWebp, 'image/webp'), /静态 WebP/)
  await assert.rejects(openReference({ type: 'image/png', size: MAX_REFERENCE_BYTES + 1,
    arrayBuffer: () => assert.fail('oversized image must never be read') }), /8 MB/)
  await assert.rejects(openReference({ type: 'image/svg+xml', size: 30 }), /静帧/)
  await assert.rejects(openReference(new Blob([png.subarray(0, 31)], { type: 'image/png' })), /类型不符/)
})
