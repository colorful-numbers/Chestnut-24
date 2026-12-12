# Progress Log

## 2026-12-12 Storyboard reading and controls

Added focus mode, direct navigation between timeline entries and frames,
and a compact connection map. The [studio guide](content/storyboard-studio.md)
describes the controls. Isolated browser checks include small landscape
screens and a composer that stays open during rotation.

## 2026-12-12 Illustrated reader

Replaced the long cover sequence with [a responsive reading layout](general/reading-design.md).
Added local typography, direct source returns, a searchable index and optional
motion. The original illustrations, rigs and manuscript remain unchanged.

## 2026-12-12 Motion studies

Built [four interactive HTML studies](general/motion-studies.md) and verified
their shared timeline, standalone exports and reduced motion behavior.

## 2026-12-12 Visual novel storyboard

Added a [source-linked storyboard and local studio](content/storyboard-studio.md), character and world cards, continuity reports, per-shot staging, scene art reviews, and separate reader and screening exports. [Verification](LLM_CHECK.md) covers both builds and isolated browser fixtures. No manuscript or art selection changed.

## 2026-11-27 Color and motion restart

Added cyan/blue/amber styling, repaired reveal re-observation, removed competing hero introductions and blur-heavy glyph motion, and made reduced-motion changes settle clocks and reset depth. Added /art-review with three locally rendered KALEIDOSCAPE candidates and explicit selection export. Organized 24 PCP sessions under Fictions with nested tasks. Included existing human narrative/settings edits and new Yuxuqing/Yuxuyun entries as explicitly requested. No authored prose was rewritten. Remote main was pulled and was already current. Local previews were stopped at the author request; validation uses tests/builds and hosted Cloudflare review. 58 tests and the production build passed. Cloudflare deployment verification follows the push.

## 2026-09-11

- Artifact101 now has 73 independent PNG layers and 109 bones: both articulated
  arms, ten fingers, front/back/side hand surfaces, pupils, lip/cavity surfaces,
  sleeve cuffs, tie pieces and separate braid/bow attachments. The checked-in
  static portraits supply the hand views; no new inference was needed.
- Shared finger landmarks align the directional surfaces during rotation. Rigid
  wrists retain forearm attachment independently from the palm cages. Opposing
  hand movements take separate paths. Happy eyes close into curved lashes;
  surprise opens the mouth and dilates pupils. Speech follows displayed typing.
- Hair cleanup preserves negative space across bangs, back hair and scalp. The
  assembled master clears the formerly opaque floating-strand openings. Each
  fabric/accessory attachment has its own damped spring and remains pausable.
- The sample exposes eight states, directional hand inspection, static-reference
  comparison, speech and facial/hand/material parameters; gaze defaults on.
  Numerical checks, pixel/ORA checks and deterministic transition strips were
  inspected. Production verification is recorded in the round checklist.
- Reduced finger mesh density, omitted transparent cells and drew rigid layers
  directly. The final deterministic full-size poses measured 8.7–18.5 ms per
  draw in local Edge, while preserving all 73 painted layers and finger joints.
- Final staged snapshot passed 55 tests, the production build and both Edge
  suites. Production-fixture Artifact101 draws measured 23.2–31.4 ms; sample
  controls, actual speech/gaze/emotion rendering and both character routes passed.
  No real provider evaluation or manuscript writes; unrelated edits remain outside
  the local main commit. The existing development server was preserved.

## 2026-09-10

- Corrected Artifact101's emotion gestures: arm/wrist/finger values now belong
  to each mood and ease independently of gaze. The sample starts with eye tracking
  off and waits for hands as well as the face before reporting a settled pose.
- Fixed forearm and hand masks that carried sleeve strips/hair. Completed the
  exposed sleeve and lower hair from existing source artwork, moved the elbow and
  wrist pivots, and shared wrist weights through both meshes. All seven targets
  visibly reposition the same hand; no expression swaps or new inference.
