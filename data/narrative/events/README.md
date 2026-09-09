# Shared events and future commitments

Add records only for author-approved events, through an explicit development
request or Artifact101's preview and save flow. Use `YYYYMMDD.md`, `YYYYMMXX.md`,
or `YYYYXXXX.md`, retaining the precision of existing sources. Consolidate
same-date markers in one file. Existing markers are `2056XXXX.md` (The Miracle),
`2067XXXX.md` (Qi's recollection of meeting Artifact101), and `22830605.md`
(the ruined-city visit). They retain source dates without invented timestamps.

Character memories hold personal interpretations; shared markers identify the
event and point to those records. Nested-fiction record dates do not become
shared-world events. Openings are multishot examples, not evidence that every
branch actually happened. A scheduled event
uses frontmatter `status: confirmed`, `at: <ISO date with timezone>` and
`characters: [id, id]`. Use an empty list for a world event. Its body describes
the minimum required outcome, established causes, prerequisites, permissible
variation, and disclosure limits. Unknown dates stay empty. Do not replace
unknown dates with the current real-world date.

Only confirmed events with explicit times participate in the clock check.
Historical markers without `at` provide context but never force a player to
repeat example dialogue. README files are instructions, not narrative events.
