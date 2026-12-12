# LLM Check

## 2026-12-12 Storyboard reading and controls

- A five-line composer could cross the dialogue when switching into landscape.
  The short landscape layout now establishes its width immediately. Tested
  with an open draft in Chromium and Edge at 568 × 320 and 844 × 390.
- `npm.cmd run test:narrative` passed 95 checks including the spring and
  scrubbing tests. `npm.cmd run build` and `npm.cmd run test:studio-ui` exercised
  the compiled application against isolated data. Covered focus, keyboard,
  timeline, compact graph, authoring, approval, screening and private backups.
  No external inference, local preview listener or new environment keys.
- `npm.cmd run build:reader` reported four published cast entries, five
  scenes and zero selected routes. Verified the font allowlist including
  licenses. The reader keeps author controls off on loopback. No private
  records, test screenshots, library receipts or environment files belong
  in the change set. The existing White Blade date decision remains open.

## 2026-12-12 Illustrated reader

- Tested the cover in 33 desktop, portrait and landscape viewport sizes.
  With the same compiled fixture the document height changed from 10,059 to
  3,159 pixels at 1440 × 900 and from 9,259 to 3,055 at 390 × 844.
  Short screens now fit the main action at 320 × 568 and 568 × 320.
- Browser history updates can leave CSS `:target` unset. The return highlight
  follows the actual fragment identifier. Verified the glossary jump and return,
  reading-size persistence, original paragraph text, drag versus tap, keyboard
  wrapping, and live changes to the motion preference.
- Tested dialogue with a real layered portrait as well as a fixture without an
  expression. A five-line input keeps its draft after Escape. Opening art is
  separate from the dialogue record. No authored content or source art changed.

## 2026-12-12 Motion studies

- Generated the four offline HTML files, verified deterministic scrubbing,
  visibility, edited labels and reduced motion at three sizes, then reran
  the checks on the four standalone Kaleidoscape exports.
- The first prism study used a short color code in an eight-digit gradient.
  The corrected revision uses matching RGB channels at both alpha stops.
  The saved graph references the corrected version. The prior one remains
  available as a separate revision. No external media was included.

## 2026-12-12 Source-linked visual novel storyboard

- Baseline `0404f8e` let the second locale overwrite shared story time in
  `lib/sideStories.js:33`, and dropped folders with no profile in
  `lib/narrative/store.mjs:36`. The loaders now keep both original time
  labels and expose missing profiles to the author without creating files.
  White Blade's Chinese dusk label and English 18:21 label still need an
  author decision. Neither was edited.
- The old expansion path at `lib/narrative/access.mjs:43-44` allowed an empty
  reader credential to fall back to server configuration. Public generation
  now requires a reader key, locks the provider and constructs published-only
  context. The reader build strips private materials before compilation.
  Review cookies confer access to one screening and no author permissions.
- `lib/puppet/motion.mjs:64-69` derived the closing blink from current mood.
  Tests now cover mood changes mid-blink, eye lead, pause and resize.
  The [studio guide](content/storyboard-studio.md) describes the staged
  rehearsal, approval, backup and distribution boundaries.
- Ran `npm.cmd run test:narrative` (92 passed), `npm.cmd run build`,
  `npm.cmd run test:studio-ui` with Chromium and Edge, and
  `npm.cmd run build:reader`. Independently ran a clean `npm.cmd ci` with
  install scripts disabled, a second production build and the compiled
  reader audit in the staged tree. Four cast entries and five scenes were
  present. The real reader contains no newly selected routes.
- Intercepted compiled browser requests without a listening port. Checked
  `/`, `/defn`, `/fragments`, `/cast`, glossary returns, shot controls,
  multi-level alternatives, retry, character and event approval, private
  backup restoration, temporary portrait isolation, reader export ancestry
  and HTTPS screening login, reload and logout. Viewports covered 320–1440
  pixels. All saves went to disposable fixtures. No real inference was run.
- Checked documentation paths, `sample.env` names, local versus hosted access,
  removed source-art links, homepage external links, ignored file patterns,
  change scope and whitespace. Both full and production-only npm audits
  reported zero known vulnerabilities. The protected manuscript and media
  remained unchanged. No new artwork was approved. No remote deployment,
  Git push or live credential test was requested.

## 2026-11-27 Color and motion restart

Root causes: SiteEffects disconnected the observer while skipping previously marked unrevealed elements; reduced motion retained parallax; hero title animation competed with per-character timing. Fixed those behaviors, added two clock regressions, and retained existing rigs and author text. 58 tests passed. Reviewed three local ControlNet outputs: composition drift and oversaturation remain, so the author selects before further refinement. No generated candidate replaced a runtime asset. All retained candidate media is under public/source/imagegen; prompts remain in scripts. User explicitly authorized inclusion of all human edits and a main-branch push for Cloudflare; no local preview server remains.

