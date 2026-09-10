# Unified layered character animation

Qi and Artifact101 each use one neutral-pose model, one texture and a persistent
Canvas 2D skeletal mesh renderer. This is a custom Live2D-style implementation;
it does not produce proprietary Cubism `.moc3` files.

## Interactive emotion sample

Open `/cast/sample` to test Artifact101 alone with the same production renderer.
All seven target emotions stay available, including during a transition. Controls
provide 0.1x–1x playback, pause/resume, face enlargement, pointer following and
speech motion. Changing targets while paused retains the exact intermediate pose;
resuming eases from that pose. The expandable table reports actual painted values.
Every emotion has an arm, wrist and finger target. Selecting a state moves the
same arm and hand meshes even with the pointer stationary; there is no pointer
control for hands. Eye tracking is optional and starts off in this sample.
When enabled, it follows the displayed face after zoom and scrolling. The target
is marked reached only when facial and hand parameters have both settled.

This page uses no narrative loader, provider or story cache. It ignores the saved
still-art toggle for this visit; reduced motion shows an explicit enable button.
Texture failures show an error and retry instead of a substitute portrait. Links
open the real binding manifest and 27-layer contact sheet. Ordinary character
pages keep their existing motion preferences and static fallback.

Run `node scripts/puppet/verify-sample.mjs` using the Playwright environment below.
The test activates emotions by keyboard to cover hand motion without mouse input,
intermediate poses, pause, interrupted targets, all seven states,
responsive controls, reduced motion, failed-texture recovery and one texture load
with no expression portrait or narrative requests. Screenshots use OS temp storage.
`verify-gestures.mjs` renders all seven deterministic poses into a temporary contact
sheet for visual inspection of the shoulder, elbow, wrist and uncovered artwork.

## Inspect the actual artwork

- Qi: `public/source/live2d/qi/qi.ora`, `layers-contact.png`, `assembled.png`.
- Artifact101: `public/source/live2d/artifact101/artifact101.ora`, `layers-contact.png`, `assembled.png`.
- Individual cropped transparent PNGs: `public/characters/models/<id>/layers/`.
- Bindings, source-canvas positions, meshes and draw order: `public/characters/models/<id>/model.json`.
- The same manifests are bundled in `lib/puppet/rigs.json` for synchronous setup.
- One lossless `texture.webp` per character packs those exact PNGs for rendering.

OpenRaster masters open as editable layers in Krita or GIMP. Each uses the
original 1024 x 1536 canvas, with fully aligned, named layers. Qi has 22 parts;
Artifact101 has 27, including separate irises, sclera and eye frames. Hair front/back/side locks, arms/hands, sleeves, central
clothing, accessories, eyes, upper lashes, brows and mouth are separate.
The braid is independent from Artifact101's shirt and raised hand.

The visible parts are traced and extracted from the original neutral portraits,
not generated as unrelated poses. AI edits reconstruct featureless skin and
clothed surfaces hidden by hair, arms and accessories. Small overlap margins
propagate each part's own edge color beneath its occluders. These are authored
2D overlap beds; large head turns and completely new hand silhouettes require
further artwork. Artifact101's forearm turns around its elbow through approximately
-25 to +9 degrees, with a blended wrist bend. It retains the source hand shape.
The right forearm/hand masks exclude sleeve strips and hair between the fingers.
`arm_art.py` completes the exposed sleeve from the existing arm-free underpainting
and the lower back-hair lock from the existing focused source portrait. Those
patches are baked into the neutral layers once, with no runtime image selection.

## Rig and motion

Seven base bones form the hierarchy: root, torso, head, two arms, two hair
roots. Artifact101 adds a wrist, index finger and grouped finger joint, for ten
bones. The right arm's pivot is the bent elbow. Dense hand and forearm meshes share
wrist weights through their overlap, then blend back to the elbow down the forearm.
Every mesh vertex has explicit normalized bind weights. `bind.mjs`
applies the hierarchy and facial/hair deformation; `draw.mjs` renders its triangles.
`motion.mjs` drives a damped hair spring, head look, breathing, subtle arm motion,
asymmetric blink timing, brows, eye openness and mouth curvature. Artifact101's
irises move within deformed aperture clips, underneath independent eye frames and
lashes. `articulation.py` authors iris caps, hidden sclera and hand bind weights
from the neutral artwork; no model inference is used for these parts.

Expression paths remain compatible with story records, but only select parameter
targets. **No expression image is fetched, swapped, dissolved or blended by the
active rig.** Eyelashes remain independent artwork and move toward a curved
closed-lid position as the eye mesh closes. Facial states ease continuously;
blink time and hair velocity survive emotion changes and narrative replies.
Editor B also returns an allowlisted emotion; reader A uses existing expression ids.
Hand parameters ease toward the selected emotion alongside the facial parameters;
pause and interrupted targets preserve their current values. Speech motion follows
displayed typing, not audio phonemes.

The runtime loads one texture, draws at up to 30fps, caps its backing store at
1024 x 1536 and pauses offscreen or in hidden tabs. Touch uses idle motion;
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
