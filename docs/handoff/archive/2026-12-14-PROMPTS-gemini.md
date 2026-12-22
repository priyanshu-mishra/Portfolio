# Prompts for Gemini in Antigravity

Paste these into the Antigravity agent panel. Use **Prompt 1** once, for the first session. Use **Prompt 2** for every later session. The others are for specific moments.

Recommended settings: Gemini 4 Neon, planning mode on, terminal commands that install, delete or push need your approval.

---

## Prompt 1: start the work (first session only)

```text
You are taking over an in-progress project from another AI coding agent (Claude Code). The project is my personal portfolio website, in this workspace folder. You have access to every file in it. Your job is to finish the build to a professional standard, one phase at a time, while keeping everything that already works.

## Step 1: Load the context. Read these files in full, in this order, before you plan or change anything:
1. GEMINI.md (the hard rules; they always apply)
2. docs/handoff/HANDOFF.md (the full handoff: setup, toolchain, rules, architecture, current state, the plan, the verification gate, pitfalls)
3. docs/handoff/PROGRESS.md (the session log; the newest entry is at the top)
4. AGENTS.md (Next.js 16 differs from what you may know: read node_modules/next/dist/docs/ before writing Next.js code)
5. docs/research/phase2-blueprint.md (the engine and camera design you are finishing, with exact contracts)
6. docs/REVAMP_PROPOSALS_V2.md (the creative vision for phases 3 to 6)
7. The skills in .agents/skills/ (portfolio-voice, stage-engine, verify-site) and the workflows in .agent/workflows/ (verify, build-package)

Then read the code the current step touches: components/stage/engine.ts, body.ts, bridge.ts, camera.ts, organism.ts, qa.ts, the sim/ folder, and scripts/qa-stage.mjs, scripts/qa/, scripts/perf-stage.mjs.

## Step 2: Prove you understood. Before any change, reply with:
- A summary, in your own words and under 300 words, of: what the site is; how the particle stage, the engine flag (classic and sim), the camera spline and director mode fit together; and what state Phase 2 is in.
- The 12 hard rules from HANDOFF section 3, each restated in one line.
- The stage invariants from HANDOFF section 5, with how each one is tested.
- What `git status` and `git log --oneline -8` show right now, and whether that matches HANDOFF section 6 and the newest PROGRESS.md entry. Flag any difference.
- Your plan for this session: the exact steps from HANDOFF section 8 ("Phase 2 finish") that you will do, the files each step touches, and how you will verify each one.
- Anything you think is wrong, risky or unclear in the handoff.
Then stop and wait for my go-ahead.

## Step 3: After I approve, work through Phase 2 finish (HANDOFF section 8, steps 0 to 6):
0. Confirm the site still runs with the default engine (the uncommitted sim/index.ts may affect it).
1. Review and finish the QA harness (P4) against blueprint section P4. Record the classic baseline in docs/research/phase2-baseline.json.
2. Review and finish the GPU simulation (P1) against blueprint section P1, with the QA harness and a real-GPU perf run.
3. Check that director mode never ships in a production build.
4. Flip the default engine to 'sim' only if QA passes on both engines; otherwise leave it on 'classic' and record why.
5. Visual audit at 1440, 390 and 320 px.
6. Commit locally. Do not push.

## How to work (this matches the standard the previous agent kept):
- Plan before code. Read the real code and the real library docs before relying on any API; quote the line you depend on when it matters.
- Change only the files the current package owns. Never let two agents edit the same file. Stage files by path (git add <paths>), never git add -A.
- Every new engine behaviour stays behind a flag with an instant fallback (?engine=classic, ?camera=linear).
- One dev server only: if http://localhost:3000 is already up, reuse it; if not, start it once with `npm run dev`. Run `npm run build` only at the end of a phase.
- Run headless browser checks one at a time; parallel software-GL browsers starve each other and cause false failures.
- After every package, run the verify-site skill (or /verify). Fix the cause of a failure; never loosen a threshold or skip a check to make it pass.
- Report honestly: what changed (file: what), each check with its result and numbers, and a plain list of what was not verified.
- Ask me before: installing anything, deleting files, changing a default, pushing to git, or any decision HANDOFF marks as the owner's.
- Never invent facts, numbers, quotes or personal details about me. Never write the "what I'm looking for next" line. Never open a .env file.

## At the end of the session:
Add an entry to the top of docs/handoff/PROGRESS.md using its template, ending with the exact next step. Then give me a short summary: what is done, what is verified, what is not, and what you need from me.
```