- Keyboard-only browser checks cover transitions, pause, interruption and gaze
  independence. Deterministic renders inspect all seven poses; mesh tests check
  wrist attachment, distinct fingertip positions and positive triangle orientation.
  Updated the 27-layer texture, manifests and ORA together; Qi remains unchanged.
  Final staged snapshot: 51 tests, production build, Edge sample checks and seven
  HTTP routes passed. Existing access/settings work stays outside this commit.

- Fixed Artifact101 cursor interaction: the old eye mesh only blinked and head
  motion never displaced its pupils. Added separate iris, sclera and eye-frame
  layers with deformed aperture clips, plus reconstructed hidden iris caps.
  The raised hand now has wrist/index/grouped-finger joints and dense blend weights.
  Updated its model, texture and editable master to 27 layers and 10 bones.
- Sample eye and hand tracking default on, with separate toggles and real pose
  readouts. Pointer normalization uses current canvas bounds after zoom/scroll.
  Bounded the hand range to the source overlaps and blended the wrist attachment.
  Checks cover pupils relative to eyelids, fingertip displacement, pause, zoom,
  pointer leave, all emotions, mobile controls, one texture and no API requests.
  49 staged tests, production build, browser checks and seven HTTP routes passed;
  ORA reconstruction matches its assembled preview. No manuscript changes.

- Added `/cast/sample` to inspect Artifact101 alone with the shared renderer.
  Seven emotion targets remain clickable during transitions; slow playback,
  pause, face enlargement and actual painted parameters expose intermediate poses.
  The page uses no narrative provider or story cache. It reports load failures,
  offers retry and makes reduced-motion activation explicit for the current visit.
- Verified all seven states, intermediate pause/resume and target interruption,
  one texture and no expression-image/API requests, desktop/portrait/landscape,
  reduced motion and failed-load recovery in Edge against the production build.
  Fixed the sample's mobile clipping with an independently scrolling control panel.
  47 staged-snapshot tests (48 workspace tests), build and seven HTTP routes pass.
  Existing author/access edits remain separate; no artwork or manuscript changes.

- Custom-option helper text now uses a separate single-line ellipsis layer
  within the input's available width. Long hints cannot wrap or affect textarea
  scroll height; full hints remain accessible as descriptions and hover titles.
  Typed drafts retain multiline growth and the five-line scroll limit.
- Verified in headless Edge at 1440x900, 390x844 and 844x390, both collapsed
  and focused, with a long generated-style hint and a nine-line draft. No empty
  input Y overflow; clearing a draft restores the single-line space. 47 tests,
  production build and main route checks passed. No inference or story writes.

- Request progress renders only its latest entry instead of a scrolling list
  of three visible rows. Log messages and the separate save/error notice stay
  on one line with ellipsis; full text remains in the DOM and hover title.
- Removed log auto-scrolling. The shared status component applies this compact
  presentation to editor and reader. No story data changed.
- 47 tests, production build and five route HTTP checks passed. No live-provider
  or visual browser evaluation; unrelated working-tree changes preserved.

## 2026-09-09

### Confirmed chronology and multishot examples

- Adopted the author's instruction to keep source dates. Added shared event
  markers for The Miracle (2056), Qi's initial-meeting recollection (2067), and
  the ruined-city visit (2283-06-05), without invented times or scheduler at values.
- Compacted Qi's opening into dated memories plus undated boundaries. Compacted
  Artifact101's existing 20260909/20270321 lighthouse records, retaining full
  original prose as multishot examples and undated self-descriptions separately.
  Yu Xuqing and Yu Xuyun's author-written memories remain unchanged.
- Openings now serve as multishot examples, separate from memories and actual
  session history. Cast props expose presentation metadata only; new readers
  start in generated dialogue. Original example branches are not public graphs.
- Added calendar-precision knownOn filtering for memories and examples without
  invented timestamps. Unknown-time sessions receive undated examples only.
  New adopted scenes target memory/date files; parallel canon creation is disabled.
