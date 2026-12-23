# ABYSS HUNTER — นักล่าแห่งห้วงลึก

A browser-based 3D action RPG built with React, TypeScript, Three.js, and Vite.

## Publish and play

The GitHub Pages deployment workflow is ready. To publish the game, upload the original archive to the repository root with this exact filename:

`develop-abyss-hunter-rpg.zip`

Use **Add file → Upload files**, upload the ZIP, and commit it to `main`. That commit starts the build and deployment automatically.

When the GitHub Actions workflow named **Build and deploy Abyss Hunter** finishes successfully, open:

https://krittisak30102552-sys.github.io/PAIRpg/

If the first deployment does not start, open the repository's **Actions** tab and run **Build and deploy Abyss Hunter** manually after the ZIP has been committed.

## Run locally

After extracting the project archive and installing Node.js 22 or later:

```bash
npm ci
npm run dev
```

Then open the local URL printed by Vite (normally `http://localhost:5173`).

## Development guidance

- See [AGENTS.md](./AGENTS.md) for repository-specific coding rules.
- See [docs/DEVELOPMENT_WORKFLOW.md](./docs/DEVELOPMENT_WORKFLOW.md) for the plan–inspect–test–implement–verify workflow.

The workflow is inspired by public Superpowers engineering practices. It is repository documentation, not an installation of that project into the ChatGPT runtime.
