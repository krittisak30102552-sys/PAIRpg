# Development workflow

This project follows a practical workflow inspired by the public Superpowers engineering practices. It is a project convention, not an installed runtime skill or a copy of that repository.

## 1. Understand the task
Restate the requested behavior, identify affected systems, and note constraints such as desktop/mobile support, existing controls, save compatibility, and performance.

## 2. Inspect before editing
Trace the relevant code path from the UI or input event through game state and rendering. Read callers and dependencies before changing interfaces.

## 3. Plan a small change
Break non-trivial work into focused steps. Prefer the smallest implementation that solves the stated problem. Call out risks to game loop timing, input handling, rendering, and persistence.

## 4. Test the behavior
When practical, write a failing test or a minimal reproduction first. For visual/gameplay changes, define concrete manual checks when automated tests are not suitable.

## 5. Implement and debug by evidence
Make focused changes. Reproduce bugs, inspect the actual failure path, and fix the root cause rather than adding speculative workarounds.

## 6. Verify
Run the relevant tests and `npm run build`. Manually check desktop and mobile behavior for UI or input changes. Record any unavailable checks and their blockers.

## 7. Review and report
Review the diff for unintended changes, dead code, broken asset paths, accidental secrets, and regressions. Summarize what changed, what was tested, and what remains unverified.
