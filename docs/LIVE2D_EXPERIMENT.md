# Unified layered character animation

Qi and Artifact101 each use one layered model, one texture and a persistent
Canvas 2D skeletal mesh renderer. This is a custom Live2D-style implementation;
it does not produce proprietary Cubism `.moc3` files.

## Interactive emotion sample

Open `/cast/sample` to test Artifact101 alone with the same production renderer.
All eight target emotions stay available, including surprise and during a transition. Controls
provide 0.1x–1x playback, pause/resume, face enlargement, pointer following and
speech motion. Changing targets while paused retains the exact intermediate pose;
resuming eases from that pose. The expandable table reports actual painted values.
Every emotion has an arm, wrist and finger target. Selecting a state moves the
same arm and hand meshes even with the pointer stationary; there is no pointer
control for hands. Eye tracking is optional and starts on in this sample.
When enabled, it follows the displayed face after zoom and scrolling. The target
is marked reached only when facial and hand parameters have both settled.

The eyes acquire a target before the head catches up. Gaze changes feed the
hair and clothing response without changing the gesture target. Each blink
keeps its original timing through an emotion change. A paused sample skips
unchanged draws and can repaint the same pose on resize. The storyboard
uses the same bound meshes for its idle and speaking shots.

This page uses no narrative loader, provider or story cache. It ignores the saved
still-art toggle for this visit; reduced motion shows an explicit enable button.
Texture failures show an error and retry instead of a substitute portrait. The
binding manifest remains available on the sample page. Inspect the 73-layer
contact sheet locally in `public/source/live2d/artifact101/`. Ordinary character
pages keep their existing motion preferences and static fallback.

Run `node scripts/puppet/verify-sample.mjs` using the Playwright environment below.
The test activates emotions by keyboard to cover hand motion without mouse input,
intermediate poses, pause, interrupted targets, all eight states, directional hands,
responsive controls, reduced motion, failed-texture recovery and one texture load
with no expression portrait or narrative requests. Screenshots use OS temp storage.
`verify-gestures.mjs` renders all eight deterministic poses and two transition
strips into temporary contact sheets. `verify_assets.py` checks atlas pixels,
editable-master visibility, manifest agreement and cleared hair openings.
The optional original-art comparison loads a static reference beside the canvas;
it does not become part of the animation. Surprise uses neutral as its reference.

## Inspect the actual artwork

- Qi: `public/source/live2d/qi/qi.ora`, `layers-contact.png`, `assembled.png`.
- Artifact101: `public/source/live2d/artifact101/artifact101.ora`, `layers-contact.png`, `assembled.png`.
- Individual cropped transparent PNGs: `public/characters/models/<id>/layers/`.
- Bindings, source-canvas positions, meshes and draw order: `public/characters/models/<id>/model.json`.
- The same manifests are bundled in `lib/puppet/rigs.json` for synchronous setup.
- One lossless `texture.webp` per character packs those exact PNGs for rendering.

OpenRaster masters open as editable layers in Krita or GIMP. Each uses the
original 1024 x 1536 canvas, with fully aligned, named layers. Qi has 22 parts;
Artifact101 has 73, including separate pupils, irises, sclera and eye frames. Hair front/back/side locks, arms/hands, sleeves, central
clothing, accessories, eyes, upper lashes, brows and mouth are separate.
The braid is independent from Artifact101's shirt and raised hand.

The visible parts are traced and extracted from the existing static portraits.
Artifact101's palms and fingers use the happy front view, neutral back view and
tired side view; the runtime packs them into one atlas and binds them to shared
wrist and finger landmarks. These are directional surfaces, not full expression
portraits. AI edits from earlier authoring reconstruct featureless skin and
clothed surfaces hidden by hair, arms and accessories. Small overlap margins
propagate each part's own edge color beneath its occluders. These are authored
2D overlap beds; large head turns and completely new hand silhouettes require
further artwork. Hands have bounded in-plane finger curls; this is a 2D rig,
not unrestricted 3D hand rotation. The forearms attach to separately posed wrists
so changing arm length does not stretch the hands. Wrist skin overlaps the palms.
`arm_art.py` completes the exposed sleeve from the existing arm-free underpainting
and the lower back-hair lock from the existing focused source portrait. Those
patches are baked into the neutral layers once, with no runtime image selection.

## Rig and motion

