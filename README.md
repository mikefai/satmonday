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

Requires Node.js 22 or newer.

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

## Running a classroom session

Use **Projector** to enlarge the question and timer for a group. Use **Teacher**
to open the current item's teaching ladder; keep that panel closed when students
are working at their own devices. The print dialog offers three modes:

- **Student copy** — questions and answer space, with no keys or teaching notes.
- **Teacher packet** — questions with keys marked and the full teaching ladder.
- **Answer key** — a one-page landscape grid for fast grading.

The app needs an internet connection on first load for three pinned CDNs: KaTeX
for math rendering, Google Fonts, and Desmos for the Math calculator. All exam
state stays in this browser's `localStorage`; nothing is uploaded. `localStorage`
is per-origin: a preview URL and a production URL do not share attempts. Pin one
URL for a class and keep using it. If a reload
interrupts an attempt, the welcome screen offers a **Resume** button naming the
module, question, and time remaining. Completing an attempt adds a local history
row; history and the current attempt can be cleared from the UI.

Item parameters are authored estimates, not values calibrated from real
administrations. Every score is a nonofficial, uncalibrated heuristic and is not
a College Board score prediction. The routing cut and score anchors were derived
from a Monte-Carlo simulation over this bank, not from published College Board
policy.
