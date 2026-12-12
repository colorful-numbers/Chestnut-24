# Restart: colorization and art theme

Reviewed 2026-11-27. Workspace: `D:/Documents/Nextcloud/Dev/Chestnut-24`.

## December 12 review workflow

The local **美术审片室** now keeps one record per scene. Select a shot on
the strip, compare an existing study or a temporary reference, and review
the background, character CG, expression, motion and composition tracks.
Each track records the production step, source credit and notes. Save a
version before experimenting. Preview and confirm an approval explicitly.
A change reopens dependent approvals. Export the review sheet for backup
and use its import preview to reconcile versions.

The three November studies are still candidates. Access them through the
local review controls. Public builds omit the studies, source layers and
editable masters. The generation and delivery notes below describe the
November restart. A local review does not upload or publish the artwork.

## Current state

The application has a layered homepage, definition and fragment scenes, separate
character rigs, a dialogue reader, and a localhost-only author editor. Qi and
Artifact101 already have deformable hair, facial parts and hand gestures.
Animation work should improve those systems rather than replace them with video.
Human changes to narrative access/settings and new Yuxuqing/Yuxuyun memories
are included in the restart at the author's explicit request, without rewriting.

The previous visual rules and several CSS filters forced monochrome. The restart
introduces sky cyan, ocean ink, pale paper and amber illumination. Initial CSS
grading preserves existing image geometry. It is a first color pass; it does not
turn monochrome masters into final painted artwork.

## Reference observations and design choices

The six files in `reference/` remain local and Git-ignored. The bright landscape
references pair cyan sky with gold or orange highlights; the ocean references
use deep blue, white negative space and delicate silhouettes. The graphic
references use restrained diagrams and typography around the focal subject.
These observations inform the palette, not new story events or character designs.

The owner's `novahanser/ai-motion-creation` reference supplies a useful process:
define each movement's purpose, preserve a stable reading anchor, separate
editable image layers, and evaluate playback as well as still frames. The first
pass removes competing hero title animations and blur-heavy character reveals,
repairs reveal re-observation after navigation, and makes reduced-motion changes
settle active text transitions immediately. Pointer and scroll depth stop under
reduced motion. Further rig and scene choreography remains in the task plan.

## Organization

PCP category: **Fictions** (`topic_1795845965660_b592c5c4`).
Twenty-four related sessions were assigned, retaining original messages, titles,
completion states and source identities. Existing root tasks were reused; fifteen
historical tasks were reparented under twenty-two planned paths. A credential-free
before/after record is retained privately in `.narrative-local/`.

The scoped token works. Administrative UI endpoints require Casdoor; their token
rejection is not a token-creation failure. The owner-authorized hierarchy operation
ran on Spark as a transaction with audit events and a scoped backup. Authentication
settings were not changed. This session has a PCP record with its stable Codex key;
its live transcript still depends on the existing session-sync integration.

This session: `chestnut-24/general/planning on colorization and art theme`.
The hierarchy and acceptance criteria are in [the task plan](../TODO.md).

## Local generation and selection

KALEIDOSCAPE owns native ComfyUI generation; Chestnut owns the reading experience.
KALEIDOSCAPE is now at `C:/Users/wuzhe/KALEIDOSCAPE`. The migration chat reports
verified copies and recreated Docker mounts. The old D: path is a stale copy,
not a compatibility junction; do not write there.

Three full-color studies rendered on the local RTX 5090 using Illustrious XL and
Canny ControlNet. No remote prompt or image provider is in these graphs. The
source is the existing hero artwork; the six references informed prompt wording
but were not uploaded as model conditioning. Seed `20261127`, 1344 x 768,
28 steps, CFG 6, ControlNet strength 0.65. Prompts are preserved in
`scripts/artwork/color-studies.json` and in KALEIDOSCAPE's workflow files.

Review at `/art-review`: sky cyan, golden hour, ocean dusk, or request another
pass. Add notes and download the choice as JSON. Nothing is auto-published or
written to canon. Candidate WebPs live in
`public/source/imagegen/color-studies-20261127/`; original generated PNGs and
metadata remain in KALEIDOSCAPE's local review run.

Visual review found composition drift: floating cloud forms, altered architecture,
and excessive saturation. These are color studies, not accepted replacement art.
Next: select a palette, refine source-edge strength and prompt constraints,
then separate and inspect animation layers before replacing any runtime asset.

KALEIDOSCAPE entry points:

- `scripts/chestnut-color-studies.py --chestnut <Chestnut path> --submit`
- `workspace/chestnut-24/color-studies.json`
- `workspace/comfyui/chestnut-24-{sky-cyan,golden-hour,ocean-dusk}.json`
- Matching `.api.json` files and native ComfyUI workflow-browser copies.

## Delivery

The author requests remote review only. Pull, run automated tests and a production
build, commit all authorized human changes, then push `main` so Cloudflare can
build. Do not start a local preview server. Review the hosted commit's status;
a successful Next.js build alone does not confirm Cloudflare deployment.
