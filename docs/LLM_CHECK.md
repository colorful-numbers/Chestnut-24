# LLM Check

Run this checklist at the end of every modification round.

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