- 47 tests and the production build passed. Six production routes returned HTTP
  200; cast props contain no example prose or fixed graphs. No real provider
  evaluation or manuscript Save smoke test. Earlier migration drafts are superseded.

### Repository media and author-data boundaries

- Moved 53 retained art/source files into public/source/art-source,
  public/source/live2d, and public/source/imagegen. Original Git blob hashes
  match every moved file; runtime artwork URLs remain valid. Updated builders,
  master-file checks, and current documentation.
- Added explicit project rules for author confirmation before data additions,
  approval of existing-text changes, consolidated dated character memories,
  partial-date shared events, and preservation of pre-existing work. CODEX and
  CLAUDE entry points include project rules; data/public have scoped guidance.
- New character creation uses memory/index.md. Existing dated memories can be
  reviewed/saved, and partial-date event ids work through proposal and save
  validation without inventing exact scheduler timestamps.
- All 44 tests, the production build, eight route/media HTTP smoke checks,
  Python script compilation, and git diff whitespace checks passed.
- Qi/opening consolidation and The Miracle event are not adopted: proposed
  years conflict with existing 2283 and 2056 references. Concrete review drafts
  are in ignored .narrative-local/structure-review, outside runtime data.
  Existing authored content and unrelated work remain untouched. No commit or
  push while these content decisions remain pending.

### Unified character models and local dialogue

- Replaced expression-atlas dissolves with one bound model/texture per character.
  Qi has 22 PNG parts and Artifact101 has 23, with independent hair, arms,
  clothing, eyes, lashes, brows and mouth. Seven hierarchical bones and explicit
  mesh weights drive motion. Editable OpenRaster masters and contact sheets live
  under assets/live2d; the public model folders expose every individual layer.
- Generated skin and clothed hidden-area underpaintings through the approved
  imagegen CLI fallback. Kept source art aligned; authored overlap at occlusions.
  Removed the old per-expression atlases and builder. Emotion changes retain the
  texture, canvas, blink timing and spring state across narrative replies.
- Added measured three-line dialogue pagination with complete text and source
  offsets, inline input expansion/growth through five lines, contextual model
  placeholders, persistent topic titles, and a model-led opening from a sampled
  existing story passage. Added real SSE-to-NDJSON request progress and cancellation.
- Added an isolated optional CHESTNUT_BUILD_DIR for validation alongside a running
  dev server after shared .next output caused missing routes in the initial rerun.
  Corrected short landscape layout and input shrinking after submit.
- The final reader check caught a position reset running only at mount in
  CharacterDisplay. Reset it on episode-key changes so new replies start at their
  first page; saved episodes still restore their position without remounting the rig.
  Browser fixtures verify full text in consecutive reader replies and page reloads.
- All 40 staged-snapshot tests pass (41 in the current working tree).
  Unit coverage and production browser checks use explicit local narrative fixtures;
  real-model prose quality was not evaluated. No canon was written by testing.
  The previous access/settings edits remain outside this feature commit.

### Decomposed Character Animation

- Replaced the three masked portrait planes with a continuous Canvas 2D mesh
  and separately extracted hair, eyes, closed lids and mouth. All nine approved
  Qi/Artifact101 expressions have checked-in lossless atlases and measured rigs.
- Added damped hair motion, natural blinking, breathing, typewriter mouth motion
  and expression-dependent posture. Expression dissolves preserve motion and
  handle rapid interruptions and stale texture loads without remounting.
- Enabled motion by default while retaining saved still-art choices, live
  reduced-motion support, unknown-art and failed-texture fallback. Touch devices
  keep idle animation; hidden/offscreen canvases stop their frame loops.
- Added a reproducible Python asset builder and a browser verification script.
  Python tools and Playwright are authoring/test dependencies only. Updated the
  animation guide, README and project overview. No source portraits were changed.

