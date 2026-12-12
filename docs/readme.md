# Project Overview

栗世界 / Set of Chestnut is a bilingual interactive visual fictional novel about the post-Miracle world, the Sylph Corridor, hibernation, forgetting as a profession, and people who remain awake inside an abundant but quiet age.

The [illustrated reader](general/reading-design.md) starts with the premise,
then shows four terms, two featured characters and up to five random fragments.
The default language is Chinese. Paragraph links, a searchable glossary and
the storyboard keep the same point in the story across reading surfaces.
The page follows the system motion preference and has a per-visit toggle.

## Runtime Shape

The public storyboard (`/storyboard`) combines the timeline, linked sources
and a shot-by-shot player. **专注阅读** expands the same stage. Escape restores
the controls and reading position. A small screen shows each relationship on
its own branch. The local workspace (`/studio`) adds the manuscript
catalogue after an access check. It keeps alternative routes in the browser
until the author previews and adopts a record. World and character templates
feed continuity checks and the appropriate dialogue context. `/art-review`
stores scene-specific art revisions separately. See the
[storyboard guide](content/storyboard-studio.md).

The [four motion studies](general/motion-studies.md) demonstrate the title,
picture framing, lens and drag interactions in portable HTML.

- Framework: Next.js pages router
- Styling: Tailwind base plus `styles/world-archive.css`
- Locale state: `lib/i18n.js`
- Side stories: `data/sideStories/`
- Definitions: `data/definitions/`
- Character loader: `data/characters/index.js` with the display-name fallback in `lib/atlas-loader.js`
- Memories and multishot examples: `data/narrative/characters/`
- Shared future events: `data/narrative/events/`
- Agent prompts and server logic: `data/narrative/prompts/`, `lib/narrative/`
- ZIP dialogue archives: browser-side `fflate` via `lib/narrative/archive.mjs`
- Author and generation endpoints: `pages/api/narrative/`
- Runtime media: `public/story-media/`, `public/characters/`, `public/animation/`, `public/music/`
- Source media and editable masters: `public/source/`
- Author-owned data boundaries and migration rules: `docs/AGENTS.md`

## Repository Editing

All retained media, including source artwork, lives under `public/`. Scripts
live under `scripts/`; private narrative text stays under `data/`. Data changes
require author confirmation of the proposed addition or explicit approval of
the existing-text edit. Character prose targets a consolidated `memory/`
collection with dated or partial-date event files. Openings are multishot
examples, separate from memory and session history. Shared event markers retain
the existing 2056, 2067 and 2283-06-05 dates. See [project rules](AGENTS.md).

## Character Animation

Qi and Artifact101 use a Canvas 2D character rig with independently animated
hair and facial parts, breathing, natural blinks and continuous expression
transitions. The dialogue settings retain a saved still-art option, and reduced
motion uses the original portrait. Touch devices support idle animation. The
single texture per character and editable OpenRaster masters use independent hair,
arm, clothing and face layers. Emotion changes move the same rig. There are no
extra runtime dependencies; see
[Character animation](LIVE2D_EXPERIMENT.md) for authoring and validation.

`/cast/sample` isolates Artifact101 in the shared renderer, with eight emotion
targets, 0.1x–1x playback, pause and an actual-pose table for intermediate states.
It has no narrative API or storage effects, exposes texture errors, and provides
a per-visit reduced-motion override. Run `scripts/puppet/verify-sample.mjs` for
the dedicated browser check.
Artifact101's 73 layers include front/back/side hands with shared finger landmarks,
separate pupils, lip surfaces, sleeve cuffs, tie pieces and hair accessories.
Emotions drive both arms and individual fingers. Opposing hand movements take
separate paths; each fabric or accessory has its own spring response. Hair loops
retain transparent openings. Eye tracking starts on. The sample also offers
hand-view inspection, speech, surprise and comparison with the original portraits;
moving the pointer cannot change a hand pose.

## Definition Surface

The `/defn` route lists world-setting terms parsed from markdown. Inline labels written as `【term】` are linked by `components/DefinitionText.jsx` when the term exists in `data/definitions/`.

## Local Development

For generated dialogue, copy `sample.env` to `.env.local`, supply a compatible
provider key and model ids, and restart the server. With direct localhost
access, `/cast/artifact101` opens editing; public access opens reading instead.
Set `NARRATIVE_DEPLOYMENT_MODE=preview` on public deployments to prohibit author
document access and all file writes regardless of request headers. Local editing
needs no author password; only direct localhost requests may access the editor.
Public AI continuation uses published context and a reader-supplied key
through the configured provider endpoint. A reader can play exported choices
without any model or key.
The editor and reader share the same full-window `NarrativeStage` and
`CharacterDisplay`, including portrait, scene, playback controls and dialogue box.
Editing defaults to Preview / Save / Custom dialogue. Selecting Custom dialogue
expands an inline textarea horizontally; it grows to five lines then scrolls.
Escape retains the draft. Replies paginate by the rendered font and width into
three-line pages without losing text. Sending/waiting/receiving/parsing/validation
progress appears below the saved-message notice. A new writing discussion opens
with a model-led chat inspired by a sampled 1,000–2,000-character existing passage.
The initial title is 故事之前的; the model changes it on topic transitions and supplies
contextual input placeholders.
B chooses the two
operation slots; requesting a download offers Download / Back / Custom dialogue.
Utilities and change comparisons occupy the existing text area, with no editor
toolbar, sidebar or utility modal. Reading keeps its 1–3 story choices; its backlog
provides access to custom dialogue and reading settings. Editing discussions,
draft input, action slots and pending candidates restore
from browser cache. The editor writes reviewed changes to
the project filesystem; generated reading sessions stay in browser storage
until exported as an independent ZIP or explicitly adopted locally. ZIP imports
merge all viewpoints and writing discussions into browser cache, preserve
conflicting futures, and never call a file-write endpoint. Cast routes use server rendering so newly
added characters are immediately available. Pure static hosting does not support
this workflow. See [the narrative guide](content/narrative-agents.md).

```bash
npm ci
npm run dev -- --hostname 127.0.0.1
```

For an authoring session use Node 24 and open `http://127.0.0.1:3000`.

## Build

```bash
npm run test:narrative
npm run build
npm run test:studio-ui
npm run build:reader
```

The reader build projects only the public materials into a fresh folder,
checks the compiled cast pages and disables editing even on loopback.
An optional HTTPS `/review` login grants read-only access to a selected package.

Set `CHESTNUT_BUILD_DIR=.next-qa/restart-build` for isolated build validation.
Use Cloudflare for review; do not start local preview servers.

Request progress shows only the latest log entry on one line, with ellipsis
for long messages. The separate save/error notice also stays on one line.

Custom-option helper text occupies one line and truncates with an ellipsis to
fit the available option width, including while focused. Typed drafts retain
their full text and expand through five lines before scrolling.
# Color and motion restart (2026-11-27)

The workspace is `D:/Documents/Nextcloud/Dev/Chestnut-24`. The new art direction,
PCP task hierarchy and local candidate workflow are recorded in
[the restart brief](general/colorization-and-art-theme.md). Local `/art-review`
offers three candidate color studies and five approval tracks for each scene.
Use the reader tree for authorized hosted review.
