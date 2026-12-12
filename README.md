# 栗世界 / Set of Chestnut

栗世界 is a bilingual interactive visual fictional novel about the post-Miracle world: the Sylph Corridor, stratospheric balloon infrastructure, hibernation, forgetting as a profession, and the people who remain awake inside an abundant but quiet age.

The [illustrated reader](docs/general/reading-design.md) opens with a Chinese
cover, a brief prologue and an index of four terms. Choose a character viewpoint
or a fragment. Adjust the type size, follow a definition and return to the
exact paragraph. **动效** switches the page effects for the current visit.

## Storyboard and authoring

Start at **故事板** (`/storyboard`) to read a scene by paragraph, follow its
references or jump to a shot on the route map. The Chinese storyboard uses
the published fragments and cast. It keeps the original line visible when
an alternative branches away. **专注阅读** expands the current frame. Use
Left and Right for pages, Space to advance and Escape to return to the desk.

On direct localhost, **进入创作** opens `/studio`. Pin a line, add a constraint,
write a choice or request three alternatives. Rehearse each route before
previewing and confirming any manuscript change. Use **设定集** for world
rules, original character cards and continuity checks. **美术审片** opens the
local scene and rig review at `/art-review`. A shot can change its subject,
expression, motion and framing independently of its dialogue.

See the [workflow and release guide](docs/content/storyboard-studio.md) for
browser backups, private screenings and the separate reader build.

The [interactive motion studies](docs/general/motion-studies.md) can be
previewed offline or edited and linked as HTML nodes in Kaleidoscape.

## Homepage Goals

- Present the core world setting for the post-Miracle era.
- Show up to five randomly selected side-story fragments on each refresh through `components/StoryCarousel.jsx`.
- Use card-like visual fragments that occupy 80% of the horizontal carousel space, with media backgrounds and lower-left text.
- Reserve character cards for generated media, portraits, and scene art.
- Use `components/CharacterDisplay.jsx` for game-dialog-style character interactions.
- Keep utility routes available but separate from the main story experience.

## Side Stories

Side-story fragments live in `data/sideStories/`.

- Add or edit fragments as per-language markdown in `data/sideStories/<id>/{zh,en}.md`.
- Put artwork or placeholder media under `public/story-media/`.
- Each fragment's frontmatter carries `time`, `media`, `order`, and a localized `kicker`; the body holds the title and prose so the language toggle can switch the whole homepage.
- The homepage randomly selects at most five fragments from this folder on refresh.
- Terms written as `【term】` are linked automatically when a matching definition exists in `data/definitions/`.

## Definitions

Definition files live in `data/definitions/`, parallel to `data/sideStories/`.

- Add one markdown file per term.
- Use the first `#` heading as the displayed term.
- Use `aliases` frontmatter for English labels or alternate spellings.
- The first paragraph becomes the hover tooltip text.
- The `/defn` page includes passage-level examples and links back to the source.
- `components/DefinitionText.jsx` turns labeled terms such as `【奇迹】` and `【精灵回廊】` into links with local hover summaries.

## Character Displays

Character memories and multishot dialogue examples live under `data/narrative/characters/<id>/`,
with media under `public/characters/<id>/`. Shared future events live under
`data/narrative/events/`. Openings demonstrate voice and responses; their stories
are compacted into dated memories and do not become fixed reader scenes.

On a local deployment, enter Artifact101 to edit stories with the writing
companion through the same full-window character display as reading. Its three
default choice slots are **Preview**, **Save**, and **Custom dialogue**. Selecting
Custom dialogue is an inline textarea: focus expands it horizontally, it grows
through five lines, and longer input scrolls. Escape retains the draft.
B selects the two operation slots from the conversation: asking to download
offers **Download / Back / Custom dialogue**. Settings, history and previews
appear inside the existing dialogue box, with no separate toolbar or modal.
The web version opens Artifact101 in reading mode and forbids all
project-file writes. Local editing requires no author password. Other character
routes enter reading mode: A performs the addressed character using limited
knowledge, then B checks the scene and supplies at most three choices. Generated
stories save in the browser, can be rewound, and can be reviewed for canonical
adoption in the local editor. **Dialogue ZIP** downloads or imports an independent
archive of all reading sessions, fixed dialogue records and writing discussions.

