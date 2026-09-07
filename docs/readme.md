# Project Overview

栗世界 / Set of Chestnut is a bilingual interactive visual fictional novel about the post-Miracle world, the Sylph Corridor, hibernation, forgetting as a profession, and people who remain awake inside an abundant but quiet age.

The public homepage should prioritize:

- full-bleed visual atmosphere
- random side-story fragments
- character dialogue widgets
- bilingual presentation
- media placeholders that can later be replaced with generated art

## Runtime Shape

- Framework: Next.js pages router
- Styling: Tailwind base plus `styles/world-archive.css`
- Locale state: `lib/i18n.js`
- Side stories: `data/sideStories/`
- Definitions: `data/definitions/`
- Character loader: `data/characters/index.js`
- Histories and openings: `data/narrative/characters/`
- Shared future events: `data/narrative/events/`
- Agent prompts and server logic: `data/narrative/prompts/`, `lib/narrative/`
- Author and generation endpoints: `pages/api/narrative/`
- Media: `public/story-media/` and `public/characters/`

## Definition Surface

The `/defn` route lists world-setting terms parsed from markdown. Inline labels written as `【term】` are linked by `components/DefinitionText.jsx` when the term exists in `data/definitions/`.

## Local Development

For generated dialogue, copy `sample.env` to `.env.local`, supply a compatible
provider key and model ids, and restart the server. `/cast/artifact101` opens
editing; other cast routes open reading. The editor writes reviewed changes to
the project filesystem; generated reading sessions stay in browser storage
until exported or explicitly adopted. Cast routes use server rendering so newly
added characters are immediately available. Pure static hosting does not support
this workflow. See [the narrative guide](content/narrative-agents.md).

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## Build

```bash
npm run build
```
