# Character Histories And Narrative Agents

The cast now has two modes. On direct localhost access, `/cast/artifact101`
opens the writing workspace. On the web it opens a reading preview and hides
all author entry points. Other routes open a reading session from that character's viewpoint.
The viewpoint and the character being addressed are separate selections. A
newly created character is immediately available on `/cast` without a rebuild.

## Configure Models

Copy `sample.env` to `.env.local`, fill the provider key and both model ids, and
restart Next.js. The endpoint must implement OpenAI-compatible
`POST /chat/completions` with JSON mode and `stream:true` (SSE or a complete JSON envelope). The base URL usually ends in `/v1`.
No particular model or real credential is preselected.

```dotenv
NARRATIVE_API_BASE_URL=https://api.openai.com/v1
NARRATIVE_API_KEY=
NARRATIVE_MODEL_A=
NARRATIVE_MODEL_B=
NARRATIVE_DEPLOYMENT_MODE=auto
```

The inline model settings override these defaults for that browser. A and B
can use different models at the same endpoint. Model ids and the base URL use
local storage; a supplied API key uses session storage. Clearing a
field restores the server default. The configuration endpoint returns only
non-secret defaults and whether a server key is present. Changing the endpoint
requires an explicit browser key; the server never sends its environment key
to an overridden address. Credentials do not enter exported stories.

`NARRATIVE_DEPLOYMENT_MODE=auto` allows editing only when the socket address,
host and any forwarded address identify direct localhost access. Cloud hosts
and public requests enter preview mode. Set `NARRATIVE_DEPLOYMENT_MODE=preview`
on public deployments, especially behind a reverse proxy: it disables author
document reads, all POST/PUT file writes and editor-model calls even if a caller
supplies a localhost host. Author passwords, token headers and token configuration
have been removed; legacy token environment values have no effect. Direct-local
access and same-origin checks determine authorization. UI visibility and server
authorization use the same deployment decision.

Preview mode still supports AI reading and local history. Public callers can
choose model ids and must supply their own key. The endpoint is fixed to the
server's `NARRATIVE_API_BASE_URL`. Their key passes through the host to that
provider. The public server refuses empty keys and other destinations. The
server credential is reserved for direct local use with the configured endpoint.
Public generation sees published sources, the player's session and separate
public instructions, even when the full author checkout is present. It receives
no private prompts, histories, multishot examples, world sheets or future events.
Use the [reader build](storyboard-studio.md) to omit those files altogether.

Generated requests send the applicable story records and dialogue to the
configured provider. Provider retention and availability depend on that service.
The two sequential calls can take up to two minutes each; the UI shows pending
work and supports cancellation. A canceled client request never appends a turn,
although an upstream request already sent may still finish and incur usage.

## Source Layout

```text
data/narrative/
  world.json                     optional local rules and continuity settings
  context.md                     author-only cross-character framing
  preferences.md                 reviewed writing preferences
  prompts/
    a.md                         limited-knowledge role performance
    b.md                         global review and reader choices
    editor.md                    Artifact101 writing companion
  characters/<id>/
    profile.json                 name, summary, art and optional private studio fields
    memory/index.md              undated history and interpretation boundaries
    memory/YYYYMMDD.md           consolidated past-event prose
    memory/YYYYXXXX.md           past event with only a confirmed year
    opening/zh/*.md              original multishot dialogue examples
  events/*.md                    dated shared markers and future commitments
```

Character histories are consolidated in `memory/`. The dialogue editor creates
an initial `memory/index.md`. The storyboard can create a profile alone.
Reviewed new memories use `kind: memory` and a date id.
Same-date additions update the existing record after preview. New parallel canon
creation is disabled; legacy canon remains readable for older projects.

The author confirmed retaining existing dates: `events/2056XXXX.md` records The
Miracle, `2067XXXX.md` marks Qi's recollection of first meeting Artifact101, and
`22830605.md` marks her ruined-city visit. Qi's compact memories use the latter
two dates. Artifact101's existing 20260909 and 20270321 records compact the
lighthouse fiction; undated self-descriptions remain in memory/index.md. The
original lighthouse prose remains in its multishot file. Yu Xuqing and Yu Xuyun's
existing dated prose is unchanged.