Verification: 31 tests passed and the final production build passed. Edge checks
against the production server covered `/`, `/defn`, `/fragments`, `/cast`, both
dialogue routes, pointer response, expression continuity, saved motion settings,
runtime reduced-motion changes, a 390 x 844 touch viewport and texture failure.
All nine expressions were rendered with open/closed eyes and hair displacement
for visual inspection; no page errors were reported. This remains a custom
Live2D-style rig with approximated eyelids and outer locks, not a Cubism export
or recorded-speech lip-sync system. Existing narrative edits remain separate.

## 2026-09-08

### Shared Character UI And Contextual Editor Choices

- Editor and reader now share the original full-window CharacterDisplay through
  NarrativeStage. Removed editing toolbars, separate composers, reading sidebars
  and utility modals. Preview, settings and archive content use the existing
  dialogue box; portrait, background, BGM and playback controls share the same CSS.
- Editing defaults to Preview / Save / Custom dialogue. B selects exactly two
  allowlisted operations; a download request offers Download / Back / Custom
  dialogue. Model responses never execute operations. Unconfigured or failed
  model calls leave a same-surface settings path available.
- Utility-only replies preserve pending candidates and their revisions. Preview
  gates explicit saving, reload requires another preview, and partial saves keep
  remaining candidates. Writing discussions and input continue to auto-cache.
- Reading retains 1–3 story choices. The existing backlog opens custom dialogue
  and inline reading settings, including interlocutor, duration, saves and rewind.
  ZIP utilities remain browser-only. Local/web access rules are unchanged.

Verification: 21 narrative tests and production build passed. Local fixture
browser checks covered contextual download/upload/history, inline model settings,
ZIP import, reload, and preview followed by an unchanged-source save. Compared
editor and reader stage, dialogue-window and playback-control rectangles at the
same viewport; they matched. Reader A/B fixture continuation and all three story
choices worked. Fixed option/control overlap at the tested window width. No real
model evaluation or deployment was performed; fixture text was not adopted.
Main routes returned HTTP 200; public-host author GET/POST/PUT and editor
generation returned 403, with public cast props disabling editing.

### Local Conversational Editing, Web Preview, And Dialogue ZIP

- Public requests now open reading preview and retain AI continuation while
  author document access, editor-model calls and project writes are rejected.
  The author token cannot unlock web editing. Direct localhost access retains
  editing; `NARRATIVE_DEPLOYMENT_MODE=preview` locks public deployments even
  behind a reverse proxy. Public model endpoints cannot be overridden.
- Replaced the source-editor layout with Artifact101's `CharacterDisplay`.
  The default interaction area contains a free text field, preview and save
  controls. Conversation can prepare character/event creation and story changes.
  Before/after previews check revisions; only explicit saves write files.
- Author messages, replies and suggestions are automatically cached. Pending
  editing context restores on reload. Existing generated episodes can be brought
  into conversation as material for review and possible canonical adoption.
- Added browser-only independent ZIP archives containing all viewpoints,
  generated futures, fixed dialogue transcripts/progress and writing discussions.
  Imported conflicts fork instead of replacing prior futures; unknown characters
  remain readable as archived text. Imports never write project files and exclude
  credential/settings storage. Added archive size, format and quota checks.
- Added `fflate` and updated configuration, guides and access tests. Unit tests
  use temporary fixtures; real model quality remains dependent on the configured
  provider. No generated fixture text is adopted as story canon.

Verification: production build and 20 focused tests passed. Browser checks
covered text-field conversation, preview-gated saving, reply/candidate restoration
after reload, and downloading then uploading a ZIP. The save check used an
explicit fixture returning identical source text; the story file stayed unchanged.
Fixed archive discussion deduplication after observing message ids differ from
the archive's normalized records. Public-host HTTP checks returned 403 for
author GET/POST/PUT and editor generation; cast props disabled editing. Main
routes returned 200. Browser access to the network-IP preview was unavailable,
so the public access boundary was verified through HTTP and unit tests.

## 2026-09-07

### Added The Two-Agent Writing And Reading Workspace