Run this checklist at the end of every modification round.

## 2026-09-11 Articulated Hands, Face And Materials

- Root causes: one palm was folded into incompatible hand views; wrists inherited
  forearm deformation; lip and pupil surfaces were not independent; hidden hair
  underpainting and overlapping bangs filled the floating-strand openings.
- Added common projected finger landmarks across three views, separate palm and
  wrist bindings, bilateral emotion gestures and clearance for opposing paths.
  Added lip/cavity and pupil parts, closed happy lashes and material springs.
- 56 workspace tests passed. Pixel checks confirm both atlases match source PNGs,
  both ORAs reconstruct exactly with directional layers hidden appropriately,
  public/bundled manifests agree, and nine repaired hair openings have zero alpha.
  Deterministic full poses and slow transition strips were visually inspected.
- No new inference, dependency, credential or manuscript change. Qi's artwork is
  unchanged. README, overview and rigging guide describe the actual authoring
  sources and the bounded 2D hand rig. Existing unrelated changes stay separate.
- Final isolated staged snapshot: 55 tests and the production build passed.
  Production Edge checks passed for both characters, all eight sample states,
  three hand views, speech, pupils, closed happy eyes, slow/pause/interruption,
  gaze, static-reference comparison, mobile layouts and asset-failure recovery.
  The sample fetched one model texture and made no narrative requests. The broader
  character-page check used the local fixture provider, never a real model.
- Optimized rigid drawing and mesh density after measuring excessive draw time.
  Final full-resolution production-fixture draws measured 23.2–31.4 ms for
  Artifact101 on this machine. Rechecked rendered contours, wrist bindings,
  source pixels and transparency. No dependency changes; scope and whitespace
  audits passed. Work stays on main with a local commit only; port 3000 untouched.

## 2026-09-10 Emotion Hand Positions

- Root causes: hand inputs came from the pointer; arm rotation was limited to
  0.006 radians; inaccurate extraction carried clothing and hair with the skin.
  Emotion targets now drive the elbow/wrist/fingers, with corrected pivots and
  shared wrist weights. Existing source art completes the exposed sleeve/hair.
- Verified 52 working-tree tests, keyboard-only transitions, pause/resume, target
  interruption, optional gaze independence, all emotions, mobile layouts, reduced
  motion, failed-load retry and one texture with no narrative API requests.
- Inspected deterministic renders for all seven positions. Public/bundled rigs
  match, Qi is unchanged, and the ORA reassembles exactly to its preview. Source
  assets and code stay under the existing layout; no new generation or dependency.
- The isolated staged snapshot passed 51 tests and the production build; its
  Edge sample checks and all seven main/character HTTP routes passed. Python
  authoring scripts compile. Scope/whitespace checked; unrelated access/settings
  and author-material edits remain unstaged. Main only, local commit, no push.

## 2026-09-10 Cursor Eyes And Hand

- Root causes: bind.mjs had no iris displacement or wrist/finger joints, and the
  sample disabled pointer following initially. Runtime pointer bounds also went
  stale on zoom/scroll. Added clipped iris layers, explicit hand joint weights,
  current-bounds normalization and separately enabled eye/hand controls.
- Inspected extreme rendered poses. Corrected extracted eyelash fragments in iris
  art, smoothed reconstructed sclera and limited the hand range to its overlap art.
  Artifact101 now has 27 layers and ten bones; Qi assets are unchanged. The ORA
  master reassembles to its preview. Builder supports a single-character rebuild.
- 49 staged-snapshot tests and production build passed. Edge checks cover gaze,
  hand movement, tracking toggles, zoom, pause, all emotions, mobile, reduced motion,
  texture recovery and a single texture with no expression portrait or API calls.
  Seven main/sample routes return HTTP 200. No page errors or authored data changes.
- Documentation, staged whitespace and scope checked. Existing access/settings
  work remains unstaged. Temporary visual checks stay in OS temporary storage.

## 2026-09-10 Artifact101 Emotion Sample

- `/cast/sample` uses the shared Canvas renderer and all seven emotion targets.
  Real painted-state feedback, slow playback and pause expose intermediate poses;
  new targets keep the same canvas and texture. No narrative or manuscript access.
- Silent static fallback made animation failures hard to inspect. The sample
  exposes unsupported/reduced-motion/load-error states and retry, with no portrait
  substitution. Standard character preferences and fallback behavior are retained.
- 47 tests passed in the isolated staged snapshot (48 in the working tree), plus
  the production build and HTTP checks for seven routes. Edge checks covered all
  states, real intermediate values, interruption while paused, desktop and mobile,
  reduced-motion opt-in, failed-texture recovery and one image request. No page errors.
