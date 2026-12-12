# Chestnut-24 Agent Notes

This project inherits the canonical agent rules from the root `AGENTS.md` submodule.

## Editing Boundaries (Read Before Every Task)

- This is an author-owned novel and its reading/writing application. A request
  to develop the application, fix a bug, organize files, or update documentation
  is not permission to author, correct, translate, summarize, or expand the story.
- Treat all `data/` files as protected author material, including prose, dates,
  profiles, site copy, preferences, prompts, and media/dialogue metadata. Read
  them for context. Add content only after the author confirms the concrete
  proposed text and destination. Change or remove existing content only when
  the author explicitly approves that edit. An instruction naming the exact
  change already supplies approval; do not ask for it again.
- Before a content migration, show the source-to-destination mapping, the text
  being retained or changed, and unresolved dates or interpretations. Resolve
  contradictions with the author; do not silently select the most plausible year.
  Keep proposals in the conversation, outside runtime-loaded `data/`.
- Preserve the working tree at task start. Do not rewrite, revert, stage, or
  commit another task's changes. Test fixtures belong in temporary test
  directories, never in the author's manuscript. Browser Save writes real
  data: do not use it as a smoke test against the project story directory.
- Work in `pages/`, `components/`, `lib/`, `styles/`, `scripts/`, and `tests/`
  for application changes. A required change to a loader or schema does not
  authorize changing the narrative values that it loads.
- Check `docs/LLM_CHECK.md` before finishing. If story decisions remain pending,
  report them explicitly; do not describe the content migration as complete.

## Repository And Media Layout

- All retained media belongs under `public/`, including source images,
  generated variants, editable masters, contact sheets, audio, and runtime art.
  Keep existing runtime URLs stable when moving source material.
- Runtime directories: `public/story-media/` for fragments/home art,
  `public/characters/` for portraits/backgrounds/models, `public/animation/`
  for scene layers, and `public/music/` for local audio.
- Source directories: `public/source/art-source/` for existing art iterations,
  `public/source/live2d/<id>/` for editable ORA masters and previews, and
  `public/source/imagegen/` for retained generated inputs and masks.
  Extend these by purpose; do not recreate root `assets/`, `art-source/`,
  `output/`, or `tmp/` as media stores. Put scripts and prompts in `scripts/`.
- `public/` is directly served. Narrative memories, private prompts, author
  discussions, credentials, and history exports are not media assets and must
  never be moved there. Use OS temporary storage for disposable test output.
- For approved media moves, preserve bytes, update consumers and rebuild
  scripts, and verify references. Do not regenerate, prune candidates, or
  substitute artwork as part of a directory cleanup.

## Character Memories And Shared Events

- The current authoring target is one consolidated `memory/` collection per
  character under `data/narrative/characters/<id>/`, following `yuxuqing` and
  `yuxuyun`. Use one prose record per past event, not one giant history file
  and not parallel histories in `memory.md` or `canon/`. `opening/` retains
  original dialogue as multishot examples, separate from those compact records.
- Name records `YYYYMMDD.md` when the date is established, `YYYYMMXX.md` when
  only month is known, or `YYYYXXXX.md` when only year is known. Use
  `memory/index.md` for undated material and interpretation boundaries; never
  infer a story date from the computer clock. Consolidate same-date material
  in that date's document instead of inventing different dates.
- Decompose an opening only after reviewing its chronology with the author.
  Retain original prose in multishot examples; compact the included stories into
  dated memories and distinguish recollection, dream, belief,
  nested fiction, and mutually exclusive branches. A possible route is not
  an event the character necessarily experienced. Do not fill gaps or merge
  another character's knowledge into the record.
- Openings are server-side multishot examples, never fixed reader scenes or
  observed session history. A receives its own examples separately from memories;
  B reviews all examples separately from world records. Public cast props contain
  only presentation metadata, never example prose or fixed graphs. Keep profiles.
- Retain confirmed source dates: The Miracle is 2056, Qi's initial meeting
  recollection is 2067, and her city visit is 2283-06-05. Shared markers live in
  events/2056XXXX.md, events/2067XXXX.md, and events/22830605.md. Artifact101's
  2026/2027 lighthouse records are nested fiction, not shared-world events.
- Shared world events belong in `data/narrative/events/`, with the same date
  filename convention. A year-only event such as `2056XXXX.md` is valid author
  material; leave `at` absent until an exact timezone-bearing timestamp is
  confirmed. Never invent January 1 or midnight to satisfy a scheduler.
- A date-shaped filename does not enforce knowledge availability or deadlines.
  The runtime uses `knownAt` or calendar-precision `knownOn` (YYYY, YYYY-MM,
  YYYY-MM-DD) for memory/example disclosure, and confirmed `at` timestamps for
  scheduled events. Date-limited material is withheld when the clock is unknown.
  `knownOn` compares the supplied precision against the UTC calendar of the story
  clock; it does not invent an exact timestamp. Year-only events are context.
