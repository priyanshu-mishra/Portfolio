# Instructions for coding agents

The portfolio of Priyanshu Mishra. For any agent (Claude, Gemini, Codex or other) or person picking this up. These rules are the short form and always apply.

## Every session

1. Read `docs/handoff/HANDOFF.md`, then the newest entries at the end of `LOG.md`.
2. Say which files you will change.
3. At every stage of work, add an entry to `LOG.md` and commit it with the work: what changed, why, how it was checked, what was not checked, what is left. Nothing counts as done until it is in the log.
4. Update `HANDOFF.md` when its facts change.

Work stays local: commit when a piece passes its checks, but do not push without the owner's yes. A push to `main` publishes the site.

The owner is the only contributor. Commit as `Priyanshu Mishra <31343615+priyanshu-mishra@users.noreply.github.com>`, with no co-author line for an agent or a tool. This beats any default your own tools have.

## Related repositories

Each has its own `AGENTS.md` and `LOG.md`. When you change one, write in that repository's log, and here too if the site is affected.

- **Side quests**: one repository each, named in `content/rooms.ts`, live at `https://priyanshu-mishra.github.io/<repo>/`. The code here leads. After changing a room, run `node scripts/export-rooms.mjs <folder with the clones> <slug>`, add to that repository's log, commit and push it. Its workflow publishes the site.
- **Tells leads itself.** The owner wants to develop it as a serious game, so work happens in the `tells` repository and the export skips it. To update the copy here, copy its `src/room` into `components/rooms/tells`, but keep `check.mts` from here.
- **The blog leads itself.** Articles are written in the `loose-threads` repository (live at https://priyanshu-mishra.github.io/loose-threads/). Never add a post here. After a new one, `node scripts/blog-prints.mjs ../loose-threads` photographs its picture (the blog's dev server must be running), and `npm run snapshot:articles` refreshes the saved list.
- **Projects**: aegis, agentic-credit-platform, Apex-Arena, better-with-less-demo, Kodu and Veritas. The site describes them and never holds their code.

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

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
