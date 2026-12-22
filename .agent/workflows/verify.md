---
description: Run the full verification gate for the portfolio and report honestly
---

1. Read `.agents/skills/verify-site/SKILL.md`.
2. Confirm the dev server on http://localhost:3000 is running; do not start a second one.
3. Run every command in the gate in order. Stop at the first failure, diagnose from source, fix with the smallest edit, and re-run from the top.
4. Run the greps.
5. Take screenshots at 1440, 390 and 320 of each page changed since the last commit and inspect them.
6. Report: changes, results with numbers, and what was not verified.