Implemented the author's requested history-based workflow. Artifact101's route
now opens an editor; other cast routes open reading with a chosen viewpoint
and interlocutor. The four existing dialogue chapters were moved into
`data/narrative/characters/<id>/opening/zh/`, preserving their prose and routing
except for closing restart choices, which now hand off to `@agent`. The park
has an explicit handoff, and Qi's existing sprite-hide marker uses image syntax.

- Added separate editable prompts for A, B, and B's author-companion mode.
  A's server-built context contains only the addressed character's available
  records, shared conversation and current scene. B separately reads all
  narrative records and world sources, reviews the unpublished episode, and
  returns at most three choices. Private B reasoning is never serialized to
  readers. Dated future memories are withheld from earlier A contexts.
- Added an OpenAI-compatible JSON Chat Completions provider, configurable A/B
  model ids, server environment defaults, browser overrides, and `sample.env`.
  Real env files are ignored. Server credentials never follow an overridden
  provider address. Author documents and all generation require direct
  loopback access or a configured author token.
- Added reviewable author drafts, file revision checks, ignored local file
  backups, character/event creation, and explicit adoption of generated scenes.
  B offers questions, document replacements and writing-preference suggestions;
  none write files without the author's save action.
- Added 1–5-minute reading requests, scene/expression/BGM validation and replay,
  browser-local sessions, JSON export/import, reload restoration and rewind.
  Continuing an earlier episode creates a new session while preserving the
  previous future. The player opening is not passed to another character as
  though it were an observed conversation.
- With an explicit story clock, B must account for scheduled events crossed by
  an episode before it can be accepted. Rejections leave the saved story intact.
  This is a semantic review gate, not a proof that every future action can reach
  all prescribed outcomes. No future event dates or new character biographies
  were invented during migration.
- Updated the project guides, agent editing map, checklist and privacy copy to
  reflect provider transmission, local saves, and the writable-server requirement.

Verification: production builds and eleven focused narrative tests passed.
Browser checks with the explicit loopback mock provider exercised
author suggestions, draft review, generated media playback, three choices,
continuation, reload and preserving alternate futures. Checked desktop and
390px layouts; fixed an inherited dialogue translation offset and split long
generated beats for the dialogue box. Added a latest-source comparison step
for recovering stale author drafts after revision conflicts. Main routes
returned HTTP 200, production A/B fixture generation returned three beats and
three choices without private rationale, and access checks rejected foreign
origins and an untrusted host supplying its own provider key. The mock
provider does not consume real API credit; model quality still needs evaluation
with the author's selected model and key. Test output was not adopted as canon.

The detailed configuration, storage semantics and limits are documented in
`docs/content/narrative-agents.md`.

### Character Histories And Scheduled Future Events: Authoring Direction

Recorded the author's proposed writing model. This is a design discussion, not
an implemented agent runtime or approval of new story canon.

#### Author's Intended Workflow

- Author what happened in each character's past and the future events that must
  occur, including their scheduled times. Avoid manually expanding every
  conversation into a branching script.
- Let players enter a character's viewpoint and continue from that character's
  relationships and memories. The interacting character agent generates choices
  and responses from prior behavior and the current encounter.
- Generated interactions should have credible character motives and preserve
  the possibility of reaching the required future events at their stated times.
  The author supplies the reasons for action and the fixed events; the runtime
  develops the intervening scenes.
- Relationship choices, travel into the farther future, and encounters with
  other characters are examples of desired player freedom, not confirmed
  outcomes, mandatory routes, or permission to invent dates and identities.

#### Proposed Document Organization

- Keep literary accounts in each character's own directory. Give accounts of a
  shared event a common reference, while retaining each narrator's knowledge,
  interpretation, uncertainty, and original prose. Do not duplicate an entire
  objective history in every character's file.
- Maintain a small shared record of confirmed events and future commitments.
  For each commitment, describe its scope, fixed outcome, time or time window,
  established cause, prerequisites, and what players can still change. Exact
  dates and event mechanisms require author confirmation.
- Treat motives and relationships as source-backed interpretations of past
  scenes. Derived indexes remain reviewable and do not silently add facts or
  require the author to maintain the same information twice.
