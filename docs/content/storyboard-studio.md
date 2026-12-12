# Directing an interactive story in Chestnut

## Start with one line

**故事板** opens `/storyboard`. Each original paragraph is a shot. Select a
thumbnail or search by name, alias or passage. The inspector keeps the
paragraph beside the scene. Use **阅读全文** for the full fragment and follow
a term to **世界词典**. The glossary lists source paragraphs and provides a
return link to the passage you left.

| View | What it shows |
|---|---|
| 分镜 | Current image, speaker, measured caption pages, original text and related sources |
| 时间线 | Events grouped at the precision the author supplied, with undated records separate |
| 关联图 | One source and its neighbors. A label explains each connection, including shared terminology, explicit references and memory ownership |
| 路线 | Shots in reading order. Each alternative appears below its actual departure point. Selecting it expands the next row |

Click the picture to advance. With the stage focused, use Left, Right or
Space. Playback pauses at a choice and when the tab is hidden. Choose a
branch or continue along the original path. **回到上次选择** returns to the
last fork. Rewinding keeps other routes. Reader and studio positions are
stored separately in that browser.

The last control under the picture opens **专注阅读**. It enlarges the
existing stage, including the current character rig. Press Escape or choose
**退出专注阅读** to return. The caption is remeasured around your current
reading position. Advancing a frame only moves the thumbnail strip if the
selected thumbnail leaves its bounds.

On a phone, choose an event in **时间线** to jump to its details. Choose
an excerpt to return to the corresponding frame. **关联图** uses a vertical
branch on narrow screens so the relationship labels can wrap. Select a node
to move the center of the graph, or **查看详情** to read the focused record.
The studio keeps all eight views visible in two rows on narrow displays.
An unconfigured illustration can use the reader's display colors. Choosing
original light or any directed shot takes precedence over this display effect.

## Local authoring

Use a writable checkout and direct loopback access. The project pins Node
24 in `.nvmrc`. Install with `npm ci` and build with `npm run build`. For a
deliberate local authoring session, `npm start -- --hostname 127.0.0.1` serves
the built application. Visit `http://127.0.0.1:3000/studio` or select
**进入创作**. Use a consistent origin to retain browser drafts. Keep the
author server on the trusted computer. The direct-local check assumes
trusted local users and processes. Never expose it through a public tunnel.

1. Pin source paragraphs with the pin icon. The original line at the root of
   the branch always occupies the first source slot. Eleven extra pins are
   available across published text, definitions, cast, local records and rules.
2. Choose **从此处写分支**. Set the viewpoint, optional story date, fixed
   constraints and direction. Use **手写** for a manual route without a model.
   **构思三条路线** requests three alternatives with source numbers and an
   explanation of which elements were inferred.
3. Review each route under **依据与核对**. Check the quote itself and the
   initial reviewer comments. A valid source number establishes where the
   words came from. The author decides if they support the proposed action.
4. Edit the choice label, speaker, dialogue and expression. Add or reorder
   shots. Use **试演** to see the route in context. New choices can start at
   any existing shot. The next model request includes only the traversed
   portion of each ancestor. Alternate endings are excluded.
5. Writing a child locks its parent's text. **另存一版** creates an editable
   sibling. Changed evidence suspends affected routes and descendants.
   **全部** keeps the original drafts accessible. Choose a fresh starting line
   and pins, then explicitly re-anchor a copy. The old inference and review
   remain with their original evidence.

The local connection panel uses the saved dialogue settings or the defaults
in `sample.env`. **测试连接** sends a small JSON request to each model without
any story material. Branch generation sends the pins, earlier beats,
character cards, world rules and brief to model B. A second B request
checks all three alternatives against shared events. Each call may incur a
charge. Use only a trusted provider. The six-slot queue runs one job at a
time. Canceling or reloading never retries automatically. Review the source
version before a manual retry. An in-flight provider may still bill a
canceled request. See [agent configuration](narrative-agents.md).

## World rules and original characters

**设定集** holds the world's era, geography, costs, technology, institutions,
exceptions and common knowledge. Enter one watched term per line. Each
foreshadowing entry uses `setup | payoff keyword | due year`. An empty due
year leaves the deadline open.

**新人物** creates a card. Enter the stable lowercase id, display name and
public introduction. The short questions cover identity, wants, conflict,
knowledge, relationships and voice. **全部问题** adds reactions, appearance,
blind spots, history, aliases, watched spellings and birth year. Only the
public name, summary and runtime presentation metadata are used in the
reader. The local actor receives selected acting fields and the shared
knowledge field. The local reviewer can see private notes. A saved character
is immediately available under **角色档案**. Rebuild static pages to refresh
their lists.

**核对全书连续性** links findings to the relevant paragraph or route. It checks
configured spellings, ages, time vocabulary, missing references and
outstanding payoffs. Draft checks also compare point of view, known dates,
private recollection ownership and quote freshness. It keeps the shared
timeline separate from personal recollections and possible futures.
A matching keyword can be a false positive. An unconfigured rule has no
coverage. Ambiguous times, motivation, causality and actual knowledge
remain author decisions. The two original time labels on White Blade are
retained for review.