`opening/<locale>/` now holds multishot examples of voice, response style and
narrative framing. It is not a fixed reader scene, canonical personal history,
or a transcript of what this player has experienced. A receives its own examples
as `dialogueExamples`, separately from `memories` and actual `history`. B receives
all examples in a separate collection for review. Explicitly retain dreams,
beliefs, mutually exclusive routes and nested fiction as such.

The public loader reads only presentation metadata from opening/index.md and
profile.json. Cast props have empty fixed graphs and contain no example prose,
private memories, prompts or event documents. New reading sessions start in the
generated dialogue interface. Older saved opening transcripts remain observed
history for those existing sessions and are not rebuilt from example files.

Read the [project editing boundaries](../AGENTS.md) before changing source
material. Development alone does not authorize narrative additions or edits.

## A And B Contexts

The detailed local context below applies to direct author access. A may also
receive the approved common-knowledge field and its own approved acting fields.
The actor projection omits the private blind spots, history index, spelling
watchlist and other characters' answers. In the local storyboard, the separate
branch workshop makes two B calls using numbered pins, existing character
cards and world rules. The second call also checks shared events. It has no
file-write operation.

1. **A** receives only the addressed character's records, the public name/id of
   the viewpoint character, shared generated dialogue, the player's action,
   current story time, requested reading length, and available media ids. The
   viewpoint's fixed opening transcript is included only when the addressed
   character is also that viewpoint. Another person's private opening is never
   silently treated as an observed conversation.
2. **A** returns a title, elapsed story minutes, and scene beats containing
   `speaker`, `text`, `expression`, `background`, and `bgm`. It does not generate
   choices. Requested reading length is 1–5 minutes; the prompt targets roughly
   250–1,250 Chinese characters and the validator rejects obvious length
   mismatches. Reading time and elapsed time inside the story are independent.
3. **B** sees all narrative records, the existing world definitions/fragments,
   separately labeled multishot examples, shared interaction history, A's unpublished scene,
   and applicable future events. It either rejects the scene or produces 1–3
   distinct choices consistent with motives, current knowledge and future
   commitments. Choice labels and actions are both reader-visible.
4. Only the validated scene and choices go to the reader. B's rationale,
   hidden event ids and global records are not returned. Rejected or malformed
   results do not append a turn or advance the saved clock.

These are separate server-built requests. A does not receive B's context and
is not merely told to ignore its secrets. Nonetheless semantic secrecy and
causal plausibility still depend on the selected models; schema validation is
not proof of narrative truth. Neither agent has file-write tools.

Optional `knownOn: YYYY`, `YYYY-MM`, or `YYYY-MM-DD` restricts memories and
examples at the precision actually supplied. It compares against the UTC
calendar of the current story clock, without creating a scheduled timestamp.
Date-limited material is withheld when the clock is unknown.

Optional `knownAt: <ISO timestamp>` frontmatter restricts when a character
record is supplied to A. Adopted canon uses `at` if `knownAt` is absent. Dated
records are withheld when the story clock is unknown or precedes that date.
Undated histories are treated as applicable character material. Authors must
date memories whose knowledge is specific to a later era; an undated example
is a style reference, not a factual history or a sentence-level chronology.

## Scheduled Events

Select Custom dialogue and describe the event to Artifact101. It prepares an
event document for preview without inventing a date. A confirmed scheduled
event has, for example, these fields:

```text
status: confirmed
at: <an author-confirmed ISO timestamp including its timezone>
characters: [<character-id>]
```

Year-only event filenames such as `2027XXXX.md` and month-only filenames such
as `202703XX.md` are supported by event proposals and saves. Omit `at` for
partial dates; the filename is an identifier, not an exact scheduler deadline.
Do not turn an unknown day into January 1 or infer a timezone.

An empty character list means a world event. The body describes the required
minimum outcome, established causes, prerequisites, what a player may change,
and what may be disclosed. No scheduled story event was invented during setup.

