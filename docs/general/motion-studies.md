# Motion studies

The four studies are self-contained HTML with original Canvas illustrations.
Run `node scripts/motion/build.mjs` and then `node scripts/motion/verify.mjs`
after installing the project dependencies and a Playwright browser. Open a
file from `.next-qa/motion` directly. Nothing is uploaded by either command.

| Study | Visual cue | Try it |
| --- | --- | --- |
| 花谱 | [Pulse in Flora](https://www.youtube.com/watch?v=p-65hw01vgw&t=86s) | Drag the title into register along five fine rules. |
| 潮汐相纸 | [ソテリア](https://www.youtube.com/watch?v=VEi1_ABHhIM&t=16s) | Align overlapping prints on a common horizon. |
| 折光 | [KΛLEIDOSCAPE](https://www.youtube.com/watch?v=QxWu3sB9JMA&t=135s) | Move a spectrum through an opening viewfinder. |
| 远空 | [Animate with springs](https://developer.apple.com/videos/play/wwdc2023/10158/) | Tap to open, interrupt the motion, or drag and release the picture. |

The illustrations and code are independent of the reference media. The six
local print references informed the margins, color and use of thin rules.
The files contain no video frames, music, novel passages or network requests.

In Kaleidoscape use **Create → Interactive HTML** to save a study. Colors,
titles, timing and registration marks are editable in **Settings**. Open
**Nodes** on the first study, add the others and connect its right port
to their left ports. The first slider controls the group. **Export graph**
collects the four editable nodes. **Export HTML** saves one standalone file.

A horizontal drag or the keyboard slider sets the frame directly. An explicit
tap can retarget a critically damped spring with its current velocity intact.
Reduced motion keeps the art still until a manual change. The library host can
pause the player offscreen. Test saved exports by placing the four files with
the suffix `-export.html` next to the originals and setting `EXPORT_TEST=1`
for the verification command. The reader has no dependency on the library.