- Fixed mobile control clipping before the final browser pass. Readme, overview
  and animation guide updated. No new dependency, data changes or retained media;
  browser screenshots are temporary. Unrelated access/settings edits are unstaged.

## 2026-09-10 Custom Helper Overflow

- Root cause: native textarea placeholders wrapped independently of the
  value-only height measurement. The hint is now an absolute single-line
  ellipsis layer inside the input field, excluding controls from its width.
- Headless Edge checks passed at desktop, mobile portrait and short landscape
  sizes: collapsed/focused hints fit, empty inputs have no vertical scroll
  overflow, and multiline drafts remain intact with a five-line scroll limit.
- 47 tests, production build, main route checks and whitespace checks passed.
  Updated the existing browser verification to read the accessible hint.
  No new dependencies, private data changes or real-provider calls.

## 2026-09-10 Latest Request Log

- Root cause: GenerationStatus mapped all progress entries into a scrolling
  list with a 3.9em height. It now renders the final entry with a 1.3em limit,
  nowrap, hidden overflow and ellipsis. The separate notice also cannot wrap.
- 47 tests and production build passed. HTTP smoke checks passed for /, /defn,
  /fragments, /cast and /cast/artifact101. Whitespace check passed. Visual browser
  layout and live inference were not evaluated. No authored data edits.

## 2026-09-09 Confirmed Narrative Migration

- Author confirmed existing dates and multishot openings. Shared markers use
  2056XXXX, 2067XXXX, and 22830605; no date or timezone was invented.
- Personal recollections remain distinct from shared events, dreams, optional
  routes and nested fiction. Full lighthouse source is retained in examples;
  the existing dated records hold compact versions. Yu siblings' prose unchanged.
- 47 tests passed, including context/example isolation, calendar-date filtering,
  memory adoption, stale revision checks, event precision and public-prop exclusion.
  Production build passed; /, /defn, /fragments, /cast and both character routes
  returned HTTP 200. Verified empty fixed graphs and no example prose in cast props.
- Tests use temporary story directories; no live manuscript Save, inference
  credentials, or real provider calls. Existing unrelated edits remain separate.
  Source paths, author rules, guides and whitespace checked. No dependency change.
- The isolated staged snapshot passed 46 tests; the working tree's 47th test
  belongs to the pre-existing access/settings changes and is not in this commit.

## 2026-09-09 Repository Organization Round

- 44 tests passed, including repository media placement, dated memory revisions,
  draft-only event proposals, partial-date event saves, and path rejection.
- Production build passed with CHESTNUT_BUILD_DIR=.next-qa. HTTP checks passed
  for /, /defn, /fragments, /cast, both existing character routes, one moved
  source preview and one runtime model texture. No author Save used against
  the manuscript. UI/model-provider behavior was not re-evaluated this round.
- Verified all 53 moved media files against their original Git blob hashes.
  Modified Python scripts compile; git diff --check passed after preserving
  the repository's LF line endings. No artwork regeneration or dependency change.
- Reviewed entry points, project rules, narrative/media guides, and media paths.
  No private story records moved into public. Existing unrelated author/access
  changes are preserved and unstaged. No credentials or build output added.
- Concrete Qi and Miracle drafts remain in ignored local review storage.
  Timeline and opening-layout confirmation remains outstanding; no authored
  narrative changes adopted, no commit and no push.

## 2026-09-09 Unified Models And Dialogue Round

- The old per-expression atlas approach did not meet the owner's single-model
  requirement. Replaced it with independent PNGs, editable ORA masters, explicit
  bone bindings and deformation of persistent textures; no animated image swaps.
- Verified 40 tests against the exact staged snapshot (41 in the working tree
  including pre-existing access tests), an isolated production build and Edge
  browser checks for both characters, open/closed/emotional poses, six routes,
  saved static fallback, reduced motion, texture failure and touch rendering.
- Dialogue fixture checks cover all text across measured three-line pages,
  five-line wrapping/scrolling, clear-input shrink, no modal, model-led opening
  once per discussion, actual streaming progress, topic/title/hint persistence,
  same-canvas replies and desktop/portrait/short landscape layouts. No page errors.
- Consecutive reader replies retain every passage and restore saved pages on reload.
  Fixed CharacterDisplay's mount-only position reset to run for each episode key.
- Earlier checks exposed overlap masks, thin blink lashes, a textarea measurement
  affected by its CSS transition, and competing dev/build outputs; corrected them.
- Readme, project overview, agent overrides and animation/narrative guides updated.
  No new production dependency or credentials. Source prompts and underpaintings
  are retained for rebuilding; transient masks and obsolete atlases are excluded.
- Main only, local commit only. Existing unrelated access/settings edits preserved
  outside this feature commit. Validation uses localhost mock data, never canon writes.