With a known story clock, the server computes events crossed by A's proposed
elapsed time. B must confirm those exact events were actually represented;
missing or additional event ids reject the scene. A scene ending exactly on an
event includes it; the next scene excludes that already-crossed boundary. An
event at the starting time belongs to the initial state, which the author must
establish. An unknown clock cannot enforce exact deadlines.

The current implementation is a review gate, not a deterministic planner that
can prove all future choices remain achievable. B can refuse an incompatible
scene; it cannot force an undisclosed event into A's prose or silently repair
history. If all continuations are rejected, revise the starting conditions,
event scope, or source material in the editor. Distinguish a world event
occurring from a character witnessing it or choosing an action. Fix only the
outcome the story actually needs, and leave earlier player choices consequential.

## Reading, Storage, And Adoption

- Generated dialogue keeps the existing sentence, backlog, auto-play, expression,
  background and BGM controls. Reading settings, including
  interlocutor, duration, saves and rewind, occupy the original dialogue box.
  The backdrop and sprite
  can change between generated beats, and long beats are split for the text box.
- Choose an interlocutor before the first generated turn. The interlocutor is
  fixed for that session so A never inherits another conversation accidentally.
  Start another story for a different interlocutor. Cross-session shared-world
  viewpoint switching is not implemented; imports must match the current
  viewpoint. The design log's broader shared-world idea remains future work.
- Accepted episodes, actions, media references, choices, story time, and the opening
  transcript are saved to browser local storage. Generation and export never
  mark the episode canonical. Storage failure is visible and export remains
  available. **Dialogue ZIP** transfers all viewpoints and discussion history
  between deployments. Legacy single-session JSON imports are still accepted.
- Selecting an earlier episode does not erase its later episodes. Continuing
  from there creates a new session id and retains the previous future. Browser
  reload restores the selected session's saved position; line-level progress
  is saved separately for each generated episode.
- In the editor, attach a local episode as conversation material, including
  preceding generated context and source-session references. Ask B to check
  and prepare it for adoption, then preview and explicitly save it. Inconsistent
  alternate futures must be resolved by the author before shared adoption.

## Independent Dialogue ZIP

Ask Artifact101 for download, upload or editing history to receive the relevant
choice. Reading offers these utilities inside its dialogue-box reading settings.
There is no persistent archive toolbar or extra archive modal.
It contains `manifest.json` and `history.json` inside a standard ZIP, generated
and read by `fflate` in the browser. It includes all generated sessions and
alternate futures, public character names, cached fixed-opening transcripts,
line/backlog progress, and writing discussions including recorded suggestions.
Model settings, credentials, project files and media binaries are not
collected. Full story text is self-contained; replayed art/music references
still use the site's existing assets. Characters absent from the current site
remain readable as text in the archive without creating a project profile.

Uploading a ZIP previews its record counts, then merges into browser cache on
confirmation. It does not upload to the server or adopt any canon. Identical
sessions are not duplicated; a differing session with the same id receives new
session/episode ids while retaining its line progress. Existing reading
positions are retained. Imported writing discussions are available in the
archive; the local editor can explicitly resume one. Current drafts are not
part of dialogue history and remain in their existing separate local cache.

Both compressed and uncompressed archive content are limited to 10MB. Unknown
ZIP entries, malformed records and unsupported versions are rejected before
cache writes. A partial storage-quota failure rolls back the import. Archives
use an explicit data allowlist and never restore arbitrary local-storage keys.

## Writing With Artifact101

Editor and reader use the same `NarrativeStage` and full-window `CharacterDisplay`,
including portrait, scene, dialogue box, BGM, backlog and playback controls.
Only choice generation and custom dialogue differ. Editing has three original
choice slots: **Preview**, **Save**, and **Custom dialogue** (an inline textarea).
B returns exactly two distinct operation identifiers from `availableActions`;
Custom dialogue is always the third slot. Focus animates horizontal expansion;
text wraps and grows vertically through five lines, then scrolls. Enter inserts
a newline; Ctrl/Cmd+Enter sends except during IME composition. Escape collapses
without submitting or losing the draft. Playback pauses while writing.
The default placeholder is 自定义对话; B supplies contextual follow-up hints.
For example, a download request produces
**Download / Back / Custom dialogue**. Settings, history, new discussion, entering
reading and reading-scene adoption are contextual operations, not toolbar items.
Only clicking a choice executes it; B cannot trigger a download or save itself.
Before configuration, or after a failed request, Settings / Back remain available
without a successful AI call. Describe histories, new characters,
events or revisions in conversation. B locates the relevant documents and
prepares complete replacements or creation proposals without writing files.