---

## Prompt 2: resume (every later session)

```text
Resume work on my portfolio in this workspace.

1. Read GEMINI.md, then the newest entry in docs/handoff/PROGRESS.md, then the HANDOFF.md sections that entry's "Next step" points to. Re-read the skills in .agents/skills/ that the next step needs (stage-engine for anything in components/stage/, portfolio-voice for any copy, verify-site before any commit).
2. Run `git status` and `git log --oneline -5`. Check that they match the newest PROGRESS.md entry. If they don't, stop and tell me what differs before doing anything else.
3. Check whether the dev server on http://localhost:3000 is up. Reuse it if so; start it once with `npm run dev` if not.
4. Tell me in a few lines: where we are, the next step, the files it touches, and how you will verify it. Then carry on with it unless it needs a decision from me (installs, deletions, changing a default, pushing, or anything HANDOFF marks as the owner's).
5. Work the same way as before: blueprint first for a new phase, file ownership, flags with fallbacks, the verify gate before every commit, honest reports. Commit locally; do not push.
6. Before you stop, add a PROGRESS.md entry (newest at the top, using the template) with the exact next step, and give me a short summary of done, verified, not verified, and what you need from me.
```

---

## Prompt 3: start a new phase (when PROGRESS.md says the previous phase is complete)

```text
Phase <N> starts now. Do not write code yet.

1. Read GEMINI.md, the newest PROGRESS.md entry, HANDOFF.md section 7 (method) and section 8 (Phase <N>), and the sections of docs/REVAMP_PROPOSALS_V2.md it cites.
2. Read the code Phase <N> will touch, and the real three.js and Next.js docs in node_modules for any API you plan to use.
3. Write docs/research/phase<N>-blueprint.md in the same format as docs/research/phase2-blueprint.md:
   - What the code allows: findings from reading it, with file paths, that change the plan.
   - Decisions, each with its reason and the alternatives rejected.
   - Contracts: exact TypeScript signatures shared between packages.
   - Work packages: for each, the exact files created or edited (no file in two packages), what to do, and acceptance tests with numbers.
   - Merge order, flags and fallbacks, risks.
   - What is blocked on me (photos, audio, text, decisions). Do not plan around invented substitutes for my assets.
4. Show me the blueprint summary and the questions only I can answer. Wait for my approval before building.
```

---

## Prompt 4: build one package

```text
Run the /build-package workflow for package <P#> of docs/research/phase<N>-blueprint.md.
Edit or create only the files that package lists. If a seam it needs is missing, stop and report it instead of editing another package's files.
Verify its acceptance tests in a headless browser, then run /verify. Do not commit. Report: files changed, results with numbers, anything not verified.
```

---

## Prompt 5: verify and commit

```text
Run /verify on the current changes. If everything passes, commit only the files of package <P#> (git add <paths>) with a short plain message like "Phase <N> <P#>: <what it does>". Do not push. Then add a PROGRESS.md entry.
If anything fails, fix the cause with the smallest edit and re-run the whole gate. Do not loosen thresholds.
```

---

## Prompt 6: visual audit (a cheaper model, such as Gemini 4 Hydrogen, is fine)

```text
Read-only visual audit of http://localhost:3000. Do not edit any project file.
Pages: <list the pages this phase changed>. Widths: 1440, 390 and 320 px. Also check with ?engine=classic and ?engine=sim where the stage is visible.
For each page and width, report: horizontal overflow, overlapping or clipped text, contrast below 4.5:1, missing focus rings when tabbing, console errors, hydration warnings, broken images, and anything that looks unfinished.
Ignore the Next.js dev badge (the "N" bottom-left) and the custom cursor ring.
Save screenshots to a scratch folder outside the repo and list them. Rank issues by severity, with the screenshot that shows each one.
```

---

## Prompt 7: when something seems wrong

```text
Stop building. Something is wrong: <describe what you see>.
Debug it properly: reproduce it first, state your hypothesis, check it against the code and a headless browser, and find the root cause before changing anything. Check the stage invariants in HANDOFF section 5 and the pitfalls in section 11. If a recent change caused it, show me the diff that did. Propose the smallest fix, then wait for my go-ahead.
```
