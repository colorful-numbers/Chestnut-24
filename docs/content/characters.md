# Add Characters And Dialogue

For role histories, AI continuation, the editor and future events, start with
[Narrative agents](narrative-agents.md). This page documents the fixed opening
format preserved by the migration. Opening files now live under
`data/narrative/characters/<id>/opening/<locale>/`.

Character conversations are rendered by `components/CharacterDisplay.jsx`. On the
homepage they appear as preview cards in `components/CharacterCarousel.jsx`; the
full interactive dialogue lives inside the reading workspace on
`pages/cast/[id].js`. Artifact101 opens the editor and offers its fixed opening
as a separate view.

A conversation can be split into **one markdown file per chapter**. The markdown
is parsed by `lib/characters.js` into one namespaced graph, so chapters may reuse
node headings without collisions. The original one-file-per-language layout is
still supported.

## Folder Layout

```text
data/narrative/characters/<id>/opening/zh/index.md
data/narrative/characters/<id>/opening/zh/<chapter>.md
data/narrative/characters/<id>/opening/en/index.md      (optional)
public/characters/<id>/
```

`index.md` is the entry chapter. Chapter ids come from their relative filenames,
so `routes/park.md` is addressed as `./routes/park.md/#arrival`. Current migrated
characters both use the chapter layout.

Media is auto-discovered from the public folder by filename convention:

- `bg-<scene>.png` — scene backgrounds (`- [BG](bg-<scene>.png)`).
- `expression-<name>.<ext>` — dialogue sprites (`![x](expression-<name>.<ext>)`).
  The `defaultExpression` from frontmatter is shown until the first switch.
- `<id>-main-cg.png` — the still used everywhere outside the live dialogue stage
  (cast cards, carousel, previews). Cards never use the default expression.

## Global Settings

`data/characters/index.js` holds everything shared across characters: the BGM
track table (referenced by name from markdown), the per-locale display names for
those tracks, and the UI chrome strings (control tooltips, music panel, backlog
labels). It exports `getCharacters()`, which the pages call in `getStaticProps`.

To add a BGM track, add it to the `BGM` map there and give it a display name in
`TRACK_NAMES`; reference it in markdown as `- [BGM](<name>)`.

## Markdown Format

```md
---
"title": "角色名"
"speaker": "角色名"
"defaultExpression": "expression-neutral.svg"
"defaultBGM": "main"
"starterNode": "wake"
"defaultNode": "tailing"
---

# 角色名

Text right under the H1 is the short character blurb (cast card / meta).

## 场景名

- [BG](bg-scene.png)
- [BGM](main)

### wake

![expression](expression-uncertain.png)

第一句。每个非空行是单独显示的一句对话。

第二句。

![expression](expression-neutral.svg)

第三句，从这一行开始换表情。

- [SKIP](#look)

### look

提示文本。

- [看向白色长刀](#blade) 0.5
- [确认信号塔](#tower) 0.5
```

### Rules

- **Frontmatter** — `title`, `speaker`, `defaultExpression`, `defaultBGM`,
  `starterNode`, `defaultNode`. `defaultNode` must always be defined; it is the
  fallback target for skips and dead-ends. Node names are matched
  case-insensitively (`#intro` == `Intro`).
- **`# H1`** — the character title; the paragraph(s) under it are the `body`
  blurb.
- **`## H2`** — a scene. `- [BG](file)` sets its background (a file in the
  character folder, or an absolute `/path`); `- [BGM](name)` sets its track. Every
  node under the heading shares the scene background.
- **`### H3`** — a dialogue node (id = heading text). Each non-empty line is one
  displayed sentence; the window shows them one at a time.
- **Inline formatting** inside a sentence is resolved before typing, so the raw
  syntax never appears on screen (`lib/richText.js` + `components/RichText.jsx`).
  Supported: `**bold**`, `*italic*` / `_italic_`, `~~strike~~`, `[label](url)`
  links, a leading `>` for a quotation, and simple inline HTML
  (`<b> <i> <u> <s>`, `<span style="color: …">` / `<font color="…">`). Block
  markdown (lists, code blocks, images, `details`) is **not** parsed — a leading
  `-`/`*` list item is reserved for choices and config. A `~~strike~~` run is
  typed out and then deleted with a backspace animation, so the finished line
  omits it (the backlog still shows it struck through).
- **`![x](expression.png)`** — switches the sprite for the following lines.
- **`![x](EMPTY)`** — hides the sprite entirely (renders nothing) until the next
  expression switch.
- **`- [BGM](name)`** mid-node — changes the running track from here on. It
  persists; it is not reset on node or scene change.
- **Choices** at the end of a node:
  - `- [Label](#node) 0.3` — a weighted choice. Weight defaults to `1` if
    omitted; weights need not sum to 1 (they are normalized by weighted sum).
  - A node may list more than three choices; the display samples **three** by
    weight. With three or fewer, all are shown.
  - `- [SKIP](#node) 0.3` — a weighted jump with no button (weight defaults to
    `1`). A node whose only choice is a SKIP is a plain transition. When a SKIP
    is mixed with normal choices, all choices (SKIPs included) join a single
    weighted draw: if a SKIP wins it jumps to its target immediately; otherwise
    the SKIPs are dropped and the remaining normal choices are shown as buttons.
  - A node with **no** choices falls through to `defaultNode`. A choice pointing
    at a node that does not exist is treated as `- [SKIP](#defaultNode)`.

### Chapter routing

- `- [Continue the story](@agent)` hands control to the narrative workspace;
  it is not an ordinary chapter target. Closing restart choices use this marker.

- `- [Stay here](#node)` targets a node in the current markdown file.
- `- [Enter the park](./city-park.md/#intro)` targets a node in another chapter.
- `- [Enter the park](./city-park.md)` targets that chapter's `starterNode`.
- If a chapter exists but its linked anchor was renamed, routing falls back to
  that chapter's `starterNode`. If the chapter file does not exist, routing uses
  the source chapter's `defaultNode` as a skip.
- Each chapter should define `starterNode` and `defaultNode` in frontmatter.
  `chapterTitle` is optional; when omitted, the first H2 is used in the backlog.

The widget keeps a per-sentence history stack, so the backlog panel and the
"back to last choice / sentence" controls can return to any visited line across
all chapters. The current position and up to 1,000 backlog entries are saved in
local storage per character and locale, then validated against the latest graph
when restored. "Back to start" clears that route and begins at `index.md` again.

## Localization

Author the `zh/` chapter folder fully. The matching `en/` folder is optional and,
because node ids are localized headings, each locale's chapter graph is
self-contained. Keep filenames, choice targets, and media references consistent
between languages. A missing English graph falls back to Chinese.
