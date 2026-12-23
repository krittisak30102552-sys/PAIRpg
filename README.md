# ABYSS HUNTER — นักล่าแห่งห้วงลึก

A browser-based 3D action RPG built with React, TypeScript, Three.js, and Vite.

## Requirements

- Node.js 20.19+ or 22.12+
- npm

## Local development

```bash
npm ci
npm run dev
```

Vite prints a local URL after the development server starts.

## Production build

```bash
npm run build
npm run preview
```

The Vite configuration uses `vite-plugin-singlefile`, so the production build is intended to bundle the application into a single HTML file in `dist/`.

## Project structure

- `src/game/` — game systems (world, player, enemies, UI, effects, audio, state)
- `src/App.tsx` — React entry component that starts the game
- `src/index.css` — application and game styling
- `shots/` — reference screenshots from the supplied project archive

## GitHub Pages

The repository includes a Pages deployment workflow. After the first successful workflow run, open **Settings → Pages** and confirm that **GitHub Actions** is selected as the deployment source.

## Development notes

See [AGENTS.md](AGENTS.md) and [docs/DEVELOPMENT_WORKFLOW.md](docs/DEVELOPMENT_WORKFLOW.md) for the project workflow and verification expectations.
