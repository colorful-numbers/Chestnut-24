# Open-source references for the storyboard studio

Reviewed December 12, 2026. Chestnut has its own interactive storyboard. These projects illustrate individual techniques. The Story Bible Continuity skill below informed the checks for source dates, names, and point of view. No external skill was installed.

## Story, characters and continuity

| Project and license | Stable publication (UTC) | Contributors | What to adapt |
| --- | --- | ---: | --- |
| Krita · [GPL-3.0](https://krita.org/en/about/license/) | [5.3.5 · Nov 25](https://krita.org/en/posts/2026/krita-5.3.5-released/) | [≥100](https://api.github.com/repos/KDE/krita/contributors?per_page=100) | Give each [storyboard shot](https://docs.krita.org/en/reference_manual/dockers/storyboard_docker.html) a thumbnail, duration, dialogue and drawing notes. Keep playback duration separate from the date inside the story. |
| React Flow · [MIT](https://github.com/xyflow/xyflow/blob/main/LICENSE) | [13.1.0 · Dec 10](https://github.com/xyflow/xyflow/releases/tag/%40xyflow/react%4013.1.0) | [≥97](https://api.github.com/repos/xyflow/xyflow/contributors?per_page=100) | Render scenes, terms and characters as [different node types](https://reactflow.dev/learn/customization/custom-nodes). Let a reader follow a connection back to its source line. |
| Ren’Py · [primarily MIT](https://www.renpy.org/doc/html/license.html) | [8.6.2 · Nov 27](https://github.com/renpy/renpy/releases/tag/8.6.2.26112614) | [≥99](https://api.github.com/repos/renpy/renpy/contributors?per_page=100) | Keep [dialogue history](https://www.renpy.org/doc/html/history.html) limited to lines the reader has seen. Offer [rollback](https://www.renpy.org/doc/html/save_load_rollback.html) at a decision without erasing the other branch. |
| SillyTavern · [AGPL-3.0](https://github.com/SillyTavern/SillyTavern/blob/release/LICENSE) | [1.19.1 · Nov 19](https://github.com/SillyTavern/SillyTavern/releases/tag/1.19.1) | [≥98](https://api.github.com/repos/SillyTavern/SillyTavern/contributors?per_page=100) | Combine [compact character cards](https://docs.sillytavern.app/usage/core-concepts/characterdesign/) with [contextual lore](https://docs.sillytavern.app/usage/core-concepts/worldinfo/). Apply each character’s knowledge and date limits before matching keywords. |
| LangGraph · [MIT](https://github.com/langchain-ai/langgraph/blob/main/LICENSE) | [1.3.3 · Dec 12](https://github.com/langchain-ai/langgraph/releases/tag/1.3.3) | [≥97](https://api.github.com/repos/langchain-ai/langgraph/contributors?per_page=100) | [Fork a checkpoint](https://docs.langchain.com/oss/python/langgraph/use-time-travel) for each proposed continuation. [Pause for review](https://docs.langchain.com/oss/python/langgraph/interrupts) before a write. Recheck the source revision at approval. |

## Skills worth reading

| Collection and license | Stable publication (UTC) | Contributors | What to adapt |
| --- | --- | ---: | --- |
| Agentic Awesome Skills · [MIT collection](https://github.com/sickn33/agentic-awesome-skills/blob/main/LICENSE) | [22.2.0 · Dec 12](https://github.com/sickn33/agentic-awesome-skills/releases/tag/v22.2.0) | [≥98](https://api.github.com/repos/sickn33/agentic-awesome-skills/contributors?per_page=100) | [Story Bible Continuity](https://github.com/sickn33/agentic-awesome-skills/blob/v22.2.0/skills/story-bible-continuity/SKILL.md) (Apache-2.0) suggests mechanical checks for conflicting names, dates and knowledge. Show the source and flag uncertainty for the author. |
| Claude Skills · [MIT](https://github.com/alirezarezvani/claude-skills/blob/main/LICENSE) | [2.14.20 · Dec 3](https://github.com/alirezarezvani/claude-skills/releases/tag/v2.14.20) | [≥67](https://api.github.com/repos/alirezarezvani/claude-skills/contributors?per_page=100) | [Video Animatic](https://github.com/alirezarezvani/claude-skills/blob/v2.14.20/video/skills/video-animatic/SKILL.md) uses repeatable shot timing for frame review. [Agent Workflow Designer](https://github.com/alirezarezvani/claude-skills/blob/v2.14.20/engineering/skills/agent-workflow-designer/SKILL.md) separates agent inputs, outputs and recovery steps. |

## Art, access and publication

| Project and license | Stable publication (UTC) | Contributors | What to adapt |
| --- | --- | ---: | --- |
| ComfyUI · [GPL-3.0](https://github.com/Comfy-Org/ComfyUI/blob/master/LICENSE) | [0.48.0 · Dec 9](https://github.com/Comfy-Org/ComfyUI/releases/tag/v0.48.0) | [≥100](https://api.github.com/repos/Comfy-Org/ComfyUI/contributors?per_page=100) | Use [queue and history IDs](https://docs.comfy.org/development/comfyui-server/comms_routes) to reconnect a render to its scene and distinguish queued, running, failed and completed jobs. Keep candidate art private until selection. |
| PixiJS · [MIT](https://github.com/pixijs/pixijs/blob/dev/LICENSE) | [8.23.0 · Nov 11](https://github.com/pixijs/pixijs/releases/tag/v8.23.0) | [≥99](https://api.github.com/repos/pixijs/pixijs/contributors?per_page=100) | Use a [scene graph](https://pixijs.com/8.x/guides/concepts/scene-graph) to group related parts so hair, face and hands retain their local offsets during motion. |
| Better Auth · [MIT](https://github.com/better-auth/better-auth/blob/main/LICENSE.md) | [1.7.30 · Dec 7](https://github.com/better-auth/better-auth/releases/tag/v1.7.30) | [≥96](https://api.github.com/repos/better-auth/better-auth/contributors?per_page=100) | Give remote reviewers [expiring, revocable sessions](https://better-auth.com/docs/concepts/session-management) and [narrow permissions](https://better-auth.com/docs/plugins/admin). Keep file editing local. |
| C2PA Rust SDK · [MIT or Apache-2.0](https://github.com/contentauth/c2pa-rs/blob/c2pa-c-ffi-v0.92.8/c2pa_c_ffi/Cargo.toml) | [C binding 0.92.8 · Dec 11](https://github.com/contentauth/c2pa-rs/releases/tag/c2pa-c-ffi-v0.92.8) | [≥65](https://api.github.com/repos/contentauth/c2pa-rs/contributors?per_page=100) | Link a published rendition to its inputs, edits and file digest. A local review record alone cannot produce a [signed Content Credential](https://opensource.contentauthenticity.org/docs/manifest/understanding-manifest/) or prevent copying. |

## Verification

All dates are in 2026. The window runs from September 12 through December 12 inclusive. The version links identify [published releases](https://docs.github.com/en/rest/releases/releases#list-releases) with drafts and prereleases excluded. React Flow uses the React package in the xyflow repository. Krita publishes on its [own release feed](https://krita.org/en/posts/index.xml) and mirrors the code on GitHub.

Each count links to the first 100 [GitHub contributor records](https://docs.github.com/en/rest/repos/repos#list-repository-contributors). Counts are lower bounds for distinct accounts classified as `User`, excluding accounts classified as `Bot`. GitHub account types cannot establish human identity. For skill collections the threshold applies to the repository as a whole. No individual skill is claimed to have 50 authors. These live counts can change.

To repeat the checks for a GitHub project, substitute its owner and repository below. For a multi-package repository, filter for the relevant package before choosing the most recent release.

```powershell
$repo = 'SillyTavern/SillyTavern'
gh api "repos/$repo/contributors?per_page=100" --jq '[.[] | select(.type=="User") | .id] | unique | length'
gh api "repos/$repo/releases?per_page=100" --jq '[.[] | select(.draft==false and .prerelease==false)] | max_by(.published_at) | [.tag_name,.published_at,.html_url]'
```
