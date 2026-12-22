---
name: verify-site
description: Use before every commit and at the end of every work package on the portfolio. Runs the full verification gate and produces an honest report.
---

# Verification gate

Run in order; stop and fix at the first failure.

```bash
npx tsc --noEmit
npm run lint
npm run check-glsl
npm run check:camera
npm run check:var
npm run check:now
npm run qa:stage -- --engine=classic
npm run qa:stage -- --engine=sim
```

At the end of a phase only (it replaces the dev server's build output, so do it last): `npm run build`, then `grep -rl "director:shots" .next/static` must print nothing.

Greps:
- `grep -rn 'href="#"' app components content` prints nothing.
- `grep -rn "—" content/` prints nothing.

Click every control you touched and confirm that the scene and its text both change.

Visual audit (a cheap model is fine): screenshots at 1440, 390 and 320 px of each changed page. Check horizontal overflow, overlapping text, clipped labels, contrast ≥ 4.5:1, visible focus rings, console errors, hydration warnings. Ignore the Next dev badge.

Report: what changed (file: what), each check with its result and numbers, and a plain list of what was not verified (real devices, Safari, Firefox, screen readers).