## Preview and save

- Private drafts, pins, shot overrides and forms live in browser storage.
  Use **审阅与发布 → 工作室草稿备份** for a private JSON backup. Restoration
  shows counts and requires explicit confirmation before replacing local
  drafts. Keep a copy first. It restores no credentials or queued requests.
  The art archive and dialogue ZIP have separate controls.
- A card or world save previews the whole proposed file. A route can be
  adopted as a shared event or as one person's memory. Select an explicit
  date in `YYYY`, `YYYY-MM` or `YYYY-MM-DD`. Unknown parts stay `XX` in
  filenames. For memories, set when the character learned the information
  if it differs from the event date. An undated proposal can stay a draft.
- Verify the destination and the complete before/after text. Resolve or
  acknowledge the findings before **确认写入本地资料**. A server-issued
  preview token binds the exact input and revision. A changed manuscript
  or server restart requires a new preview. An existing day's document
  receives an appended section, preserving the original header and text.
  Prior revisions go to the ignored `.narrative-local/revisions/` directory.
  The workspace does not assign an exact scheduler timestamp to a partial date.

## Shot and art direction

Open **镜头调度** to choose the character on camera, background, lighting,
expression, motion, position, framing, gaze and page duration. The daylight,
sunset and twilight color mappings affect the rendered shot only. Original
color is the default. Zero seconds uses
caption length. The character on camera can be a listener. Only the shot
changes. A changed source paragraph pauses its old overrides.

For a character without a rig, **试用本机立绘** auditions a local still in the
stage and the route map. It stays in this page's memory and disappears when
you leave. It never enters a request or backup. Before including this
direction in a screening, provide approved runtime art for that character
or omit the shot override. The runtime loader recognizes
`public/characters/<id>/<id>-main-cg.png`. Keep source masters separate.

**美术审片** opens `/art-review` for the current scene. Compare existing
background studies or a temporary local reference. Review background,
character CG, expression, animation and composition in order. Save versions
and approve the assembled preview explicitly. Changes reopen dependent
steps. Export the separate art archive for safekeeping. The three color
studies remain local candidates. Neither reference images nor source masters
can be included in a screening package.

## Screening and reader builds

Choose a scene in **审阅与发布**. Select the intended branches and check their
automatically included ancestors. Opt in to the final approved composition
or per-shot direction. Add a credit, preview the result, then confirm the
download. Every export includes the creative rights notice and SHA-256
checksum. This detects changes to the selected payload. It does not prove
authorship or prevent copying. See [the rights policy](../../RIGHTS.md).

An **内部审阅** export may include drafts. Treat the downloaded file as
confidential plaintext. A trusted HTTPS host can serve one package through
`/review`. Configure these server-only settings on that host.

| Setting | Value |
|---|---|
| `NARRATIVE_DEPLOYMENT_MODE` | `preview` |
| `NARRATIVE_REVIEW_ORIGIN` | Exact HTTPS origin without a trailing slash |
| `NARRATIVE_REVIEW_KEY` | Random secret of 32 bytes encoded as unpadded base64url |
| `NARRATIVE_REVIEW_JSON` | One compact internal review export that fits the host's secret limit |

Keep the key out of query strings and source control. Sign-in issues a
30-minute Secure, HttpOnly, SameSite=Strict session scoped to this origin
and package. A reviewer can play the selected material and download notes
locally. Changing the key or package invalidates previous cookies. Remove
the review configuration to disable access. Already received text and
images cannot be recalled.

A **读者版** export requires adopted text for each selected branch and its
ancestors. From the trusted checkout, build with or without chosen routes.

```bash
npm run build:reader
npm run build:reader -- path/to/scene-reader.json path/to/another-reader.json
```

Use at most one package per scene. Each command creates a fresh
`build/reader-*` directory and checks the compiled reader. The build
rechecks adopted text, source passages, credits and runtime assets. The
tree omits author routes, model credentials, examples, private records,
raw layers and source masters. Use the complete staged directory as the
application root on the target host, install with `npm ci`, build with
`npm run build` and run with `npm start`. Do not upload the author checkout.
An ordinary build does not deploy anything.

## Verification

`npm run test:narrative` uses temporary fixture directories. After building,
`npm run test:studio-ui` exercises the compiled pages by intercepting browser
requests, without opening a listening port. Playwright is pinned as a
development dependency. Install a browser with `npx playwright install chromium`
or select installed Edge with `PUPPET_BROWSER_CHANNEL=msedge`. Windows also
tries Edge when Chromium is absent. Set `PUPPET_PLAYWRIGHT` only when using
an externally installed Playwright `index.mjs`.
The script uses stub model replies and writes to an isolated fixture.
Screenshots are under ignored `.next-qa/studio-smoke/`. If an alternate
`CHESTNUT_BUILD_DIR` was used, pass the same value to the UI check.