- The author editor's Preview and explicit Save remain required for adopting
  suggestions. Generated dialogue, proposed preferences, and imported history
  never authorize automatic additions or changes to project data.

## Project Summary

Chestnut-24 is an independent Next.js interactive visual fictional novel with preserved utility routes.

The homepage should be treated as a visual novel surface first:

1. Present a concise prologue.
2. Explain the post-Miracle world, the Sylph Corridor, hibernation, the forgetting profession, Qi, and Work 101.
3. Show randomly selected side-story fragments from `data/sideStories/`, at most five per refresh.
4. Keep tools, dev notes, and invented unrelated plot hooks out of the public homepage.

## Product Rules

- Keep the main navigation simple and internal.
- Keep external links out of the primary UI unless explicitly requested.
- Maintain bilingual homepage content through `data/siteContent.js`.
- Do not render workflow notes, build notes, progress summaries, or utility catalog copy as homepage content.
- Do not invent unrelated story fragments such as one-off locations, incidents, or characters that are not connected to the provided world outline.
- Put publishable side-story fragments in `data/sideStories/` and media assets in `public/story-media/`.
- Put reusable world definitions in `data/definitions/`; the `/defn` page and inline hover links are generated from these markdown files.
- Use `【term】` labels in story copy when a local definition should be linked.
- Use `components/StoryCarousel.jsx` for front-page fragments; cards should occupy 80% of the horizontal carousel space.
- Keep the carousel cyclic, drag-enabled, and dot-indexed. Carousel cards are links; the shared `Carousel` only captures the pointer once a real drag starts so a tap still navigates. Do not call `setPointerCapture` on pointer-down.
- The Fragments and Cast nav entries are standalone pages (`/fragments`, `/cast`) rendered as card-list grids; each card links to a detail page. Side-story cards open a blog-style post at `/fragments/[id]`; character cards open the dialogue page at `/cast/[id]`.
- Character data is split into a language-neutral `graph` (node `expression` / `background` / `bgm`, plus `next` for sentence nodes or `choices` for decision nodes) and per-locale `lines` (title, text, and choice labels). Keep most nodes as continue-only sentence nodes; decision nodes must offer two or more choices. Author the graph once; localize only the text.
- Use `components/CharacterDisplay.jsx` for the game-dialog character experience. On `/cast/[id]` it opens as a full-window modal (everything except the navbar) with the back button embedded in the upper-left of the stage. Keep the six tooltip controls (back to last choice, back to last sentence, backlog, auto play, next sentence, next choice). Auto play and the "next" controls advance sentence nodes only and pause on decision/end nodes.
- Use `components/BgmPlayer.jsx` for background music (corner circle that expands to a panel holding an Apple Music embed with its own controls). BGM `bgm.src` values are Apple Music embed URLs; the iframe stays mounted while collapsed so playback continues. Cross-origin embeds only play once deployed to a real domain — they will not play on localhost, which is acceptable. Scene changes switch `background` and `bgm` from the active node, with a crossfade on the background image.
- Localization policy: author Chinese (`zh`) fully; use placeholders for English (`en`) until a translation pass is explicitly requested. The maintainer previews the Chinese site only.
- The 2026-11-27 direction supersedes the monochrome theme: use cyan/sky blue,
  ocean ink, amber light and pale paper based on the owner's `reference/` images.
  Keep type readable and motion purposeful; respect live reduced-motion changes.
  New generated art stays in a review queue until the author selects it.
- Record meaningful implementation progress in `docs/PROGRESS.md`.
- Do not modify the root `AGENTS.md` submodule; project rules live here in `docs/AGENTS.md`.

## Narrative Workspace (Current Override)

- `/cast/artifact101` opens the author editor only for direct localhost access;
  public access opens reading and must reject author APIs. There is no author
  password or token setting; direct localhost and same-origin checks are required.
  `NARRATIVE_DEPLOYMENT_MODE=preview` is an unconditional author-access lock.
  Other cast routes open reading
  with a separate player viewpoint and interlocutor. Cast routes use server
  rendering so new characters do not require a build.
- The source of truth is `data/narrative/characters/<id>/`, with shared events
  in `data/narrative/events/`. `opening/<locale>/` supplies server-side multishot
  examples; only its presentation metadata may enter public cast props. Keep
  memory, example prose, prompts and future events out of page props and assets.
- Both modes share `NarrativeStage` and the original full-window
  `CharacterDisplay`. Keep the same geometry, portrait, BGM and playback controls.
  Generated scenes use valid local expressions, backgrounds, and local BGM
  tracks from `data/characters/index.js`; a `none` track stops music.
