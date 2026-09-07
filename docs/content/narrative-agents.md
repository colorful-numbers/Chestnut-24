# Character Histories And Narrative Agents

The cast now has two modes. `/cast/artifact101` opens the writing workspace;
other character routes open a reading session from that character's viewpoint.
The viewpoint and the character being addressed are separate selections. A
newly created character is immediately available on `/cast` without a rebuild.

## Configure Models

Copy `sample.env` to `.env.local`, fill the provider key and both model ids, and
restart Next.js. The endpoint must implement OpenAI-compatible
`POST /chat/completions` with JSON mode. The base URL usually ends in `/v1`.
No particular model or real credential is preselected.

```dotenv
NARRATIVE_API_BASE_URL=https://api.openai.com/v1
NARRATIVE_API_KEY=
NARRATIVE_MODEL_A=
NARRATIVE_MODEL_B=
NARRATIVE_EDITOR_TOKEN=
```

The model-settings dialog overrides these defaults for that browser. A and B
can use different models at the same endpoint. Model ids and the base URL use
local storage; a supplied key and author token use session storage. Clearing a
field restores the server default. The configuration endpoint returns only
non-secret defaults and whether a server key is present. Changing the endpoint
requires an explicit browser key; the server never sends its environment key
to an overridden address. Credentials do not enter exported stories.

The author workspace and all generation requests require either a
direct loopback request with a localhost host, or `NARRATIVE_EDITOR_TOKEN` in
the settings dialog. Set a token before remote use. Supplying a provider key
alone does not grant access to unpublished agent context. Fixed public openings
remain readable without a token. This is a trusted, single-author filesystem
workspace, not a multi-user permissions system; its author token also grants
editing access. A public reader service would need separate reader identities,
permissions, and trusted provider configuration before protecting secrets from
untrusted players who control an inference endpoint.

Generated requests send the applicable story records and dialogue to the
configured provider. Provider retention and availability depend on that service.
The two sequential calls can take up to two minutes each; the UI shows pending
work and supports cancellation. A canceled client request never appends a turn,
although an upstream request already sent may still finish and incur usage.

## Source Layout

```text
data/narrative/
  context.md                     author-only cross-character framing
  preferences.md                 reviewed writing preferences
  prompts/
    a.md                         limited-knowledge role performance
    b.md                         global review and reader choices
    editor.md                    Artifact101 writing companion
  characters/<id>/
    profile.json                 public name, summary, optional existing art
    memory.md                    character history and interpretation boundaries
    opening/zh/*.md              existing fixed opening scenes
    canon/*.md                   author-adopted scenes
  events/*.md                    shared events and future commitments
```

The old Qi and Artifact101 dialogue files were moved into `opening/zh/` without
rewriting the story. Closing restart choices now target `@agent`. The city park
also has an explicit handoff. The lighthouse retains its nested-fiction status;
migration does not make its endings objective shared history. Existing scene
ids, cross-chapter links, illustrations, and music remain usable.

Only `opening/<locale>/` is parsed by the fixed dialogue loader. Private memory,
canon, global framing, preferences, prompts, and scheduled-event documents are
not serialized in cast-page props. Existing public definitions and fragments
remain at their original paths and are included in B's global context.

Read history is source text, not a collection of implicitly certified facts.
Retain ambiguity, dreams, character beliefs, and alternative paths in prose.
The author can reference a shared event from several histories without
duplicating a single supposedly objective interpretation in every character.

## A And B Contexts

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
   the viewpoint opening, shared interaction history, A's unpublished scene,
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

Optional `knownAt: <ISO timestamp>` frontmatter restricts when a character
record is supplied to A. Adopted canon uses `at` if `knownAt` is absent. Dated
records are withheld when the story clock is unknown or precedes that date.
Undated histories are treated as applicable character material. Authors must
date memories whose knowledge is specific to a later era; an entire undated
opening is a reference account, not an automatic sentence-level chronology.

## Scheduled Events

Use the editor's **Add event** form. New events start as candidates with no
invented date. A confirmed scheduled event has, for example, these fields:

```text
status: confirmed
at: <an author-confirmed ISO timestamp including its timezone>
characters: [<character-id>]
```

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

- Fixed openings keep the existing sentence, backlog, auto-play, expression,
  background and BGM controls. `@agent` hands off the visited transcript; readers
  may also enter free continuation from the toolbar. The backdrop and sprite
  can change between generated beats, and long beats are split for the text box.
- Choose an interlocutor before the first generated turn. The interlocutor is
  fixed for that session so A never inherits another conversation accidentally.
  Start another story for a different interlocutor. Cross-session shared-world
  viewpoint switching is not implemented; imports must match the current
  viewpoint. The design log's broader shared-world idea remains future work.
- Accepted episodes, actions, media, choices, story time, and the opening
  transcript are saved to browser local storage. Generation and export never
  mark the episode canonical. Storage failure is visible and export remains
  available. JSON import/export supports moving the session to another device.
- Selecting an earlier episode does not erase its later episodes. Continuing
  from there creates a new session id and retains the previous future. Browser
  reload restores the selected session's saved position; line-level progress
  is saved separately for each generated episode.
- In the editor, select a local episode to prepare a canonical document with
  the preceding generated context and source-session references. Review and
  edit it, optionally ask B to check it, then explicitly save it. Inconsistent
  alternate futures must be resolved by the author before shared adoption.

## Writing With Artifact101

The editor can modify histories, opening chapters, global framing, agent rules,
events and preferences. It can create characters and prepare canonical scenes.
The B companion reads current project documents and the current unsaved draft,
asks up to three questions, and can propose complete replacements for existing
documents. A proposed preference update is also a draft. Reviewing a suggestion
does not write it; **Confirm save** performs the write.

Saves use a content revision so another editor's newer text is not overwritten.
After a conflict, reload the documents, compare the latest source, and select
it as the comparison base while keeping the local draft. Saving remains an
explicit action after that comparison.
Previous file contents are kept in ignored `.narrative-local/revisions/` for
manual recovery. No agent response can directly select arbitrary filesystem
paths. Saved documents immediately affect the next generation; new profiles
appear on the server-rendered cast list. Manual opening edits still need valid
node names and references, just like existing chapter authoring.

The writable project directory must persist on the server. Use `npm run dev` or
`npm run build` plus `npm start` on a Node host with persistent storage. Pure
static hosting cannot run the agents or save author files. An ephemeral
serverless filesystem cannot provide durable author saves without a storage
adapter. No deployment or storage migration is performed by this change.

## Verification

Run `npm run test:narrative` for context isolation, future-knowledge filtering,
event-boundary checks, malformed output, provider credential routing, author
access, concurrent edits, path limits, and rewind-history tests. Fixtures use a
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