- Separate historical-event time, when a character learned something, and when
  it may be disclosed. A future event known to the author is not automatically
  known to the character. Character knowledge and reader disclosure are separate
  boundaries, including for Artifact101.
- At a chosen starting time, use only the applicable past plus explicitly fixed
  future commitments. Later authored scenes need a declared status (fixed event,
  reference trajectory, or candidate); they cannot all be imposed on a newly
  playable past while promising incompatible alternatives.
- Preserve each playthrough's actual actions, elapsed story time, promises,
  relationship changes, and per-character knowledge separately from shared
  canon. Generated dialogue records what was said, not proof that its claims are
  true. Changing viewpoint within a playthrough retains the same world history.

#### Continuity And Player Choice

- Distinguish an event occurring in the world from a particular character
  witnessing it, learning about it, or taking a specific action. State which of
  these is required; learning of an event later does not satisfy a requirement
  to witness it at its scheduled time.
- Prefer the smallest fixed outcome. Preserve consequences of earlier choices
  in relationships, participation, knowledge, and costs when paths reach a
  shared event; do not reset them to a single prescribed emotional outcome.
- Build toward events through established causes, character motives, and timely
  opportunities. Check that offered actions fit the controlled character and
  leave a causally credible route to every applicable commitment, with enough
  time for its prerequisites. The interacting agent must not decide the player
  character's feelings or consent on the player's behalf.
- A future runtime would need to validate proposed state changes before accepting
  them, advance the story clock, and apply due events. Prompting alone does not
  guarantee that every possible continuation remains coherent and feasible.
- Unrestricted player action, mandatory personal participation at an exact time,
  and fully natural causality cannot always be guaranteed together. Resolve
  incompatible commitments during authoring, or define the permitted action
  scope and handling of impossible actions. Do not repair a contradiction by
  rewriting accepted history, inventing hidden motives, or making a character
  abruptly act against established behavior.

#### Current Rendering Boundary And Migration Proposal

- `data/characters/index.js` recursively loads Markdown from each character's
  locale directory; `lib/characters.js` merges those chapters into a graph, and
  the current pages serialize dialogue text and choices for client rendering.
  There is no narrative-memory isolation or generative event scheduler here.
- Preserve existing rendered chapters and node links during a gradual migration.
  Proposed author-only material could live under `data/narrative/characters/`
  and `data/narrative/events/`, retaining character ownership without joining the
  current chapter scan. These directories have not been created.
- A separate directory is only an authoring boundary. Future loading must keep
  hidden histories and scheduled outcomes out of public assets, static page
  props, and generated client dialogue unless specifically approved for that
  view. Only approved excerpts should enter the existing story renderer.
- Validate the design first with one encounter, a small set of supported
  viewpoints, and one author-confirmed future event. Compare cooperative,
  refusing, delaying, and leaving actions before expanding the authoring format.
  This is a proposed next step, not a new task or an implemented migration.

Scope and verification: updated only `docs/PROGRESS.md`. Inspected the current
character loader, parser, display component, and content documentation. Reviewed
the diff and checked whitespace. Build and browser checks were not run because
this round changes only the design log; story files and runtime behavior were
not changed. No new canon, schema, migration, commit, or publication was made.

### Rebuilt The Character Puppet So The Motion Is Actually Visible

The merged puppets rendered, but read as static art. Debugged against the
production build in a real browser (CDP), which found three separate faults:

1. **The motion was sub-pixel.** Measured over a full breath cycle the torso
   moved 2px with `scaleY` 1.004 — 0.27% of a 741px-tall character — and head
   tracking was ±3px. Correct code, invisible result.
2. **The planes did not composite.** The three `clip-path` bands overlapped
   (head 0-41%, torso 34-69%, lower 62-100%), so the art was double-drawn in the
   overlaps and the hard `inset()` edges tore as soon as anything moved. That is
   why the amplitudes had been made too small to see.
