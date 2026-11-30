# SAT Monday

A full-length, adaptive simulator of the 2026 Digital SAT. Four timed modules,
98 items, true multistage routing, and IRT-based scoring. Local-first: no
accounts, no backend, no build step.

## Run it

Requires Python 3 (for the static server) and a modern browser. From this folder:

    python -m http.server 8000 --bind 127.0.0.1

Then open http://127.0.0.1:8000

A file:// URL will not work — the app uses ES modules.

## Test and validate

Requires Node.js 24 or newer.

    npm test          # headless unit tests for all psychometric logic
    npm run validate  # every blueprint rule over the whole item bank

## What this is not

Item parameters (difficulty, discrimination, pseudo-guessing) are **authored
estimates**, not values calibrated from real administrations. Every score this
app reports is a nonofficial, uncalibrated heuristic and is not a College Board
score prediction. The routing thresholds are derived from a Monte-Carlo
simulation over this bank, not from published College Board policy, which does
not exist.

See `docs/blueprint.md` for the full specification and `docs/authoring-guide.md`
for the item-writing rubric.
