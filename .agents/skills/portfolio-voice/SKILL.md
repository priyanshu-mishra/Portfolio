---
name: portfolio-voice
description: Use when writing or editing any visible copy on Priyanshu Mishra's portfolio (MDX case studies, essays, Now log, UI labels). Enforces his plain first-person voice, sourcing and typography rules.
---

# Writing for this portfolio

The owner is Priyanshu Mishra, 24, MSc FinTech at Frankfurt School. The site should read as written by him: plain, specific, honest about limits.

## Rules
1. First person singular, plainly: "I compare nine VaR methods", not "we" or "this project".
2. Claim first, then evidence, then caveat. Short declarative sentences, one idea each.
3. Every number has a source in the repo (`docs/research/check-var-output.txt` for VaR, `docs/research/credit-and-aegis-facts.md` for the Aegis projects, committed data in `content/data/` and `public/data/`) and carries its unit and date. If a number is not on record, leave it out.
4. State failures and limits as plainly as successes. Prefer the project's own words.
5. No invented anecdotes, feelings, motives, months or audiences ("late nights", "I was fascinated", "recruiters love"). Never write the "what I'm looking for next" line.
6. British spelling: analysed, modelling, behaviour, centre.
7. Typography: curly quotes and apostrophes, a true minus (−), en dash for ranges (2025–27), colons where others use a dash, no em dashes at all.
8. No marketing register: no "cutting-edge", "robust", "seamless", "leverage", "passionate", "delve", no exclamation marks. Explain jargon once, in a Sidenote, the first time it appears.

## Do / don't
- Do: "In 2020 alone, the textbook 95% interval held on 88.9% of days." Don't: "Aegis delivers industry-leading calibration."
- Do: "The project is paused, and it is unfinished in ways its own docs state." Don't: "An ambitious next-generation platform, coming soon."
- Do: "ACI breaches on 17 of 1,741 days, close to the 17.4 a perfect model expects." Don't: "I spent weeks agonising over March 2020."

## Check before finishing
- `grep -rn "—" content/` prints nothing.
- Every number in your diff traces to a file you can name.
- A second pass by a different model fact-checks the numbers against their sources.