New writing discussions start with a model-led chat inspired by a random existing
story passage. Replies paginate locally into at most three rendered lines. The
initial title is **故事之前的**; topic changes and contextual input hints come from
the model. The saved-message notice includes sending, waiting, receiving, parsing
and validation progress from the actual request.

Copy `sample.env` to `.env.local` and configure the provider and A/B model ids,
or ask Artifact101 for model settings; an unconfigured editor offers that choice
without needing an AI request. Reading settings are reachable through the
backlog's **Custom dialogue** entry. Public deployments should set
`NARRATIVE_DEPLOYMENT_MODE=preview`. Public AI calls use a reader-supplied key
with the server-configured endpoint and published context. A running Node
server is required for dynamic features. Local author saves
require persistent writable project storage. See [Narrative agents](docs/content/narrative-agents.md)
for configuration, context rules, and current limitations.

## Character Animation

Qi and Artifact101 have animated hair, natural blinking, breathing and smooth
rig-driven facial expressions in dialogue. Each character has one unified model
with independent hair, arms, clothing and facial PNG layers plus an editable
OpenRaster master in `public/source/live2d/`. Expressions move the same rig.
Motion is on by default, respects reduced
motion, and can be switched to still artwork in the shortcuts/settings panel.
See [Character animation](docs/LIVE2D_EXPERIMENT.md) for rigging and asset generation.

Open `/cast/sample` for Artifact101's eight emotion targets, slow playback,
pause, original-art comparison and front/back/side hand inspection. Its 73-layer
model has articulated fingers, independent cloth/accessory springs, opening lips
and pupils that dilate. Eye tracking starts on; hand poses follow the emotion.
The shared renderer retains one atlas and makes no narrative requests.

## Documentation

The `docs/` directory is intended to be published as a GitHub Pages documentation site.

- Docs entry: `docs/index.md`
- Add side stories: `docs/content/side-stories.md`
- Add characters and dialogue: `docs/content/characters.md`
- Narrative editing and reading: `docs/content/narrative-agents.md`
- Add definitions: `docs/content/definitions.md`
- Current version: `v0.1.4`

## Internationalization

Homepage frame copy is bilingual.

- Site copy: `data/siteContent.js`
- Side-story fragments: `data/sideStories/<id>/{zh,en}.md`
- Runtime hook/provider: `lib/i18n.js`
- Locale storage key: `chestnut-locale`
- Supported locales: `zh` (`en` is currently under maintenance)

## Agent Notes

Canonical agent guidance is supplied by the root `AGENTS.md` submodule. `CODEX.md` and `CLAUDE.md` include the project rules in [docs/AGENTS.md](docs/AGENTS.md). Read its author-data boundaries before development: code work does not authorize story changes. All retained media lives under `public/`, including source art in `public/source/`. The round-end checklist lives in `docs/LLM_CHECK.md`.

## Development

The interface uses cyan, ocean blue and amber on pale paper. The local art
reviewer at `/art-review` compares three KALEIDOSCAPE color studies and preserves
the original artwork. See the
[restart brief](docs/general/colorization-and-art-theme.md) and [task plan](docs/TODO.md).

Use Node 24 as pinned in `.nvmrc` (minimum 20.9). For review, run tests and
builds offline. Inspect the hosted result after an authorized deployment.
Do not start a local preview server for review.
The commands below remain available for explicit local authoring sessions.

```bash
npm ci
npm run dev -- --hostname 127.0.0.1
```

Open `http://127.0.0.1:3000` on the authoring computer.

## Build

```bash
npm run test:narrative
npm run build
npm run test:studio-ui
npm run build:reader
```

Set `CHESTNUT_BUILD_DIR=.next-qa/restart-build` to isolate validation build output.
The reader command creates and checks a new `build/reader-*` tree. Deploy only
that tree for public reading. Keep the full author checkout and private
exports offline. Building alone does not upload or publish anything.
