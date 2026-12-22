# Rules for every agent in this repo

Start every session by reading `docs/handoff/HANDOFF.md` and the newest entries in `docs/handoff/BUILD_LOG.md`. End every session by adding a `BUILD_LOG.md` entry. These rules are the short form and always apply.

The owner has asked to keep all work local for now: commit locally when a package passes its gate, but do not push.

## Never
- Invent metrics, testimonials, job titles, anecdotes, dates, motives or audiences. Every number needs a source in the repo, with unit and date.
- Write the "what I'm looking for next" line, or guess the CV. The public contact address is the one in `content/site.ts`, confirmed by the owner.
- Use `href="#"`, generic SaaS cards, glassmorphism, skill bars or logo walls, or anything from the old priyanshumishra.com.
- Open any `.env` file, or send the owner's email or tokens anywhere.
- Write a GLSL `smoothstep(a, b, x)` with variable or reversed edges: literal `a < b` only (`npm run check-glsl`). Never `normalize` a possibly-zero vector.
- Start a second `next dev` (one per folder, port 3000), or run `next build` while relying on the dev server.
- Push to git, or install packages, without the owner's yes.
- Let two agents edit the same file at once.

## Always
- Read `node_modules/next/dist/docs/` before writing Next.js code: Next 16.4.6 differs from older versions. Folders starting with `_` do not route. Do not import `lib/content` in client components.
- Keep the stage invariants: intro name lands on the `<h1>` with no double name; globe aim ≤ 0.03 rad; reduced motion gives stills; `?engine=classic` and `?camera=linear` keep working.
- Put new engine behaviour behind a flag with an instant fallback; flip defaults only after QA passes on both paths.
- In `content/`: British spelling, curly quotes, true minus (−), en dash for ranges, no em dashes. Use the `portfolio-voice` skill for any copy.
- Before committing, run the `verify-site` skill (or `/verify`) and report plainly what was not verified.
- Commit only the files your package owns (`git add <paths>`).
