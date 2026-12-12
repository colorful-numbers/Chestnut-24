# Reading and motion

## Cover to chapter

The Chinese cover pairs a title and premise with an illustration. The reading
button links to the first of the shuffled fragments. The second link jumps to
the two featured characters. The four introductory terms, character prints and
up to five fragments follow in document order. The site keeps the native page
scroll, including over the illustration. On a short landscape display the text
and picture sit side by side.

Drag the fragment strip horizontally, use the dots, or press the left and right
arrow keys. Home and End select the first and last card. A tap follows the
link. Only an actual horizontal drag captures the pointer. The side images
are outside the tab order. The active card occupies 80% of the strip.

In a chapter, use the minus and plus controls to change the text size. **字**
restores the default. The four steps persist on this device. Each paragraph
has a link such as `#line-3`. Opening a term carries the exact return paragraph.
On a phone the return action also appears beside the entry title. Open
**原文用例** to see the other occurrences with links to their sources.
Select a paragraph number and use the storyboard link to open that frame.

## Typesetting and artwork

The reader ships with three renamed WOFF2 subsets in `public/fonts/`. They
come from [Noto Serif SC](https://github.com/google/fonts/tree/main/ofl/notoserifsc)
for prose, [Noto Sans SC](https://github.com/google/fonts/tree/main/ofl/notosanssc)
for Chinese controls and [Cormorant Garamond](https://github.com/google/fonts/tree/main/ofl/cormorantgaramond)
for Latin display text. The matching SIL Open Font Licenses travel with both
builds. The static weights are 480, 440 and 440 respectively. Native fonts
cover additional glyphs. The subset inputs were published text and interface
strings. New private notes and conversations must stay out of public assets.

The image planes come from the existing runtime illustrations. The plates
in `components/Illustration.jsx` map luminance to colors while preserving
alpha. No source pixels change. Character cards without a finished illustration
use a typographic initial. An idle conversation may use a decorative background
when the scene has none. This background never enters the session or prompt.
The art review viewer retains the original source colors.

## Motion budget

The [four portable studies](motion-studies.md) informed the five title rules,
overlapping image planes, moving light on the character prints, and the
interruptible spring on the carousel. See Apple's
[Designing Fluid Interfaces](https://developer.apple.com/videos/play/wwdc2018/803/)
and [Animate with springs](https://developer.apple.com/videos/play/wwdc2023/10158/).

The cover and character prints observe their own visibility. Native scroll
position supplies the depth of an illustration. Pointer movement retargets
the spring. The animation frame loop stops when it settles or leaves view.
Headings and paragraphs stay in the normal text flow. The navigation control
**动效** changes the current visit. A platform change to reduced motion
also stops the effects and restores the still portraits. Playback and manual
page turning remain available.

## Verification

Use `npm run build` followed by `npm run test:studio-ui` with the same
`CHESTNUT_BUILD_DIR`. The checks in `scripts/verify-reading.mjs` use the
compiled pages through the existing in-memory browser fixture. They cover
small screens, motion changes, focus, swipes, type size, source navigation,
scene controls and the dialogue composer. No local preview server is needed.
The [studio guide](../content/storyboard-studio.md) covers publication.