Qi retains seven base bones. Artifact101 has separate upper arms, forearms,
wrists, three joints per painted finger, hand-view cages and material attachments.
`hand_art.py` and `hand_views.py` author the directional surfaces and landmarks;
`hands.mjs` poses those views on a shared skeleton so their fingertips coincide
during a turn. Completed surfaces blend once, avoiding translucent triangle seams.
Forearm meshes blend into rigid wrist bindings separately from the palm cages.
Every mesh vertex has explicit normalized bind weights. `bind.mjs`
applies the hierarchy and facial/hair deformation; `draw.mjs` renders its triangles.
`motion.mjs` drives a damped hair spring, head look, breathing, gesture transitions,
asymmetric blink timing, brows, eye openness and mouth curvature. Artifact101's
irises and pupils move within deformed aperture clips. Pupils dilate independently;
happy eyes close into upward-curved lashes. The upper/lower lips enclose a separate
mouth cavity for speech and surprise. `face_art.py` authors those persistent parts.
`secondary_art.py` separates cuffs, bow loops/tails, tie knot/tail and braid tie/tip,
and preserves floating-hair negative space across overlapping layers. Their
independent damped springs live in `secondary.mjs`. No inference is used to rebuild.

Expression paths remain compatible with story records, but only select parameter
targets. **No expression image is fetched, swapped, dissolved or blended by the
active rig.** Eyelashes remain independent artwork and move toward a curved
closed-lid position as the eye mesh closes. Facial states ease continuously;
blink time and hair velocity survive emotion changes and narrative replies.
Editor B also returns an allowlisted emotion; reader A uses existing expression ids.
`gestures.mjs` records body-language landmarks from the existing portraits. Hands
take an outward arc when opposing raising/lowering paths would intersect.
Hand parameters interpolate toward the selected emotion alongside the facial parameters;
pause and interrupted targets preserve their current values. Speech motion follows
displayed typing, not audio phonemes.

The runtime loads one texture, draws at up to 30fps, caps its backing store at
1024 x 1536 and pauses offscreen or in hidden tabs. Touch uses idle motion;
Rigid layers use a single affine draw. Finger mesh density follows the artwork's
dimensions, and completely transparent cells are omitted from the manifest.
mouse/pen movement supplies look targets. Saved motion-off, reduced motion,
unavailable Canvas or failed/timed-out texture loads use the original static
portraits. `EMPTY` hides the character. Static fallback keeps legacy transitions.

Canvas diagnostics expose `data-model`, `data-texture`, `data-bones`,
`data-parts`, `data-expression` and `data-ready`.

## Rebuild

Install Python with Pillow and numpy, then run:

```sh
python scripts/puppet/build_models.py
npm run test:narrative
npm run build
```

Use `--character artifact101` to rebuild only that character and update its
bundled manifest while preserving Qi's assets.

The builder uses the checked-in original portraits and four generated
underpaintings in `public/source/imagegen/`. No API or credential is needed to rebuild.
`parts.py` contains traced boundaries and bone pivots; `eye_contours.json` and
`landmarks.json` provide neutral facial landmarks. Commit PNGs, atlas, manifests
and OpenRaster masters together after visually checking neutral and moving poses.

Image creation used the explicitly approved imagegen CLI fallback with
`gpt-image-2`, high quality, 1024 x 1536. Exact prompts are recorded in
`scripts/puppet/skin-plate-prompt.txt` and `underbody-prompt.txt`.
The bundled `image_gen.py edit` received each neutral portrait as its edit target;
`prepare_skin_masks.py` authored the face edit masks. The underbody edit used a
green extraction background; `build_models.py` removes it and restores alpha.
No key is stored in assets or generation scripts.

## Browser verification

Run the explicit mock provider in one terminal and Next in another:

```sh
node tests/mock-narrative-provider.mjs 4317
npm start -- -H 127.0.0.1 -p 3100
```

If a dev server is active, set `CHESTNUT_BUILD_DIR=.next-qa` for both
`npm run build` and `npm start` to isolate production artifacts.

With an external Playwright installation, set `PUPPET_PLAYWRIGHT` to its
`index.mjs`, `PUPPET_BROWSER_CHANNEL=msedge`, and
`PUPPET_TEST_URL=http://localhost:3100`, then run:

```sh
node scripts/puppet/verify-browser.mjs
node scripts/puppet/verify-dialogue.mjs
```

The checks use isolated browser storage and explicitly configure the local mock
provider. They do not write canon or evaluate real-model prose. The rendering
fixture imports production modules through Playwright interception. Screenshots
land in `.next-qa/puppet-qa/`, including neutral/blink/emotion and desktop/mobile UI.
