# Character Animation

The dialogue stage animates Qi and Artifact101 by default with a small Canvas 2D
mesh renderer. This is a custom Live2D-style rig, not a Cubism model or SDK.
It uses the approved portraits, including all nine existing expressions.

## Parts And Motion

Each expression has a lossless WebP atlas containing a body with separated
features, two outer hair locks, a mouth, and (for open-eyed expressions) two eye
patches and two closed eyelids. Artifact101's happy artwork already has closed
eyes and retains that expression. Facial positions and contours are measured
separately for every portrait; they are never percentages of the dialogue stage.
Small skin patches and closed lashes are reconstructed from the source artwork.
These are authored 2D approximations, not recovered hidden anatomy.

A continuous mesh bends around the neck and chest while leaving the feet fixed.
Hair tips follow a damped spring and independent idle motion; their roots remain
attached. Breathing, head tilt and blink intervals respond to the current
expression. Blinks close faster than they reopen. Mouth motion follows the
active typewriter line and settles when it finishes or is skipped; it is not
synchronized to recorded speech. No microphone, camera or inference is needed.

Expression changes dissolve complete rendered groups over 420ms while preserving
the blink clock, hair velocity and pose. Rapid interruptions start from a snapshot
of the current blend. Delayed texture loads cannot restore an older expression.
New portraits are not shown until their texture has loaded and pixels are drawn.

## Rendering And Fallback

- `components/LayeredCharacterPuppet.jsx`: React lifecycle and reduced-motion updates.
- `lib/puppet/runtime.mjs`: texture loading, transitions, rendering and cleanup.
- `lib/puppet/draw.mjs`: continuous mesh and independent facial/hair parts.
- `lib/puppet/motion.mjs`: time-based spring, blink, speech and mood parameters.
- `lib/puppet/rigs.json`: generated source-space bounds and atlas coordinates.
- `lib/puppetRigs.js`: exact expression allowlist and atlas resolution.
- `public/characters/rigs/<character>/<expression>.webp`: generated media.

The renderer runs at up to 30fps, caps each backing store at 1024 x 1536 pixels,
and retains at most two decoded expression textures. Hidden documents and
portraits outside the viewport stop requesting frames. Touch devices keep idle
motion; pointer look only follows a mouse or pen. Resize changes the rendering
resolution without changing the model's coordinate space.

The existing shortcuts/settings panel offers `Character motion` / `立绘动态`.
The choice persists under `chestnut-character-motion`; an existing `off` choice
remains off. Reduced-motion users, unsupported canvases, unrigged expressions,
and failed or timed-out atlas loads retain the original still artwork. Changing
the OS motion preference while the page is open immediately updates the renderer.
`EMPTY` still removes the portrait. Cast cards continue to use their main CG.

The active canvas exposes `data-puppet-runtime="decomposed-mesh-2d"`,
`data-ready`, `data-expression`, and `data-parts` for browser checks.

## Regenerating Media

The site build uses the checked-in atlases; Python is only needed when reauthoring
parts. The source portraits are never overwritten. Install Pillow and numpy in a
Python environment, then run:

```sh
python scripts/puppet/build_assets.py --preview .next/puppet-preview
```

Edit `scripts/puppet/landmarks.json` for eye/mouth bounds and neck pivots,
`eye_contours.json` for eyelash boundaries, and `hair_polygons()` in the builder
for outer hair contours. Add every supported expression explicitly. Inspect the
open/closed previews and the full figure at both ends of the head/hair motion
before checking in the regenerated atlas and manifest together. New character
art must be measured; a filename alone does not create a working rig.

The body uses a coarse continuous mesh; only the outer locks are independently
separated. Large head turns, braid/finger articulation, new expressions beyond
the approved artwork, and phoneme lip sync require additional authored assets.

## Verification

```sh
npm run test:narrative
npm run build
npm start
node scripts/puppet/verify-browser.mjs
```

The browser check needs an externally installed `playwright` package and Chromium.
It does not add a production dependency. `PUPPET_PLAYWRIGHT` may point to that
package's `index.mjs`; `PUPPET_BROWSER_CHANNEL=msedge` uses installed Edge.
`PUPPET_TEST_URL` overrides `http://localhost:3000`. The test uses isolated browser
contexts and a locally intercepted rendering fixture; it does not edit story
files or contact an AI provider. Screenshots are written to `.next/puppet-qa/`.

Automated checks cover asset coverage, blinking, spring stability, emotion
settling, planted feet, stale loads, rapid transitions, visibility cleanup,
load failures, route health, touch layout, saved motion choices and live
reduced-motion changes. Full-art blink and hair previews cover every expression.
