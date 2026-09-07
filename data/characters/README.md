# Characters

This directory holds the shared public character loader and music settings.
Authored character material lives in `data/narrative/characters/`; only its
`opening/<locale>/` Markdown is rendered as a fixed chapter graph.

```text
data/narrative/characters/<id>/opening/zh/index.md
data/narrative/characters/<id>/opening/zh/<chapter>.md
data/narrative/characters/<id>/opening/en/index.md      (optional)
public/characters/<id>/
```

Each markdown file carries one chapter's scenes, dialogue, expression and BGM
switches, and weighted choices. Use `#node` for a node in the current chapter
and `./chapter.md/#node` to route into another chapter. Global settings (the BGM
track table, the shared UI chrome strings, and the loader) live in
[`data/characters/index.js`](./index.js), which exports `getCharacters()` for the
pages to call in `getStaticProps`.

Media is auto-discovered from `public/characters/<id>/`:

- `bg-<scene>.png` — scene backgrounds, referenced by `- [BG](bg-<scene>.png)`.
- `expression-<name>.<ext>` — dialogue sprites, referenced by `![x](expression-<name>.<ext>)`.
- `<id>-main-cg.png` — the still used on cast cards and previews (not the default expression).

See [docs/content/characters.md](../../docs/content/characters.md) for the full
markdown format. Closing choices use `@agent` to continue into the writing or
reading workspace. See [Narrative agents](../../docs/content/narrative-agents.md)
for private histories, future events, model configuration, and local sessions.