- Local editing uses three original choice slots: Preview, Save, Custom dialogue
  (an inline textarea expanding horizontally on focus, growing through five lines
  then scrolling). Escape keeps the
  draft; only Send or Ctrl/Cmd+Enter submits. B selects two allowlisted operations;
  utilities are offered only
  through those slots, never executed by a model response. A download request
  offers Download / Back / Custom dialogue. Show settings, history and previews
  inside the existing dialogue box, without extra toolbars, sidebars or utility
  modals. The author explicitly replaced the former custom-input modal.
  Reader story choices remain 1–3; the original backlog opens custom dialogue
  and reading settings. Both modes share inline settings and ZIP utilities.
  Before model configuration, the editor may offer Settings / Back locally.
  Utility-only responses use `preserveDraft` to retain candidates and revisions.
  B prepares revisions and new characters/events from conversation.
  Cache author messages before inference and replies when received. A preview
  must load before saving; changed candidates require a fresh preview.
- A receives its addressed character's available records and observed history.
  B separately receives global records and reviews the scene before returning
  1–3 choices. Do not pass B's hidden rationale or events into A or page data.
- Only an explicit editor save changes canon or preferences. Model suggestions
  are reviewable drafts; reader episodes remain local sessions until adopted.
  Respect file revisions and preserve alternate futures on rewind.
- ZIP history import/export runs entirely in the browser. Include all viewpoints,
  fixed dialogue records, reading progress and writing discussions, but never
  settings or credential storage. Imports merge into cache, not project files.
- Public generation may only use the server-configured inference endpoint;
  a player-supplied endpoint must never receive unpublished model context.
- Model and context rules: `docs/content/narrative-agents.md`. Configuration:
  `sample.env`; no real `.env` or credentials may be committed. Server keys must
  not be forwarded to browser-overridden API endpoints.
- Run `npm run test:narrative` and `npm run build` for agent/runtime changes.
  Use the explicit local mock provider for UI tests without real credentials;
  distinguish fixture verification from a real model evaluation.

## Editing Map

- Homepage: `pages/index.js`
- Navbar: `pages/navbar.js`
- Footer: `pages/footer.js`
- Bilingual content: `data/siteContent.js`
- Side-story fragments: `data/sideStories/<id>/{zh,en}.md`
- Side-story parser: `lib/sideStories.js`
- Public storyboard: `pages/storyboard.js`, `components/story/`, `lib/atlas.mjs`
- Local authoring and continuity: `pages/studio.js`, `components/studio/`, `lib/studio/`
- Isolated reader build: `scripts/build-reader.mjs` and `scripts/verify-reader.mjs`
- Definition markdown: `data/definitions/<slug>/{zh,en}.md`
- Definition parser: `lib/definitions.js`
- Shared markdown/frontmatter helpers: `lib/markdown.js`
- Inline definition tooltip/link component: `components/DefinitionText.jsx`
- Definition page: `pages/defn.js`
- Character multishot dialogue examples: `data/narrative/characters/<id>/opening/<locale>/*.md`
- Consolidated character memories: `data/narrative/characters/<id>/memory/`
- Shared events: `data/narrative/events/`
- Narrative runtime and APIs: `lib/narrative/`, `pages/api/narrative/`
- Editor, reader and settings UI: `components/narrative/`
- Character markdown parser: `lib/characters.js`
- Character global settings + loader (BGM, chrome, `getCharacters()`): `data/characters/index.js`
- Character dialogue component: `components/CharacterDisplay.jsx`
- Background music component: `components/BgmPlayer.jsx` (Apple Music embeds; track URLs live in the character `bgm` data)
- Fragments pages: `pages/fragments/index.js`, `pages/fragments/[id].js`
- Cast pages: `pages/cast/index.js`, `pages/cast/[id].js`
- Story media placeholders: `public/story-media/*`
- Character media placeholders: `public/characters/*` (e.g. `public/characters/artifact101/`)
- i18n hook: `lib/i18n.js`
- Site styling: `styles/world-archive.css`

## Local Build

1. Install Node.js 24 as pinned in `.nvmrc` (minimum 20.9).
2. Run `npm ci`.
3. Run `npm run dev` for local development.
4. Run `npm run build` before review or release.

On Windows PowerShell, use `npm.cmd` if script execution policy blocks `npm.ps1`.

## Review Flow

At the end of each modification round:

1. Run the relevant validation command.
2. Smoke-test `/`, `/defn`, `/fragments`, and `/cast`.
3. Check that visible external links and dev/process notes have not been reintroduced into the homepage.
4. Update `docs/PROGRESS.md` with a brief entry.

## Current Author Overrides

- Work directly on main. The author authorized pulling and pushing this restart,
  including existing human story edits, for Cloudflare's persistent deployment.
  Do not run a local preview server; use builds/tests and the hosted result.
- Qi and Artifact101 use one layered model each. Hair, arms, clothing and face
  parts must be inspectable PNGs and editable layers with explicit mesh bindings.
  Expressions deform that same rig; never replace or crossfade expression textures.
- Generated dialogue uses measured three-line pages, preserving the full reply.
  Request progress reflects actual network/parsing stages, without hidden rationale.
- Initial title: 故事之前的. Change it only on an explicit model topic transition.
  The inline custom input starts with 自定义对话, then uses model-supplied hints.
- New configured writing discussions start with a model-led casual opening based
  on a random existing passage. It proposes no edits and never writes canon.
