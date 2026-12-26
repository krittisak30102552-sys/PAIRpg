# Project contribution guide

## Project
Abyss Hunter is a browser-based 3D action RPG built with React, TypeScript, Three.js, and Vite.

## Working rules
- Read the relevant source files and understand the current game flow before changing code.
- Keep changes focused on the requested feature or bug. Do not refactor unrelated systems.
- Preserve existing player controls, input mappings, camera behavior, save data, and game balance unless the task explicitly asks to change them.
- Prefer small TypeScript modules and reuse existing game systems instead of duplicating logic.
- Keep UI responsive for desktop and mobile; verify both layouts when a change affects the interface.
- Handle cleanup for event listeners, animation loops, timers, and Three.js resources.
- Do not add secrets, API keys, credentials, or private user data to the repository.

## Verification
- Install dependencies with `npm ci`.
- Run `npm run build` after code changes.
- Add or update tests when the affected behavior can be tested independently.
- Do not claim a change is verified unless the relevant command or manual check was actually run.
- When a check cannot run, state the exact blocker and what remains unverified.