## 2026-09-09 Character Animation Round

- Covered all nine approved expressions with measured facial parts and hair
  atlases. Checked open/closed renders and desktop/touch stage alignment.
- 31 tests and the final production build passed. Production browser checks
  passed for six routes, persistent expression animation, the saved toggle,
  live reduced-motion changes, touch layout and failed-asset still fallback.
- Root cause: three copies of one portrait had no independent facial/hair
  layers, and expression-keyed remounts reset the rig. Replaced both paths.
- README, docs/readme and the animation guide match the checked-in asset builder
  and runtime. No new production package, environment variable or service.
- Port 3000 was checked before starting the preview; only this round's server
  was restarted. Existing unrelated narrative changes were preserved and are
  excluded from the character-animation commit. No secrets or build output added.
- No deployment or remote push. The preview uses the final production build.

## 2026-09-08 Shared Character UI Round

- Both modes use NarrativeStage / CharacterDisplay with identical layout and
  existing playback controls. No editor toolbar, composer, sidebar or extra
  settings/review/archive modal remains.
- Editor choices are two validated B-selected operations plus custom input;
  reader story choices remain 1–3. Utilities cannot execute from model output.
- Preview gating, automatic history cache, ZIP imports and local-only file saves
  remain in place. No-op save verification left the source document unchanged.
- 21 narrative tests and production build passed. Browser fixture checks verified
  settings, dynamic choices, preview/save, reload, ZIP import and reading.
  Editor/reader layout rectangles matched at the same viewport.
- README, docs/readme, project rules and narrative guide describe the new UI.
  Removed component/style references were checked. Real provider quality and
  mobile viewport behavior were not evaluated in this round.

## 2026-09-08 Preview And Conversational Editor Round

- Public preview retains AI reading but denies all author APIs and file writes.
  The local editor uses CharacterDisplay, free text, preview and save controls.
- ZIP files are imported/exported only in the browser, preserve prior futures,
  include editing discussions, and exclude settings and credential stores.
- Twenty focused tests passed for context isolation, access, reviewable
  creation proposals, ZIP round-trips, conflict preservation and quota rollback.
- Final production and browser verification is recorded in the progress log.
- Production build passed. Browser validation covered conversation, reload,
  before/after preview, an unchanged-source save, and ZIP download/upload.
  Public-host author endpoints returned 403; public cast props disabled editing.

## Common Errors In This Project

1. Leaving dead links after removing a feature.
2. Removing UI code but forgetting related settings import/export fields.
3. Leaving unused dependencies in `package.json` or `package-lock.json`.
4. Editing `.gitignore` with OS- or editor-specific noise that the project does not need.
5. Writing documentation that does not match the actual scripts or project structure.
6. Finishing without a build check.
7. Forgetting to propose a commit message and one-click push command.
8. Reintroducing homepage copy that reads like an implementation note, information hub, or tool catalog.
9. Serializing private narrative memories or future events into public cast props.
10. Forwarding an environment API key to an overridden endpoint, or treating
    a generated suggestion as permission to update canon.
11. Treating an application fix or file cleanup as permission to rewrite data.
    Confirm proposed additions; obtain explicit approval for edits to prose,
    dates, prompts, profiles, preferences, and other authored data.
12. Keeping media outside public, or duplicating character history across
    memory.md, memory, canon and openings. Follow the project layout and obtain
    approval before migrating existing narrative text or resolving conflicting years.

## End-Of-Round Check

1. Search for references to removed features with `rg`.
2. Run `npm.cmd run build` on Windows PowerShell.
3. Review `git diff --stat`.
4. Confirm `CODEX.md`, `docs/AGENTS.md`, and `README.md` still match the current workflow.
5. Prepare the commit message and push command.
6. For narrative runtime changes, run `npm.cmd run test:narrative`, check
   reader/editor routes, and distinguish local fixture tests from real API calls.

## 2026-09-07 Narrative Workspace Round

- Added A/B generation, author editing, local reader sessions, and migrated
  fixed openings into `data/narrative/characters/`.
- Initial production build passed. Ten narrative tests passed, including
  context isolation, future knowledge, deadline crossing, access and revision
  checks. Browser testing used a loopback fixture provider, not a real model.
- Verified main routes at HTTP 200, draft-only companion suggestions, three
  generated choices, local reload, and preserving the old future after rewind.
- Final validation results are recorded with the implementation progress entry.
- Final verification: eleven narrative tests passed. Production routes and
  A/B fixture generation passed; foreign-origin author access and generation
  using an untrusted host with its own provider key returned HTTP 403.
- Added a visible comparison step to recover a stale author draft after a
  revision conflict without discarding the draft or bypassing the save action.