**Preview** places the before/after text inside the existing dialogue box. It checks
current file revisions and enables saving only after a valid preview has loaded.
The conversation's **Save** saves the reviewed changes. No separate review modal
or duplicate save button is added. If a multi-file save fails partway,
the UI identifies how many changes were saved and retains the remaining changes.
Updated candidates require a fresh preview. The author can return to conversation
to revise the result. No model output or imported conversation constitutes a save.

New configured discussions automatically ask B to begin a casual conversation
about an actual existing story detail. The server samples 1,000–2,000 characters
when a sufficiently long source exists (otherwise the available shorter passage),
including its source path. Opening responses cannot create suggestions or clear
pending drafts. They run once per empty discussion, not on every render or reload.
Initial section title: 故事之前的. Only `topicChanged:true` may replace it.
Titles, input hints and emotion choices survive local cache and ZIP restoration.

Generated replies render as plain text, with their original whitespace preserved.
A local parser measures the actual font and available width, divides the whole
reply into pages of at most three lines, and saves source offsets for navigation
and resizing. No fixed-character truncation or silent clipping is used. Fixed
story dialogue retains its authored rich-text syntax.

The API streams NDJSON progress while its provider adapter consumes SSE. Progress
records show actual context loading, sending, waiting, receiving counts, parsing,
and validation; they never contain private reasoning or unreviewed model output.
Only complete, validated results become dialogue. The lower notice retains
编辑对话已自动保存. Cancellation propagates upstream; truncated streams are rejected.

User messages are cached before inference, including canceled/failed requests;
assistant replies and proposed content are cached when received. Reload restores
the editing discussion, input, operation choices and pending candidates, but
requires another preview before saving. Utility-only replies set `preserveDraft`
to retain the current candidates and their original revisions. Returning from a
utility restores the default choices. The dialogue ZIP includes
discussion text and proposal text; transient review permissions and pending
file-write state are not imported. Resuming an imported discussion clears the
previous pending candidates so another conversation's changes cannot be saved.

Saves use a content revision so another editor's newer text is not overwritten.
After a conflict, compare the latest source in the preview and return to the
conversation for B to prepare a new candidate against the current revision.
Previous file contents are kept in ignored `.narrative-local/revisions/` for
manual recovery. No agent response can directly select arbitrary filesystem
paths. Saved documents immediately affect the next generation; new profiles
appear on the server-rendered cast list. Multishot examples retain original node labels and references for context,
but are not parsed into public fixed scenes.

The writable project directory must persist on the server. Use `npm run dev` or
`npm run build` plus `npm start` on a Node host with persistent storage. Pure
static hosting cannot run the agents or save author files. An ephemeral
serverless filesystem cannot provide durable author saves without a storage
adapter. No deployment or storage migration is performed by this change.

## Verification

Run `npm run test:narrative` for context isolation, future-knowledge filtering,
event-boundary checks, malformed output, provider credential routing, author
access, concurrent edits, path limits, ZIP round-trips, cache merging, malformed
archives, conversational proposals and rewind-history tests. Fixtures use a
temporary story directory and do not add characters to the real manuscript.

For a local UI test, `node tests/mock-narrative-provider.mjs 4317` starts an
explicit fixture provider on loopback. In the browser settings, use
`http://127.0.0.1:4317/v1`, a non-secret test key, and any test model names. It
returns clearly labeled test text, not real model output or story canon.
Restore blank settings after testing. It is never enabled by the application.

API reference: [Chat Completions](https://developers.openai.com/api/reference/resources/chat/subresources/completions/methods/create)
and [JSON mode and Structured Outputs](https://developers.openai.com/api/docs/guides/structured-outputs).
JSON mode is used for provider compatibility; application validators enforce
the expected structure. Real model quality needs evaluation with the author's
chosen provider and credentials.
