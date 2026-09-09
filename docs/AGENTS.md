# Chestnut-24 Agent Notes

This project inherits the canonical agent rules from the root `AGENTS.md` submodule.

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
- Keep the primary visual theme monochrome: black, white, gray, and low-saturation accents only. Titles in heroes and cards use the top-to-bottom `titleFadeDown` reveal.
- Record meaningful implementation progress in `docs/PROGRESS.md`.
- Do not modify the root `AGENTS.md` submodule; project rules live here in `docs/AGENTS.md`.

## Narrative Workspace (Current Override)

- `/cast/artifact101` opens the author editor only for direct localhost access;
  public access opens reading and must reject author APIs, even with a token.
  `NARRATIVE_DEPLOYMENT_MODE=preview` is an unconditional author-access lock.
  Other cast routes open reading
  with a separate player viewpoint and interlocutor. Cast routes use server
  rendering so new characters do not require a build.
- The source of truth is `data/narrative/characters/<id>/`, with shared events
  in `data/narrative/events/`. Only `opening/<locale>/` is parsed for public
  fixed dialogue. Keep private memory, canon, prompts and future events out of
  page props and public assets. Closing fixed choices target `@agent`.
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
- Definition markdown: `data/definitions/<slug>/{zh,en}.md`
- Definition parser: `lib/definitions.js`
- Shared markdown/frontmatter helpers: `lib/markdown.js`
- Inline definition tooltip/link component: `components/DefinitionText.jsx`
- Definition page: `pages/defn.js`
- Character opening dialogue: `data/narrative/characters/<id>/opening/<locale>/*.md`
- Character histories and adopted canon: `data/narrative/characters/<id>/`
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

1. Install Node.js 18 or newer.
2. Run `npm install`.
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

- Work directly on main and commit locally; do not create branches or push.
- Qi and Artifact101 use one layered model each. Hair, arms, clothing and face
  parts must be inspectable PNGs and editable layers with explicit mesh bindings.
  Expressions deform that same rig; never replace or crossfade expression textures.
- Generated dialogue uses measured three-line pages, preserving the full reply.
  Request progress reflects actual network/parsing stages, without hidden rationale.
- Initial title: 故事之前的. Change it only on an explicit model topic transition.
  The inline custom input starts with 自定义对话, then uses model-supplied hints.
- New configured writing discussions start with a model-led casual opening based
  on a random existing passage. It proposes no edits and never writes canon.
