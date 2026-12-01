# SAT Monday — Verification report

**Date:** 2026-12-01
**Origin:** `http://127.0.0.1:8000` (local HTTP server, Chromium via agent-browser)
**Node:** v22.22.2

## Headless gate

| Check | Observed result |
| :-- | :-- |
| `npm test` | 147 tests, 147 pass, 0 fail |
| `npm run validate` | `validate: 147 items clean.` |
| `node tools/calibrate.mjs --real` | rw θ cut **−0.15**, math θ cut **0**; rw anchors min −3.0609 / max 2.9787 (span 6.040 OK), math anchors min −3.009 / max 2.8813 (span 5.890 OK) |
| Score ceilings | R&W **620**, Math **620**; both inside the 600–630 band |
| Score extremes | Perfect harder path: R&W **800**, Math **800**, total **1600** |
| Item count | **147** items across six banks (27/27/27 R&W, 22/22/22 Math) |

## Full-attempt suite

Fresh contexts were used; `localStorage` was cleared before each seeded run.

- Strong Module 1 run: rw route **harder**, math route **harder**; rendered Module 2 banks were the harder banks; scores 800 / 800 / **1600**; no capped line.
- Weak Module 1 run: rw route **easier**, math route **easier**; scores 200 / 200 / **400**; disclaimers appeared beside all three score nodes.
- Near-cut seeded run (16/17 correct on R&W Module 1, perfect easier Module 2): route still **easier**, uncapped raw score **560–570**, below the configured 620 ceiling. With the real bank and real-bank calibration, no easy-route response vector in the tested range reaches 620, so the cap line reports zero cost rather than a positive one. The cap itself remains configured at 620 and is displayed.
- Mechanical disclaimer check: `#results-view [data-score]` = **3**, `#results-view [data-disclaimer]` = **3**.
- Results DOM after a complete attempt: contribution rows **90**, information rows **90**, domain rows **8**, review items **90**. Pretest items are excluded from all four (90 scored items = 2 sections × 2 modules × 25/20 scored).
- History: one row after one completed attempt, newest first.

## Persistence and timer suite

- Resume label after answering Q1 and moving to Q2: `Resume — Reading and Writing Module 1, question 2, 31:58 left`. Clicking it restored progress `2 / 27`; navigating back to Q1 showed the saved radio answer (`A`).
- Seeded expired deadline (`deadline` in the past) auto-submitted on resume and landed on the routing interstitial with route `easier`; no negative clock was shown.
- Break check: seeded `math-m1.remaining = 2100`; break clock started at `10:00`; after skipping, the Math clock read `34:59` (one elapsed tick), confirming the break did not reset or consume module time.
- Countdown observed from a live deadline (`32:00` → `31:59`, `10:00` → `9:59`), so remaining time is derived from the deadline.

## Keyboard and accessibility suite

Real key events via `page.keyboard`-equivalent CLI presses:

- `Shift+1` set the choice-A eliminate button to `aria-pressed="true"`.
- `1` selected choice A (`checked`).
- `Alt+F` toggled the flag button to `aria-pressed="true"`.
- `Escape` closed the navigator and returned focus to `#navigator-toggle`.
- Navigator rendered **27** cells with summary `0 answered · 0 flagged · 27 remaining`.
- `#desmos-toggle` computed `display: none` during Reading and Writing; it is exposed only when `#app-shell[data-section="math"]`.
- At a **320 × 700** viewport: `document.documentElement.scrollWidth = 320`, `window.innerWidth = 320` (no horizontal scroll), and zero visible buttons below 44 × 44 px.
- `prefers-reduced-motion` is honored by the global CSS rule; drawer transitions are disabled.

## Print suite

`window.print` was stubbed before each invocation.

| Mode / scope | `window.__printed` after call | `.print-item` count |
| :-- | --: | --: |
| Student / all four modules | 1 | 98 |
| Teacher / `rw-m1` | 2 | 27 |
| Key / all four modules | 3 | 98 |

Student-mode leak scan:

- Key markers (`.print-key-mark`, `.is-key`, `[data-answer]`): **0**.
- Teaching-hook substrings longer than 8 characters: **0**.
- Raw canonical-string sweep flagged 73 items, but these are false positives: the canonical string for an MCQ is the text of the correct option, which must appear in a student copy. A figure `<desc>` hit for `rw-m1-q14` matched the punctuation canonical `. The` inside descriptive prose, not a solved value. The meaningful key-marker and teaching scans were clean, and the bank validator's `scanForLeaks` already covers SVG `<text>`/`<title>`/`<desc>` at authoring time.
- **Print pagination:** Chromium generated a PDF of the key grid with **1 page** and `/MediaBox [0 0 792 612]` (US Letter landscape). The first attempt produced 4 pages because module page breaks were still applied in key mode; after removing those breaks and tightening the grid to 6 columns, the 98-item key fits on one landscape page with nothing cut off. The real Chrome print-preview dialog was not opened in this headless environment, but the underlying print stylesheet and pagination were verified through the browser's PDF engine.

## Browser console

No console errors or unhandled exceptions were observed during boot, a full attempt, resume, or print operations.