3. **Artifact101's synthetic face was misaligned.** Tinting the CSS overlays and
   photographing them showed the "eyelids" on her cheeks, the pupils below her
   eyes, and the "mouth" on her chin. The percentages had been authored against
   different art.

Rebuilt as one `LayeredCharacterPuppet` for both characters, replacing
`LightweightCharacterPuppet` and `QiLayeredPuppet`:

- Joint geometry moved to `lib/puppetRigs.js`, measured off each illustration by
  sampling its alpha and luminance profile rather than guessed. Presence in that
  table is now what decides whether a character has a puppet at all.
- Hard clips replaced with **complementary alpha-gradient masks**, so the planes
  recompose the source image exactly at rest and a joint bends instead of tearing.
- Rotation pivots placed **inside the blend bands**, where relative motion between
  planes is near zero. This is what allows a visible swing: the movement happens
  at the top of the head, not at the seam. Translation is kept small because it
  displaces the joint as well.
- Amplitudes expressed as fractions of the measured character height
  (`--puppet-h`), so the rig reads the same at any stage size.
- The synthetic eyes/mouth were dropped rather than re-tuned; they need real
  layer separation, not better-guessed CSS coordinates.

Result on the 1440x900 build: torso travel 6.4px, head sweep ~20px horizontal /
~47px vertical, up from ~2px. Verified no seam at rest and no collar ghosting at
forced maximum deflection, at 2.2x magnification on the neck joint.

Fallbacks re-verified end to end: toggle off, reduced-motion, coarse pointer
390×844 (no horizontal overflow), and image failure each land on the original
still renderer with its expression crossfade. No page errors.

Touched files: `components/LayeredCharacterPuppet.jsx` (new),
`lib/puppetRigs.js` (new), `components/CharacterDisplay.jsx`,
`styles/live2d-experiment.css`, `docs/LIVE2D_EXPERIMENT.md`, and this log.
Removed: `components/LightweightCharacterPuppet.jsx`,
`components/QiLayeredPuppet.jsx`.

## 2026-09-06

### Live2D Branch Merge And Motion Toggle

Merged the two diverged `live2d` lines. The redesign line (spatial homepage
corridors, layered hero, archive timeline) was kept as the current content; from
the older line only the genuinely new work was carried over, namely the Qi
layered bone rig. The remote line's earlier homepage and copy revisions were
superseded rather than reapplied.

The puppets are no longer the unconditional renderer. `CharacterDisplay` keeps
the original still-image renderer and its expression crossfade as the default,
and mounts a puppet only when one exists for the character, the reader has
switched motion on, and the device gate passes:

- `PUPPET_BY_CHARACTER` maps a character id to its renderer, so characters
  without one never show the setting and never leave the still path.
- A "立绘动态（实验）" on/off control sits in the dialogue shortcuts panel and is
  saved per device under `chestnut-character-motion`. It is off by default.
- `lib/puppetSupport.js` holds the shared capability gate (pointer events,
  reduced motion, coarse pointer, core count, transform support). Both puppets
  use it, and both report back through `onUnavailable` so a failed gate or a
  broken image swaps the still renderer back in instead of stalling.

The Qi rig CSS moved into `styles/live2d-experiment.css` to match this line's
split stylesheet layout.

Verified with a production build and a CDP-driven browser pass over `/cast/qi`
and `/cast/artifact101`: still art by default, `layered-bone-css` and
`artifact101-stage1-css` after enabling motion, still art again after disabling,
the preference surviving a reload, and the still renderer under both
reduced-motion and coarse-pointer emulation with no horizontal overflow at
390×844.

Touched files: `components/CharacterDisplay.jsx`,
`components/LightweightCharacterPuppet.jsx`, `components/QiLayeredPuppet.jsx`,
`lib/puppetSupport.js`, `data/characters/index.js`,
`styles/live2d-experiment.css`, `docs/LIVE2D_EXPERIMENT.md`, and this log.

[Earlier progress through July 2026](PROGRESS-2026-07.md)
