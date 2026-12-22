---
description: Build one work package from a phase blueprint, end to end
---

1. Ask which blueprint and package (for example `docs/research/phase2-blueprint.md`, P1) if not given.
2. Read `docs/handoff/HANDOFF.md`, `GEMINI.md`, the whole blueprint, and every file the package names. Read `node_modules/next/dist/docs/` for any Next.js API you use.
3. List the exact files this package may create or edit. Touch nothing else. If a needed seam is missing, stop and report it.
4. If the package touches `components/stage/`, read `.agents/skills/stage-engine/SKILL.md`. If it writes copy, read `.agents/skills/portfolio-voice/SKILL.md`.
5. Implement the contracts exactly as written.
6. Verify the package's own acceptance tests in a headless browser, then run `/verify`.
7. Do not commit unless asked. Report: files changed, results with numbers, anything not verified, any seam that was missing.
