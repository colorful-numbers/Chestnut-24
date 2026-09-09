import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { execFileSync } from 'node:child_process'

test('retained repository media lives under public', () => {
  const root = new URL('../', import.meta.url)
  const files = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { cwd: root, encoding: 'utf8' }).split('\0').filter(Boolean)
  const media = /\.(png|jpe?g|webp|gif|svg|ico|avif|bmp|tiff?|ora|psd|kra|aseprite|mp3|ogg|wav|flac|m4a|aac|mp4|webm|mov|woff2?|ttf|otf|glb|gltf)$/i
  const misplaced = files.filter((file) => media.test(file) && !file.startsWith('public/') && fs.existsSync(new URL(file, root)))
  assert.deepEqual(misplaced, [], 'Media layout / repository audit — move retained media into public and update its consumers')
})
