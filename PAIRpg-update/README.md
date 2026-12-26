# PAI B — นักล่าแห่งห้วงลึก

A browser-based 3D action RPG built with React, TypeScript, Three.js, and Vite.

## Play online

The GitHub Pages workflow builds the source archive, applies the PAI B branding and performance patch, then deploys the single-file game.

Open the game here:

https://krittisak30102552-sys.github.io/PAIRpg/

## Performance

The game starts on Medium quality, caps render pixel ratio, uses lighter shadow maps and reduced multisampling, and automatically steps down one quality level when FPS stays below 40 for about 2.5 seconds. High quality remains available in Settings.

The particle updater processes live particles only. Dungeon dynamic-light selection also avoids allocating and sorting a temporary list on every frame.

## Development

The original source archive is `develop-abyss-hunter-rpg.zip`. The repository build applies [scripts/prepare-build.mjs](./scripts/prepare-build.mjs) after extracting it.

```bash
npm ci
npm run dev
npm run build
```

Repository workflow guidance:
- [AGENTS.md](./AGENTS.md)
- [docs/DEVELOPMENT_WORKFLOW.md](./docs/DEVELOPMENT_WORKFLOW.md)
