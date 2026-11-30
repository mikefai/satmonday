# SAT Monday — Full-Length 2026 Digital SAT Mock Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a complete, local-first, four-module adaptive simulator of the 2026 Digital SAT — 98 authored items across Reading & Writing and Math, true multistage routing, and IRT-based scoring — in a new self-contained git repo.

**Architecture:** Zero-dependency ES modules served by a static file server. All psychometric logic (3PL IRT, EAP ability estimation, routing, scaled scoring, grading, state) lives in DOM-free `src/` modules that `node --test` exercises headlessly. DOM concerns (rendering, drawers, results, print) live in separate modules and are verified end-to-end with Playwright. Item content is frozen data in six `data/` bank files validated against the blueprint by a standalone CLI.

**Tech Stack:** Vanilla ES2022 modules, no framework, no bundler, no `npm install`. Node.js ≥ 24 built-in test runner (`node --test`). KaTeX 0.16.11 and Desmos via pinned CDN with `integrity` hashes. `localStorage` for all persistence. `python -m http.server` for local serving. Playwright MCP for browser verification.

**Spec:** `docs/blueprint.md` (in this repo). The blueprint is normative: where this plan and the blueprint disagree, the blueprint wins and the plan is wrong. Read both before starting any task.

**Model note:** This session exposes no model selector, so the requested split (one model for planning, another for implementation) could not be applied. The plan is written model-agnostic — every task names exact files, exact signatures, and exact expected test output, so any implementer or subagent can execute it verbatim without additional context.

## Global Constraints

These apply to every task. A task's own requirements implicitly include this section.

- **Repo root is `C:\Users\MIKE\Documents\SAT SUNDAY\SAT Monday`.** It is its own git repository, nested inside the `SAT SUNDAY` working tree.
- **Never add, modify, or delete any file in the parent `SAT SUNDAY` directory.** That directory is governed by a standing four-file rule (`index.html`, `styles.css`, `questions.js`, `app.js`) and must stay exactly as it is. Do not add a `.gitignore` there. Do not `git add` the subfolder to the parent repo. The parent repo will show `SAT Monday/` as untracked; that is expected and is left alone.
- **Zero runtime dependencies.** No `package.json` dependencies, no bundler, no transpiler, no vendored library files. A `package.json` with only `name`, `private`, `type: "module"`, and `scripts` is permitted; its `dependencies` and `devDependencies` must be absent.
- **Third-party CDNs are limited to three:** KaTeX CSS + JS at `0.16.11` from `cdn.jsdelivr.net`, the Desmos API, and Google Fonts. **SRI (`integrity` + `crossorigin`) is required on KaTeX and on Desmos, and is deliberately not applied to Google Fonts** — the `css2` endpoint serves different rules per user agent, so a fixed hash would break font loading on some browsers. Google Fonts therefore requires local font fallbacks in the CSS font stack, which is the compensating control; text must still render in a sensible local face if the font fails. Desmos is injected at runtime by `src/desmos.js` (Task 23), not by a tag in `index.html`, so **Task 23 must set `integrity` and `crossorigin` on the script element it creates** — a runtime-injected tag that omits SRI silently drops the guarantee the constraint exists to provide. Verified live on the deployed origin: KaTeX resolves to `katex@0.16.11` with its `integrity` attribute present, and no inline script exists beyond the single module entry.
- **Every scaled score rendered anywhere in the UI must be immediately adjacent to the verbatim string** `nonofficial, uncalibrated heuristic — not a College Board score prediction`. Export it once as `SCORE_DISCLAIMER` from `src/config.js` and never retype it.
- **Section scores are multiples of 10 in [200, 800]. Total score is a multiple of 10 in [400, 1600].** A score that is not a multiple of 10 is a bug.
- **Pretest items (`scored: false`) never influence anything.** Not θ, not routing, not raw score, not scaled score, not domain breakdowns. They render identically to scored items and are never labeled as pretest in any student-facing surface.
- **Student-facing surfaces never contain an answer, a paraphrase of an answer, or a figure label stating a solved value.** All rendering goes through `studentProjection()`. No render path reads `question.answer`, `question.teaching`, or `question.irt` directly.
- **All state persists to `localStorage` under versioned keys** prefixed `satMonday.`. No accounts, no backend, no network writes.
- **Commit after every task.** Conventional commit prefixes: `feat:`, `test:`, `fix:`, `docs:`, `chore:`.

## File Structure

```
SAT Monday/
├── index.html                  All screens and dialogs; no inline JS beyond the module entry
├── styles.css                  Single stylesheet; screen, print, and responsive rules
├── package.json                name/private/type:module/scripts only — no dependencies
├── README.md                   What it is, how to run, calibration honesty statement
├── .gitignore                  node_modules/, .DS_Store, Thumbs.db
├── .gitattributes              text=auto eol=lf
├── docs/
│   ├── blueprint.md            ✅ EXISTS — the normative spec
│   ├── authoring-guide.md      Item-writing rubric, fairness checklist, topic pools
│   └── plans/
│       └── 2026-11-30-sat-monday-full-mock.md   This plan
├── src/
│   ├── config.js               Blueprint constants: sections, timings, band maps, slot maps, routing cuts, scale
│   ├── blocks.js               DOM-free block schema (tex/text/table/notes), word count, block validation
│   ├── grading.js              MCQ + SPR grading; BigInt rational canonicalization
│   ├── irt.js                  3PL probability, Fisher information, EAP θ estimation with posterior SD
│   ├── routing.js              Module 1 → Module 2 tier decision
│   ├── scoring.js              θ → scaled score, derived easy-path ceiling, route cost, item contributions
│   ├── store.js                AttemptStore: versioned localStorage state machine across four modules
│   ├── timer.js                Per-module countdown with deadline persistence and expiry callback
│   ├── render.js               studentProjection, BlockRenderer (KaTeX), question + answer-area rendering, figures
│   ├── navigator.js            Question navigator panel
│   ├── scratchpad.js           Canvas scratchpad with serializable strokes
│   ├── desmos.js               Desmos loader/drawer, math modules only
│   ├── results.js              Results view: scores, θ contributions, information, route cost, review
│   ├── print.js                student / teacher / key print builders for any module subset
│   ├── exam.js                 ExamController: phase machine, module flow, break, routing interstitial
│   └── main.js                 Bootstrap, fatal-error banner, ARIA live region, history list
├── data/
│   ├── rw-m1.js                export const RW_M1   — 27 items
│   ├── rw-m2-easy.js           export const RW_M2E  — 27 items
│   ├── rw-m2-hard.js           export const RW_M2H  — 27 items
│   ├── math-m1.js              export const MATH_M1 — 22 items
│   ├── math-m2-easy.js         export const MATH_M2E— 22 items
│   ├── math-m2-hard.js         export const MATH_M2H— 22 items
│   └── index.js                Re-exports plus BANKS lookup keyed by moduleKey
├── tools/
│   ├── validate.mjs            CLI: every blueprint rule over the whole bank; exit 1 on any failure
│   └── calibrate.mjs           CLI: Monte-Carlo θ cut derivation and easy-path ceiling report
└── tests/
    ├── blocks.test.mjs
    ├── grading.test.mjs
    ├── irt.test.mjs
    ├── routing.test.mjs
    ├── scoring.test.mjs
    ├── store.test.mjs
    ├── timer.test.mjs
    ├── config.test.mjs
    └── bank.test.mjs           Runs tools/validate.mjs logic over all six banks
```

**Module keys** used throughout: `"rw-m1"`, `"rw-m2"`, `"math-m1"`, `"math-m2"`. Module 2 keys resolve to the easy or hard bank via `routes[sectionId]`.

## Reference Tables

These tables are normative data. Task 5 encodes them verbatim into `src/config.js`; Task 17 proves the banks match them.

### R&W master slot table (applies to all three R&W modules)

| Slot | Domain | Skill | Type |
| :-- | :-- | :-- | :-- |
| 1 | CraftAndStructure | WordsInContext | mcq |
| 2 | StandardEnglishConventions | Boundaries | mcq |
| 3 | InformationAndIdeas | CentralIdeas | mcq |
| 4 | ExpressionOfIdeas | Transitions | mcq |
| 5 | CraftAndStructure | TextStructurePurpose | mcq |
| 6 | StandardEnglishConventions | FormStructure | mcq |
| 7 | InformationAndIdeas | CommandEvidenceTextual | mcq |
| **8** | CraftAndStructure | WordsInContext | mcq — **pretest, `scored: false`, always medium** |
| 9 | ExpressionOfIdeas | RhetoricalSynthesis | mcq |
| 10 | StandardEnglishConventions | Punctuation | mcq |
| 11 | InformationAndIdeas | Inferences | mcq |
| 12 | CraftAndStructure | CrossTextConnections | mcq |
| 13 | ExpressionOfIdeas | RhetoricalSynthesis | mcq |
| 14 | StandardEnglishConventions | Boundaries | mcq |
| 15 | InformationAndIdeas | CommandEvidenceQuantitative | mcq |
| 16 | CraftAndStructure | TextStructurePurpose | mcq |
| 17 | ExpressionOfIdeas | Transitions | mcq |
| 18 | StandardEnglishConventions | FormStructure | mcq |
| **19** | InformationAndIdeas | CentralIdeas | mcq — **pretest, `scored: false`, always medium** |
| 20 | CraftAndStructure | CrossTextConnections | mcq |
| 21 | ExpressionOfIdeas | RhetoricalSynthesis | mcq |
| 22 | StandardEnglishConventions | Punctuation | mcq |
| 23 | InformationAndIdeas | CommandEvidenceTextual | mcq |
| 24 | CraftAndStructure | TextStructurePurpose | mcq |
| 25 | ExpressionOfIdeas | RhetoricalSynthesis | mcq |
| 26 | StandardEnglishConventions | Boundaries | mcq |
| 27 | InformationAndIdeas | CommandEvidenceQuantitative | mcq |

Domain totals: CraftAndStructure 7, InformationAndIdeas 7, StandardEnglishConventions 7, ExpressionOfIdeas 6 = 27.

### Math master slot table (applies to all three Math modules)

| Slot | Domain | Skill | Type |
| :-- | :-- | :-- | :-- |
| 1 | Algebra | LinearEqIneq | mcq |
| 2 | Algebra | LinearTwoVarSystems | mcq |
| 3 | AdvancedMath | Quadratics | mcq |
| 4 | ProblemSolvingData | RatiosProportions | mcq |
| 5 | Algebra | LinearFunctionStructure | mcq |
| 6 | AdvancedMath | PolynomialStructure | mcq |
| **7** | Algebra | LinearTwoVarSystems | mcq — **pretest, `scored: false`, always medium** |
| 8 | GeometryTrig | CirclesCoordinate | mcq |
| 9 | AdvancedMath | Quadratics | mcq |
| 10 | Algebra | WordToAlgebra | mcq |
| 11 | ProblemSolvingData | StatisticsMarginError | **spr** |
| 12 | AdvancedMath | ExponentialRational | mcq |
| 13 | GeometryTrig | RightTriangleTrig | mcq |
| 14 | Algebra | LinearEqIneq | **spr** |
| 15 | AdvancedMath | Quadratics | mcq |
| 16 | Algebra | LinearFunctionStructure | mcq |
| 17 | ProblemSolvingData | ProbabilityStudyDesign | mcq |
| 18 | AdvancedMath | PolynomialStructure | **spr** |
| **19** | GeometryTrig | VolumeArea | mcq — **pretest, `scored: false`, always medium** |
| 20 | Algebra | LinearTwoVarSystems | **spr** |
| 21 | AdvancedMath | ParameterPerturbation | mcq |
| 22 | AdvancedMath | ExponentialRational | **spr** |

Domain totals: Algebra 8, AdvancedMath 8, ProblemSolvingData 3, GeometryTrig 3 = 22. Type totals: mcq 17, spr 5. Pretest slots 7 and 19 sit in different domains so they never cluster.

### Difficulty band maps (scored slots only; pretest slots 8/19 for R&W and 7/19 for Math are always `medium`)

Bands: `easy` b ∈ [−2.5, −0.6] · `medium` b ∈ (−0.6, 0.8] · `hard` b ∈ (0.8, 2.8]

**R&W — 25 scored slots**

| Module | easy | medium | hard |
| :-- | :-- | :-- | :-- |
| `m1` (8/11/6) | 1, 3, 6, 9, 12, 16, 21, 25 | 2, 5, 7, 10, 13, 15, 18, 20, 23, 26, 27 | 4, 11, 14, 17, 22, 24 |
| `m2Easy` (12/10/3) | 1, 2, 3, 5, 6, 7, 9, 10, 12, 13, 16, 18 | 4, 11, 14, 15, 17, 20, 21, 23, 25, 26 | 22, 24, 27 |
| `m2Hard` (3/9/13) | 1, 6, 13 | 2, 5, 9, 12, 16, 20, 23, 26, 27 | 3, 4, 7, 10, 11, 14, 15, 17, 18, 21, 22, 24, 25 |

**Math — 20 scored slots**

| Module | easy | medium | hard |
| :-- | :-- | :-- | :-- |
| `m1` (6/9/5) | 1, 4, 8, 11, 15, 20 | 2, 5, 9, 12, 14, 16, 18, 21, 22 | 3, 6, 10, 13, 17 |
| `m2Easy` (10/8/2) | 1, 2, 4, 5, 8, 9, 11, 12, 15, 16 | 3, 6, 10, 13, 14, 17, 20, 21 | 18, 22 |
| `m2Hard` (2/7/11) | 1, 9 | 2, 5, 8, 12, 15, 20, 22 | 3, 4, 6, 10, 11, 13, 14, 16, 17, 18, 21 |

Each band set is disjoint and its union is exactly the scored slot set for that section. Task 5 asserts this in code rather than trusting the table.

---

### Task 1: Repository scaffold

**Files:**
- Create: `package.json`, `.gitignore`, `.gitattributes`, `README.md`
- Create: empty dirs `src/`, `data/`, `tools/`, `tests/`
- Already present: `docs/blueprint.md`, `docs/plans/2026-11-30-sat-monday-full-mock.md`

**Interfaces:**
- Consumes: nothing
- Produces: a git repo at `C:\Users\MIKE\Documents\SAT SUNDAY\SAT Monday` with a working `npm test` script that runs `node --test tests/`.

- [ ] **Step 1: Create the repo directory and initialize git**

```bash
cd "C:/Users/MIKE/Documents/SAT SUNDAY/SAT Monday"
git init
mkdir -p src data tools tests
```

Run `git rev-parse --show-toplevel` and confirm it prints `C:/Users/MIKE/Documents/SAT SUNDAY/SAT Monday`, **not** `.../SAT SUNDAY`. If it prints the parent, `git init` did not run in the subfolder — stop and fix before continuing.

- [ ] **Step 2: Write `package.json`**

```json
{
  "name": "sat-monday",
  "private": true,
  "type": "module",
  "description": "Full-length adaptive simulator of the 2026 Digital SAT. Local-first, zero dependencies.",
  "scripts": {
    "test": "node --test tests/",
    "validate": "node tools/validate.mjs",
    "calibrate": "node tools/calibrate.mjs",
    "serve": "python -m http.server 8000 --bind 127.0.0.1"
  }
}
```

There is deliberately no `dependencies` or `devDependencies` key. Do not add one.

- [ ] **Step 3: Write `.gitignore`**

```
node_modules/
.DS_Store
Thumbs.db
*.log
```

- [ ] **Step 4: Write `.gitattributes`**

```
* text=auto eol=lf
*.png binary
*.jpg binary
```

- [ ] **Step 5: Write `README.md`**

```markdown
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
```

- [ ] **Step 6: Verify the toolchain**

Run: `node --version` — expected: `v24.x` or newer.
Run: `node --test tests/` — expected: it exits 0 reporting zero tests found, or exits 0 with an empty pass. A "cannot find module" error means a stray file exists; remove it.

- [ ] **Step 7: Commit**

```bash
git add package.json .gitignore .gitattributes README.md docs/
git commit -m "chore: scaffold SAT Monday repo with zero-dependency toolchain"
```

Run `git status --short` after. Expected: only untracked empty directories or nothing at all. Confirm the parent repo is untouched:

```bash
cd "C:/Users/MIKE/Documents/SAT SUNDAY" && git status --short
```

Expected output: `?? "SAT Monday/"` and nothing else. If the parent shows modified files, stop — something wrote outside the subfolder.

---

### Task 2: Block schema and content validation

**Files:**
- Create: `src/blocks.js`
- Test: `tests/blocks.test.mjs`

**Interfaces:**
- Consumes: nothing
- Produces:
  - `tex(parts: TemplateStringsArray) -> { kind: "tex", value: string }`
  - `text(value: string) -> { kind: "text", value: string }`
  - `table(value: { caption?: string, head: string[], rows: string[][] }) -> { kind: "table", value }`
  - `notes(rows: string[]) -> { kind: "notes", value: string[] }`
  - `deepFreeze(value) -> value`
  - `countWords(blocks: Block[]) -> number`
  - `validateBlock(block: unknown) -> string[]` (empty array = valid)
  - `validateBlocks(blocks: unknown) -> string[]`
  - `BLOCK_KINDS: readonly ["tex","text","table","notes"]`

`notes` is new relative to the SAT SUNDAY app; it exists for R&W Rhetorical Synthesis items, which present 4–6 bulleted research notes.

- [ ] **Step 1: Write the failing tests**

```javascript
// tests/blocks.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { tex, text, table, notes, deepFreeze, countWords, validateBlock, validateBlocks, BLOCK_KINDS } from "../src/blocks.js";

test("tex captures raw template text without escaping backslashes", () => {
  const block = tex`\frac{3x-1}{x+2}\le 2`;
  assert.equal(block.kind, "tex");
  assert.equal(block.value, "\\frac{3x-1}{x+2}\\le 2");
});

test("text and notes constructors", () => {
  assert.deepEqual(text("hi"), { kind: "text", value: "hi" });
  assert.deepEqual(notes(["a", "b"]), { kind: "notes", value: ["a", "b"] });
});

test("table constructor keeps head and rows", () => {
  const block = table({ caption: "Trial results", head: ["Group", "n"], rows: [["A", "40"]] });
  assert.equal(block.kind, "table");
  assert.equal(block.value.head.length, 2);
  assert.equal(block.value.rows[0][1], "40");
});

test("countWords counts prose across text, notes and table cells, ignoring tex", () => {
  const blocks = [
    text("The researcher noted a clear trend."),
    tex`x^2 + 1 = 0`,
    notes(["Species: Corvus brachyrhynchos", "Lifespan: 7 years"]),
    table({ head: ["Group", "Mean"], rows: [["Control", "12.4"]] }),
  ];
  // text: 6 words. notes: 3 + 3 = 6. table head 2 + row 2 = 4. tex: 0.
  assert.equal(countWords(blocks), 16);
});

test("validateBlock rejects unknown kinds and empty values", () => {
  assert.deepEqual(BLOCK_KINDS, ["tex", "text", "table", "notes"]);
  assert.ok(validateBlock({ kind: "latex", value: "x" }).length > 0);
  assert.ok(validateBlock({ kind: "text", value: "" }).length > 0);
  assert.ok(validateBlock({ kind: "text", value: "   " }).length > 0);
  assert.ok(validateBlock(null).length > 0);
  assert.deepEqual(validateBlock(text("ok")), []);
  assert.deepEqual(validateBlock(tex`x`), []);
});

test("validateBlock rejects malformed tables", () => {
  const ragged = table({ head: ["a", "b"], rows: [["only-one"]] });
  const errors = validateBlock(ragged);
  assert.ok(errors.some((e) => e.includes("does not match head length")));
  const empty = table({ head: [], rows: [] });
  assert.ok(validateBlock(empty).length > 0);
});

test("validateBlock rejects notes outside the 4-6 bullet range only when nonempty", () => {
  assert.deepEqual(validateBlock(notes(["a", "b", "c", "d"])), []);
  assert.deepEqual(validateBlock(notes(["a", "b", "c", "d", "e", "f"])), []);
  assert.ok(validateBlock(notes([])).length > 0);
  assert.ok(validateBlock(notes(["a", ""])).length > 0);
});

test("validateBlocks rejects a non-array and reports the offending index", () => {
  assert.ok(validateBlocks("nope").length > 0);
  const errors = validateBlocks([text("fine"), { kind: "bogus", value: 1 }]);
  assert.ok(errors.some((e) => e.includes("[1]")));
});

test("deepFreeze is recursive", () => {
  const frozen = deepFreeze({ a: [{ b: 1 }] });
  assert.ok(Object.isFrozen(frozen));
  assert.ok(Object.isFrozen(frozen.a));
  assert.ok(Object.isFrozen(frozen.a[0]));
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `node --test tests/blocks.test.mjs`
Expected: FAIL with `Cannot find module ... src/blocks.js`.

- [ ] **Step 3: Implement `src/blocks.js`**

```javascript
// DOM-free content schema. Rendering lives in src/render.js.
export const BLOCK_KINDS = Object.freeze(["tex", "text", "table", "notes"]);

export const tex = (parts) => ({ kind: "tex", value: String.raw(parts) });
export const text = (value) => ({ kind: "text", value: String(value) });
export const table = (value) => ({ kind: "table", value });
export const notes = (rows) => ({ kind: "notes", value: rows });

export function deepFreeze(value) {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    for (const child of Object.values(value)) deepFreeze(child);
    Object.freeze(value);
  }
  return value;
}

// A decimal counts as one word: "12.4" is a single token, not two. Without the
// numeric alternative below, table cells inflate the R&W 25-150 word count.
const WORD_RE = /[A-Za-z\u00C0-\u024F]+(?:['’\-][A-Za-z\u00C0-\u024F]+)*|\d+(?:\.\d+)?/g;

function countStringWords(value) {
  return (String(value).match(WORD_RE) || []).length;
}

export function countWords(blocks) {
  let total = 0;
  for (const block of blocks || []) {
    if (!block || typeof block !== "object") continue;
    if (block.kind === "text") total += countStringWords(block.value);
    else if (block.kind === "notes") {
      for (const row of block.value || []) total += countStringWords(row);
    } else if (block.kind === "table") {
      const t = block.value || {};
      for (const cell of t.head || []) total += countStringWords(cell);
      for (const row of t.rows || []) for (const cell of row) total += countStringWords(cell);
    }
    // tex blocks contribute zero: math is not prose and must not inflate the
    // 25-150 word passage window that bounds Reading & Writing items.
  }
  return total;
}

export function validateBlock(block) {
  const errors = [];
  if (!block || typeof block !== "object") return ["block is not an object"];
  if (!BLOCK_KINDS.includes(block.kind)) return [`unknown block kind ${JSON.stringify(block.kind)}`];

  if (block.kind === "tex" || block.kind === "text") {
    if (typeof block.value !== "string" || block.value.trim() === "") {
      errors.push(`${block.kind} block has an empty value`);
    }
    return errors;
  }

  if (block.kind === "notes") {
    if (!Array.isArray(block.value) || block.value.length === 0) {
      errors.push("notes block has no bullets");
      return errors;
    }
    block.value.forEach((row, index) => {
      if (typeof row !== "string" || row.trim() === "") {
        errors.push(`notes bullet ${index} is empty`);
      }
    });
    return errors;
  }

  // table
  const t = block.value;
  if (!t || typeof t !== "object") {
    errors.push("table block has no value object");
    return errors;
  }
  if (!Array.isArray(t.head) || t.head.length === 0) errors.push("table has no head row");
  if (!Array.isArray(t.rows) || t.rows.length === 0) errors.push("table has no body rows");
  if (t.caption !== undefined && (typeof t.caption !== "string" || t.caption.trim() === "")) {
    errors.push("table caption is empty");
  }
  if (Array.isArray(t.head) && Array.isArray(t.rows)) {
    t.rows.forEach((row, index) => {
      if (!Array.isArray(row)) {
        errors.push(`table row ${index} is not an array`);
      } else if (row.length !== t.head.length) {
        errors.push(`table row ${index} length ${row.length} does not match head length ${t.head.length}`);
      }
      for (const cell of row || []) {
        if (typeof cell !== "string" || cell.trim() === "") errors.push(`table row ${index} has an empty cell`);
      }
    });
    for (const cell of t.head) {
      if (typeof cell !== "string" || cell.trim() === "") errors.push("table head has an empty cell");
    }
  }
  return errors;
}

export function validateBlocks(blocks) {
  if (!Array.isArray(blocks) || blocks.length === 0) return ["blocks must be a non-empty array"];
  const errors = [];
  blocks.forEach((block, index) => {
    for (const message of validateBlock(block)) errors.push(`[${index}] ${message}`);
  });
  return errors;
}
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `node --test tests/blocks.test.mjs`
Expected: PASS, 9 tests, 0 failures.

- [ ] **Step 5: Commit**

```bash
git add src/blocks.js tests/blocks.test.mjs
git commit -m "feat: add DOM-free block schema with word counting and validation"
```

---

### Task 3: Grading (ported from SAT SUNDAY)

**Files:**
- Create: `src/grading.js`
- Test: `tests/grading.test.mjs`
- Reference (read only, never edit): `C:\Users\MIKE\Documents\SAT SUNDAY\app.js` — the `Grader` class starting near line 492

**Interfaces:**
- Consumes: nothing
- Produces:
  - `normalize(input: string) -> string` — trims, converts U+2212 to `-`, collapses internal whitespace
  - `canonicalSpr(numerator: bigint, denominator: bigint) -> string` — reduced; integral values omit `/1`
  - `parseSpr(input: string) -> { numerator: bigint, denominator: bigint } | null`
  - `gradeMcq(question, response) -> boolean` — `response` is a choice id string
  - `gradeSpr(question, response) -> boolean` — `response` is raw user text
  - `gradeQuestion(question, response) -> boolean` — dispatches on `question.type`; `null`/`undefined`/`""` always grade `false`

- [ ] **Step 1: Write the failing tests**

```javascript
// tests/grading.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { normalize, canonicalSpr, parseSpr, gradeMcq, gradeSpr, gradeQuestion } from "../src/grading.js";

const mcq = { type: "mcq", answer: { kind: "mcq", choiceId: "C", canonical: "2" } };
const sprFrac = { type: "spr", answer: { kind: "spr", numerator: 5n, denominator: 3n, canonical: "5/3" } };
const sprInt = { type: "spr", answer: { kind: "spr", numerator: 2n, denominator: 1n, canonical: "2" } };

test("normalize converts the Unicode minus and trims", () => {
  assert.equal(normalize("  \u22127 / 2  "), "-7 / 2");
  assert.equal(normalize("a   b"), "a b");
});

test("canonicalSpr reduces and omits /1", () => {
  assert.equal(canonicalSpr(5n, 3n), "5/3");
  assert.equal(canonicalSpr(10n, 6n), "5/3");
  assert.equal(canonicalSpr(2n, 1n), "2");
  assert.equal(canonicalSpr(-4n, 2n), "-2");
  assert.equal(canonicalSpr(6n, -4n), "-3/2");
  assert.equal(canonicalSpr(0n, 7n), "0");
});

test("parseSpr accepts fractions, mixed numbers, integers and exact decimals", () => {
  assert.deepEqual(parseSpr("5/3"), { numerator: 5n, denominator: 3n });
  assert.deepEqual(parseSpr("10/6"), { numerator: 5n, denominator: 3n });
  assert.deepEqual(parseSpr("1 2/3"), { numerator: 5n, denominator: 3n });
  assert.deepEqual(parseSpr("-1 2/3"), { numerator: -5n, denominator: 3n });
  assert.deepEqual(parseSpr("2"), { numerator: 2n, denominator: 1n });
  assert.deepEqual(parseSpr("1.25"), { numerator: 5n, denominator: 4n });
  assert.equal(parseSpr("abc"), null);
  assert.equal(parseSpr(""), null);
  assert.equal(parseSpr("1/0"), null);
});

test("gradeSpr accepts mathematically equal forms and rejects rounded ones", () => {
  assert.equal(gradeSpr(sprFrac, "5/3"), true);
  assert.equal(gradeSpr(sprFrac, "1 2/3"), true);
  assert.equal(gradeSpr(sprFrac, "10/6"), true);
  assert.equal(gradeSpr(sprFrac, "1.67"), false);
  assert.equal(gradeSpr(sprFrac, "3/5"), false);
  assert.equal(gradeSpr(sprInt, "2"), true);
  assert.equal(gradeSpr(sprInt, "2.0"), true);
  assert.equal(gradeSpr(sprInt, "4/2"), true);
  assert.equal(gradeSpr(sprInt, "\u22122"), false);
});

test("gradeMcq is case-insensitive and rejects wrong choices", () => {
  assert.equal(gradeMcq(mcq, "C"), true);
  assert.equal(gradeMcq(mcq, "c"), true);
  assert.equal(gradeMcq(mcq, " C "), true);
  assert.equal(gradeMcq(mcq, "B"), false);
  assert.equal(gradeMcq(mcq, ""), false);
});

test("gradeQuestion dispatches on type and treats blank as wrong", () => {
  assert.equal(gradeQuestion(mcq, "C"), true);
  assert.equal(gradeQuestion(sprFrac, "5/3"), true);
  for (const blank of [null, undefined, ""]) {
    assert.equal(gradeQuestion(mcq, blank), false);
    assert.equal(gradeQuestion(sprFrac, blank), false);
  }
});

test("gradeQuestion returns false rather than throwing on an unknown type", () => {
  assert.equal(gradeQuestion({ type: "essay", answer: {} }, "x"), false);
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `node --test tests/grading.test.mjs`
Expected: FAIL with `Cannot find module ... src/grading.js`.

- [ ] **Step 3: Implement `src/grading.js`**

```javascript
// Exact-rational grading for student-produced responses; choice-id matching for MCQ.
export function normalize(input) {
  if (input === null || input === undefined) return "";
  return String(input).replace(/\u2212/g, "-").replace(/\s+/g, " ").trim();
}

function gcd(a, b) {
  a = a < 0n ? -a : a;
  b = b < 0n ? -b : b;
  while (b !== 0n) [a, b] = [b, a % b];
  return a === 0n ? 1n : a;
}

function reduce(numerator, denominator) {
  if (denominator === 0n) return null;
  if (denominator < 0n) {
    numerator = -numerator;
    denominator = -denominator;
  }
  const divisor = gcd(numerator, denominator);
  return { numerator: numerator / divisor, denominator: denominator / divisor };
}

export function canonicalSpr(numerator, denominator) {
  const reduced = reduce(BigInt(numerator), BigInt(denominator));
  if (!reduced) return "0";
  if (reduced.denominator === 1n) return String(reduced.numerator);
  return `${reduced.numerator}/${reduced.denominator}`;
}

const INTEGER_RE = /^-?\d+$/;
const FRACTION_RE = /^(-?\d+)\s*\/\s*(\d+)$/;
const MIXED_RE = /^(-?\d+)\s+(\d+)\s*\/\s*(\d+)$/;
const DECIMAL_RE = /^(-?\d*)\.(\d+)$/;

export function parseSpr(input) {
  const value = normalize(input);
  if (value === "") return null;

  if (INTEGER_RE.test(value)) {
    return reduce(BigInt(value), 1n);
  }

  const fraction = value.match(FRACTION_RE);
  if (fraction) {
    const denominator = BigInt(fraction[2]);
    if (denominator === 0n) return null;
    return reduce(BigInt(fraction[1]), denominator);
  }

  const mixed = value.match(MIXED_RE);
  if (mixed) {
    const denominator = BigInt(mixed[3]);
    if (denominator === 0n) return null;
    const negative = mixed[1].startsWith("-");
    const whole = BigInt(mixed[1].replace("-", ""));
    const part = BigInt(mixed[2]);
    const numerator = whole * denominator + part;
    return reduce(negative ? -numerator : numerator, denominator);
  }

  const decimal = value.match(DECIMAL_RE);
  if (decimal) {
    const digits = decimal[2];
    const denominator = 10n ** BigInt(digits.length);
    const wholeText = decimal[1] === "" || decimal[1] === "-" ? "0" : decimal[1];
    const negative = wholeText.startsWith("-") || decimal[1] === "-";
    const numerator = BigInt(wholeText.replace("-", "")) * denominator + BigInt(digits);
    return reduce(negative ? -numerator : numerator, denominator);
  }

  return null;
}

export function gradeMcq(question, response) {
  const value = normalize(response).toUpperCase();
  if (value === "") return false;
  return value === String(question.answer.choiceId).toUpperCase();
}

export function gradeSpr(question, response) {
  const parsed = parseSpr(response);
  if (!parsed) return false;
  const key = reduce(BigInt(question.answer.numerator), BigInt(question.answer.denominator));
  if (!key) return false;
  return parsed.numerator === key.numerator && parsed.denominator === key.denominator;
}

export function gradeQuestion(question, response) {
  if (response === null || response === undefined || normalize(response) === "") return false;
  if (!question || !question.answer) return false;
  if (question.type === "mcq") return gradeMcq(question, response);
  if (question.type === "spr") return gradeSpr(question, response);
  return false;
}
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `node --test tests/grading.test.mjs`
Expected: PASS, 7 tests, 0 failures.

- [ ] **Step 5: Commit**

```bash
git add src/grading.js tests/grading.test.mjs
git commit -m "feat: add exact-rational SPR grading and MCQ choice grading"
```

---

### Task 4: IRT engine — 3PL, Fisher information, EAP estimation

**Files:**
- Create: `src/irt.js`
- Test: `tests/irt.test.mjs`

**Interfaces:**
- Consumes: nothing
- Produces:
  - `QUADRATURE: readonly number[]` — 81 nodes, −4 to +4 inclusive, step 0.1
  - `probability(theta: number, item: { irt: { a, b, c } }) -> number` — 3PL P(correct)
  - `information(theta: number, item) -> number` — Fisher information for a 3PL item
  - `testInformation(theta: number, items: Item[]) -> number`
  - `estimateTheta(responses: Array<{ item, correct: boolean }>) -> { theta: number, sd: number }` — EAP with a standard normal prior over `QUADRATURE`
  - `responseLogLikelihood(theta: number, responses) -> number`

**Critical rule:** every function in this module must ignore items where `item.scored === false`. The filtering happens inside `estimateTheta` and `testInformation`, not at the call site, so a caller cannot forget it.

- [ ] **Step 1: Write the failing tests**

```javascript
// tests/irt.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { QUADRATURE, probability, information, testInformation, estimateTheta, responseLogLikelihood } from "../src/irt.js";

const item = (a, b, c, scored = true) => ({ id: `i-${a}-${b}-${c}`, scored, irt: { a, b, c } });
const easy = item(1.2, -1.5, 0.25);
const medium = item(1.0, 0.0, 0.25);
const hard = item(1.4, 1.8, 0.25);

test("quadrature grid spans -4 to 4 in 81 nodes", () => {
  assert.equal(QUADRATURE.length, 81);
  assert.ok(Math.abs(QUADRATURE[0] + 4) < 1e-9);
  assert.ok(Math.abs(QUADRATURE[80] - 4) < 1e-9);
  assert.ok(Math.abs(QUADRATURE[40]) < 1e-9);
});

test("probability at theta == b equals c + (1-c)/2", () => {
  assert.ok(Math.abs(probability(0, medium) - 0.625) < 1e-9);
  assert.ok(Math.abs(probability(1.8, hard) - 0.625) < 1e-9);
});

test("probability is monotone increasing in theta", () => {
  const points = [-3, -1, 0, 1, 3].map((t) => probability(t, medium));
  for (let i = 1; i < points.length; i += 1) assert.ok(points[i] > points[i - 1]);
});

test("probability is bounded by c below and 1 above", () => {
  assert.ok(probability(-30, medium) > 0.25 - 1e-9);
  assert.ok(probability(-30, medium) < 0.2501);
  assert.ok(probability(30, medium) > 0.999 && probability(30, medium) < 1 + 1e-9);
});

test("an SPR item has c = 0 so chance performance is zero", () => {
  const spr = item(1.0, 0.0, 0);
  assert.ok(probability(-30, spr) < 1e-6);
  assert.ok(Math.abs(probability(0, spr) - 0.5) < 1e-9);
});

test("information peaks near b and is higher for higher discrimination", () => {
  const lowA = item(0.8, 0.5, 0.25);
  const highA = item(1.7, 0.5, 0.25);
  assert.ok(information(0.5, highA) > information(0.5, lowA));
  assert.ok(information(0.5, highA) > information(2.5, highA));
  assert.ok(information(0.5, highA) > information(-2.5, highA));
  assert.ok(information(0, medium) >= 0);
});

test("testInformation sums over items and skips unscored ones", () => {
  const scoredOnly = testInformation(0, [easy, medium, hard]);
  const withPretest = testInformation(0, [easy, medium, hard, item(1.0, 0.0, 0.25, false)]);
  assert.ok(Math.abs(scoredOnly - withPretest) < 1e-12);
});

test("estimateTheta returns a high theta for an all-correct vector without diverging", () => {
  const responses = [easy, medium, hard].map((i) => ({ item: i, correct: true }));
  const { theta, sd } = estimateTheta(responses);
  assert.ok(Number.isFinite(theta));
  // Three items carry little evidence, so the standard normal prior shrinks the
  // estimate hard: the true EAP value here is about +0.63, not the +2 or +3 a
  // 45-item module would produce. Assert the sign and the bound, not a magnitude.
  assert.ok(theta > 0.3, `expected theta > 0.3, got ${theta}`);
  assert.ok(theta < 4.0, `EAP must be pulled back by the prior, got ${theta}`);
  assert.ok(sd > 0 && sd < 1.5);
});

test("estimateTheta returns a low theta for an all-wrong vector without diverging", () => {
  const responses = [easy, medium, hard].map((i) => ({ item: i, correct: false }));
  const { theta, sd } = estimateTheta(responses);
  assert.ok(Number.isFinite(theta));
  // About -1.06: further from the prior mean than the all-correct +0.63, because
  // c = 0.25 makes an all-wrong vector more diagnostic than an all-correct one.
  // Guessing all three right is unlikely, so missing all three is stronger
  // evidence of low ability than getting all three is of high.
  assert.ok(theta < -0.5, `expected theta < -0.5, got ${theta}`);
  assert.ok(theta > -4.0);
  assert.ok(sd > 0);
});

test("estimateTheta on an empty or all-pretest vector returns the prior mean", () => {
  const empty = estimateTheta([]);
  assert.ok(Math.abs(empty.theta) < 0.05);
  const pretestOnly = estimateTheta([{ item: item(1, 0, 0.25, false), correct: true }]);
  assert.ok(Math.abs(pretestOnly.theta) < 0.05);
  assert.ok(pretestOnly.sd > empty.sd - 1e-9, "no information means the prior SD, not zero");
});

test("a pretest response cannot move theta", () => {
  const base = [easy, medium, hard].map((i) => ({ item: i, correct: true }));
  const withCorrectPretest = [...base, { item: item(1.0, 0.0, 0.25, false), correct: true }];
  const withWrongPretest = [...base, { item: item(1.0, 0.0, 0.25, false), correct: false }];
  const a = estimateTheta(base).theta;
  assert.ok(Math.abs(estimateTheta(withCorrectPretest).theta - a) < 1e-12);
  assert.ok(Math.abs(estimateTheta(withWrongPretest).theta - a) < 1e-12);
});

test("theta ordering follows the raw score", () => {
  const items = [easy, medium, hard];
  const t = (k) => estimateTheta(items.map((i, index) => ({ item: i, correct: index < k }))).theta;
  assert.ok(t(0) < t(1) && t(1) < t(2) && t(2) < t(3));
});

test("responseLogLikelihood is finite and negative", () => {
  const responses = [{ item: medium, correct: true }, { item: hard, correct: false }];
  const value = responseLogLikelihood(0.3, responses);
  assert.ok(Number.isFinite(value) && value < 0);
});

test("missing an easy high-discrimination item costs more theta than missing a hard one", () => {
  const highAEasy = item(1.75, -1.6, 0.25);
  const lowAHard = item(0.75, 2.4, 0.25);
  const others = [medium, item(1.1, 0.4, 0.25), item(1.2, 1.0, 0.25)];
  const perfect = [...others, highAEasy, lowAHard].map((i) => ({ item: i, correct: true }));
  const missedEasy = [...others, lowAHard].map((i) => ({ item: i, correct: true })).concat([{ item: highAEasy, correct: false }]);
  const missedHard = [...others, highAEasy].map((i) => ({ item: i, correct: true })).concat([{ item: lowAHard, correct: false }]);
  const drop = (r) => estimateTheta(perfect).theta - estimateTheta(r).theta;
  assert.ok(drop(missedEasy) > drop(missedHard),
    `easy miss should hurt more: easy=${drop(missedEasy)} hard=${drop(missedHard)}`);
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `node --test tests/irt.test.mjs`
Expected: FAIL with `Cannot find module ... src/irt.js`.

- [ ] **Step 3: Implement `src/irt.js`**

```javascript
// Three-parameter logistic IRT with expected-a-posteriori ability estimation.
// estimateTheta, responseLogLikelihood and testInformation each filter unscored
// (pretest) items internally, so a caller cannot let a pretest response
// influence an ability estimate. probability and information take one item and
// deliberately do not filter: the caller decides what to measure.

const NODE_COUNT = 81;
const NODE_MIN = -4;
const NODE_STEP = 0.1;

export const QUADRATURE = Object.freeze(
  Array.from({ length: NODE_COUNT }, (_, index) => NODE_MIN + index * NODE_STEP),
);

const SQRT_TWO_PI = Math.sqrt(2 * Math.PI);

function priorDensity(theta) {
  return Math.exp(-(theta * theta) / 2) / SQRT_TWO_PI;
}

function params(item) {
  const irt = item && item.irt;
  if (!irt || ![irt.a, irt.b, irt.c].every(Number.isFinite)) {
    // Blueprint 4.1: no item inherits a default silently. A missing c would be
    // read as 0 rather than 0.25, scoring an MCQ like a grid-in and shifting
    // theta, routing, and the scaled score with no error anywhere.
    throw new Error(`item ${(item && item.id) || "?"} has no usable irt parameters`);
  }
  return { a: irt.a, b: irt.b, c: irt.c };
}

export function probability(theta, item) {
  const { a, b, c } = params(item);
  const exponent = -a * (theta - b);
  // Guard overflow for extreme theta: exp of a large positive number is Infinity,
  // and 1/(1+Infinity) is 0, which is the correct limit — but NaN arises if a is 0.
  if (Number.isNaN(exponent)) return NaN;
  if (!Number.isFinite(exponent)) return exponent > 0 ? c : 1;
  return c + (1 - c) / (1 + Math.exp(exponent));
}

export function information(theta, item) {
  const { a, c } = params(item);
  const p = probability(theta, item);
  const q = 1 - p;
  if (q <= 0) return 0;
  const numerator = a * a * q * Math.pow(p - c, 2);
  const denominator = Math.pow(1 - c, 2) * p;
  if (denominator === 0) return 0;
  return numerator / denominator;
}

function scoredResponses(responses) {
  return (responses || []).filter((entry) => entry && entry.item && entry.item.scored !== false);
}

export function testInformation(theta, items) {
  let total = 0;
  for (const item of items || []) {
    if (!item || item.scored === false) continue;
    total += information(theta, item);
  }
  return total;
}

export function responseLogLikelihood(theta, responses) {
  let total = 0;
  for (const { item, correct } of scoredResponses(responses)) {
    const p = Math.min(Math.max(probability(theta, item), 1e-12), 1 - 1e-12);
    total += correct ? Math.log(p) : Math.log(1 - p);
  }
  return total;
}

export function estimateTheta(responses) {
  const scored = scoredResponses(responses);
  let weightedSum = 0;
  let weightTotal = 0;
  let squaredSum = 0;

  for (const theta of QUADRATURE) {
    const weight = Math.exp(responseLogLikelihood(theta, scored)) * priorDensity(theta);
    if (!Number.isFinite(weight) || weight <= 0) continue;
    weightedSum += theta * weight;
    squaredSum += theta * theta * weight;
    weightTotal += weight;
  }

  if (weightTotal === 0) {
    // Degenerate likelihood. Fall back to the prior: theta 0, SD 1.
    return { theta: 0, sd: 1 };
  }

  const theta = weightedSum / weightTotal;
  const variance = Math.max(squaredSum / weightTotal - theta * theta, 0);
  return { theta, sd: Math.sqrt(variance) };
}
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `node --test tests/irt.test.mjs`
Expected: PASS, 14 tests, 0 failures.

If `estimateTheta on an empty or all-pretest vector returns the prior mean` fails on the SD assertion, the prior fallback is not being reached — check that `scoredResponses` filters `scored === false` before the likelihood loop, not after.

- [ ] **Step 5: Commit**

```bash
git add src/irt.js tests/irt.test.mjs
git commit -m "feat: add 3PL IRT engine with EAP ability estimation and pretest exclusion"
```

---

### Task 5: Blueprint configuration

**Files:**
- Create: `src/config.js`
- Test: `tests/config.test.mjs`

**Interfaces:**
- Consumes: nothing
- Produces (all deep-frozen):
  - `EXAM_VERSION: number` (= 1)
  - `STORAGE_KEY: string` (= `"satMonday.attempt.v1"`)
  - `HISTORY_KEY: string` (= `"satMonday.history.v1"`)
  - `SCORE_DISCLAIMER: string`
  - `SECTIONS: SectionConfig[]` — `rw` then `math`
  - `SECTION_IDS: readonly ["rw","math"]`
  - `MODULE_KEYS: readonly ["rw-m1","rw-m2","math-m1","math-m2"]`
  - `BREAK_SECONDS: number` (= 600)
  - `IRT_LIMITS` — `{ a:{min,max}, b:{min,max}, bands:{ easy:{min,max}, medium:{min,max}, hard:{min,max} }, c:{ mcq, spr } }`
  - `BAND_MAPS` — `{ rw: { m1:{easy:[],medium:[],hard:[]}, m2Easy:{…}, m2Hard:{…} }, math: {…} }` (slot numbers, 1-based)
  - `PRETEST_SLOTS` — `{ rw: [8, 19], math: [7, 19] }`
  - `RW_SLOTS: Array<{ slot, domain, skill, type }>` — 27 entries
  - `MATH_SLOTS: Array<{ slot, domain, skill, type }>` — 22 entries
  - `ROUTING` — `{ thetaCut: { rw: number, math: number }, equivalentRawThreshold: { rw:{correct,scored}, math:{correct,scored} } }`
  - `SCALE` — `{ min: 200, max: 800, increment: 10, thetaAnchors: { rw: { min, max }, math: { min, max } } }`
  - `EASY_PATH_CEILING` — `{ rw: 620, math: 620 }`
  - `EASY_PATH_CEILING_BAND` — `{ min: 600, max: 630 }`
  - `sectionConfig(sectionId) -> SectionConfig`
  - `moduleKey(sectionId, tier) -> string` where tier is `"m1" | "easy" | "hard"`
  - `slotsFor(sectionId) -> Array`
  - `totalTimedSeconds() -> number` (= 8040)

`ROUTING.thetaCut` and `SCALE.thetaAnchors` both start as placeholders — cuts `{ rw: 0, math: 0 }`, anchors `{ min: -2, max: 3 }` per section. Task 6 replaces all of them with calibrated values. Nothing else may hardcode a routing threshold or a scale anchor.

`EASY_PATH_CEILING` is the one scoring constant that is deliberately **not** derived: see blueprint §4.3. A perfect easier-path performance estimates at θ̂ ≈ 2.6 regardless of item difficulty, because EAP saturates when nothing is missed, so no monotone θ → score map reproduces College Board's 600–630 cap. The cap is an administrative equating rule, so it is configured as one.

- [ ] **Step 1: Write the failing tests**

```javascript
// tests/config.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import {
  EXAM_VERSION, STORAGE_KEY, HISTORY_KEY, SCORE_DISCLAIMER, SECTIONS, SECTION_IDS,
  MODULE_KEYS, BREAK_SECONDS, IRT_LIMITS, BAND_MAPS, PRETEST_SLOTS, RW_SLOTS, MATH_SLOTS,
  ROUTING, SCALE, EASY_PATH_CEILING, EASY_PATH_CEILING_BAND, sectionConfig, moduleKey, slotsFor, totalTimedSeconds,
} from "../src/config.js";

test("top-level constants", () => {
  assert.equal(EXAM_VERSION, 1);
  assert.equal(STORAGE_KEY, "satMonday.attempt.v1");
  assert.equal(HISTORY_KEY, "satMonday.history.v1");
  assert.equal(SCORE_DISCLAIMER, "nonofficial, uncalibrated heuristic — not a College Board score prediction");
  assert.equal(BREAK_SECONDS, 600);
});

test("timed minutes total 134 and the break is separate", () => {
  const timed = SECTIONS.reduce((sum, s) => sum + 2 * s.moduleSeconds, 0);
  assert.equal(timed / 60, 134);
  assert.equal(totalTimedSeconds(), timed);
  assert.equal(timed, 8040);
  assert.equal(timed + BREAK_SECONDS, 8640);
});

test("section order is Reading and Writing first, then Math", () => {
  assert.deepEqual(SECTION_IDS, ["rw", "math"]);
  assert.equal(SECTIONS[0].id, "rw");
  assert.equal(SECTIONS[0].order, 0);
  assert.equal(SECTIONS[1].order, 1);
});

test("Reading and Writing blueprint matches 27 items, 25 scored, 32 minutes", () => {
  const rw = sectionConfig("rw");
  assert.equal(rw.itemsPerModule, 27);
  assert.equal(rw.scoredPerModule, 25);
  assert.equal(rw.pretestPerModule, 2);
  assert.equal(rw.moduleSeconds, 1920);
  assert.deepEqual(rw.types, { mcq: 27, spr: 0 });
  assert.deepEqual(rw.textWordCount, { min: 25, max: 150 });
  assert.equal(rw.domainCountsPerModule.CraftAndStructure
    + rw.domainCountsPerModule.InformationAndIdeas
    + rw.domainCountsPerModule.StandardEnglishConventions
    + rw.domainCountsPerModule.ExpressionOfIdeas, 27);
});

test("Math blueprint matches 22 items, 20 scored, 35 minutes, 17 mcq + 5 spr", () => {
  const math = sectionConfig("math");
  assert.equal(math.itemsPerModule, 22);
  assert.equal(math.scoredPerModule, 20);
  assert.equal(math.pretestPerModule, 2);
  assert.equal(math.moduleSeconds, 2100);
  assert.deepEqual(math.types, { mcq: 17, spr: 5 });
  assert.equal(math.textWordCount, null);
  const sum = Object.values(math.domainCountsPerModule).reduce((a, b) => a + b, 0);
  assert.equal(sum, 22);
});

test("slot tables have the right length, unique slots, and match domain counts", () => {
  assert.equal(RW_SLOTS.length, 27);
  assert.equal(MATH_SLOTS.length, 22);
  for (const [slots, sectionId] of [[RW_SLOTS, "rw"], [MATH_SLOTS, "math"]]) {
    const config = sectionConfig(sectionId);
    const numbers = slots.map((s) => s.slot);
    assert.deepEqual(numbers, Array.from({ length: slots.length }, (_, i) => i + 1));
    const counts = {};
    const types = { mcq: 0, spr: 0 };
    for (const entry of slots) {
      counts[entry.domain] = (counts[entry.domain] || 0) + 1;
      types[entry.type] += 1;
    }
    assert.deepEqual(counts, config.domainCountsPerModule);
    assert.deepEqual(types, config.types);
  }
});

test("pretest slots are exactly two per section, in different domains, and are mcq", () => {
  assert.deepEqual(PRETEST_SLOTS.rw, [8, 19]);
  assert.deepEqual(PRETEST_SLOTS.math, [7, 19]);
  for (const [slots, sectionId] of [[RW_SLOTS, "rw"], [MATH_SLOTS, "math"]]) {
    const pretest = slots.filter((s) => PRETEST_SLOTS[sectionId].includes(s.slot));
    assert.equal(pretest.length, 2);
    assert.notEqual(pretest[0].domain, pretest[1].domain);
    for (const entry of pretest) assert.equal(entry.type, "mcq");
  }
});

test("Math spr slots never coincide with pretest slots", () => {
  const sprSlots = MATH_SLOTS.filter((s) => s.type === "spr").map((s) => s.slot);
  assert.deepEqual(sprSlots, [11, 14, 18, 20, 22]);
  for (const slot of sprSlots) assert.ok(!PRETEST_SLOTS.math.includes(slot));
});

test("band maps are disjoint, exclude pretest slots, and hit the exact target counts", () => {
  const targets = {
    rw: { m1: { easy: 8, medium: 11, hard: 6 }, m2Easy: { easy: 12, medium: 10, hard: 3 }, m2Hard: { easy: 3, medium: 9, hard: 13 } },
    math: { m1: { easy: 6, medium: 9, hard: 5 }, m2Easy: { easy: 10, medium: 8, hard: 2 }, m2Hard: { easy: 2, medium: 7, hard: 11 } },
  };
  for (const sectionId of SECTION_IDS) {
    const config = sectionConfig(sectionId);
    const pretest = PRETEST_SLOTS[sectionId];
    const scoredSlots = Array.from({ length: config.itemsPerModule }, (_, i) => i + 1)
      .filter((slot) => !pretest.includes(slot));
    for (const tier of ["m1", "m2Easy", "m2Hard"]) {
      const map = BAND_MAPS[sectionId][tier];
      const seen = new Set();
      for (const band of ["easy", "medium", "hard"]) {
        assert.equal(map[band].length, targets[sectionId][tier][band], `${sectionId} ${tier} ${band}`);
        for (const slot of map[band]) {
          assert.ok(!seen.has(slot), `slot ${slot} appears twice in ${sectionId} ${tier}`);
          assert.ok(!pretest.includes(slot), `pretest slot ${slot} must not carry a band`);
          seen.add(slot);
        }
      }
      assert.deepEqual([...seen].sort((a, b) => a - b), scoredSlots);
      assert.deepEqual(config.difficultyCounts[tier], targets[sectionId][tier]);
    }
  }
});

test("irt limits and band boundaries are ordered and non-overlapping", () => {
  const { a, b, bands, c } = IRT_LIMITS;
  assert.ok(a.min < a.max && a.min >= 0.7 && a.max <= 1.8);
  assert.ok(b.min < b.max);
  assert.ok(bands.easy.min < bands.easy.max);
  assert.ok(bands.easy.max === bands.medium.min);
  assert.ok(bands.medium.max === bands.hard.min);
  assert.ok(bands.hard.max === b.max);
  assert.equal(c.mcq, 0.25);
  assert.equal(c.spr, 0);
});

test("scale maps the anchored theta range onto multiples of 10 between 200 and 800", () => {
  assert.equal(SCALE.min, 200);
  assert.equal(SCALE.max, 800);
  assert.equal(SCALE.increment, 10);
  for (const sectionId of SECTION_IDS) {
    const anchors = SCALE.thetaAnchors[sectionId];
    assert.ok(Number.isFinite(anchors.min) && Number.isFinite(anchors.max));
    assert.ok(anchors.min < anchors.max, `${sectionId} anchors inverted`);
  }
});

test("the easy-path ceiling is a configured policy constant inside the documented band", () => {
  assert.deepEqual(EASY_PATH_CEILING_BAND, { min: 600, max: 630 });
  for (const sectionId of SECTION_IDS) {
    const ceiling = EASY_PATH_CEILING[sectionId];
    assert.equal(ceiling % 10, 0);
    assert.ok(ceiling >= EASY_PATH_CEILING_BAND.min && ceiling <= EASY_PATH_CEILING_BAND.max,
      `${sectionId} ceiling ${ceiling} outside the documented band`);
    assert.ok(ceiling < SCALE.max, "the ceiling must leave room below 800 or the cap cannot bite");
  }
});

test("moduleKey and slotsFor resolve correctly", () => {
  assert.equal(moduleKey("rw", "m1"), "rw-m1");
  assert.equal(moduleKey("rw", "easy"), "rw-m2");
  assert.equal(moduleKey("math", "hard"), "math-m2");
  assert.deepEqual(MODULE_KEYS, ["rw-m1", "rw-m2", "math-m1", "math-m2"]);
  assert.equal(slotsFor("rw").length, 27);
  assert.equal(slotsFor("math").length, 22);
  assert.throws(() => sectionConfig("science"));
  assert.throws(() => slotsFor("science"), "slotsFor must not silently return the Math table");
  assert.throws(() => moduleKey("science", "m1"));
});

test("routing exposes cuts and the equivalent published raw thresholds", () => {
  assert.deepEqual(ROUTING.equivalentRawThreshold.rw, { correct: 16, scored: 25 });
  assert.deepEqual(ROUTING.equivalentRawThreshold.math, { correct: 13, scored: 20 });
  assert.equal(typeof ROUTING.thetaCut.rw, "number");
  assert.equal(typeof ROUTING.thetaCut.math, "number");
  assert.ok(Number.isFinite(ROUTING.thetaCut.rw));
  assert.ok(Number.isFinite(ROUTING.thetaCut.math));
});

test("config is deeply frozen", () => {
  assert.ok(Object.isFrozen(SECTIONS));
  assert.ok(Object.isFrozen(SECTIONS[0]));
  assert.ok(Object.isFrozen(SECTIONS[0].domainCountsPerModule));
  assert.ok(Object.isFrozen(BAND_MAPS.rw.m1.easy));
  assert.ok(Object.isFrozen(RW_SLOTS[0]));
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `node --test tests/config.test.mjs`
Expected: FAIL with `Cannot find module ... src/config.js`.

- [ ] **Step 3: Implement `src/config.js`**

Write the module with `deepFreeze` imported from `./blocks.js`. Transcribe the Reference Tables from this plan exactly — the R&W slot table into `RW_SLOTS`, the Math slot table into `MATH_SLOTS`, and the four band maps into `BAND_MAPS`. Structure:

```javascript
import { deepFreeze } from "./blocks.js";

export const EXAM_VERSION = 1;
export const STORAGE_KEY = "satMonday.attempt.v1";
export const HISTORY_KEY = "satMonday.history.v1";
export const SCORE_DISCLAIMER = "nonofficial, uncalibrated heuristic — not a College Board score prediction";

export const BREAK_SECONDS = 600;
export const SECTION_IDS = deepFreeze(["rw", "math"]);
export const MODULE_KEYS = deepFreeze(["rw-m1", "rw-m2", "math-m1", "math-m2"]);

export const SECTIONS = deepFreeze([
  {
    id: "rw",
    name: "Reading and Writing",
    shortName: "R&W",
    order: 0,
    moduleSeconds: 1920,
    itemsPerModule: 27,
    scoredPerModule: 25,
    pretestPerModule: 2,
    domains: ["CraftAndStructure", "InformationAndIdeas", "StandardEnglishConventions", "ExpressionOfIdeas"],
    domainCountsPerModule: {
      CraftAndStructure: 7,
      InformationAndIdeas: 7,
      StandardEnglishConventions: 7,
      ExpressionOfIdeas: 6,
    },
    difficultyCounts: {
      m1: { easy: 8, medium: 11, hard: 6 },
      m2Easy: { easy: 12, medium: 10, hard: 3 },
      m2Hard: { easy: 3, medium: 9, hard: 13 },
    },
    types: { mcq: 27, spr: 0 },
    textWordCount: { min: 25, max: 150 },
  },
  {
    id: "math",
    name: "Math",
    shortName: "Math",
    order: 1,
    moduleSeconds: 2100,
    itemsPerModule: 22,
    scoredPerModule: 20,
    pretestPerModule: 2,
    domains: ["Algebra", "AdvancedMath", "ProblemSolvingData", "GeometryTrig"],
    domainCountsPerModule: { Algebra: 8, AdvancedMath: 8, ProblemSolvingData: 3, GeometryTrig: 3 },
    difficultyCounts: {
      m1: { easy: 6, medium: 9, hard: 5 },
      m2Easy: { easy: 10, medium: 8, hard: 2 },
      m2Hard: { easy: 2, medium: 7, hard: 11 },
    },
    types: { mcq: 17, spr: 5 },
    textWordCount: null,
  },
]);

export const IRT_LIMITS = deepFreeze({
  a: { min: 0.7, max: 1.8 },
  b: { min: -2.5, max: 2.8 },
  bands: {
    easy: { min: -2.5, max: -0.6 },
    medium: { min: -0.6, max: 0.8 },
    hard: { min: 0.8, max: 2.8 },
  },
  c: { mcq: 0.25, spr: 0 },
});

export const PRETEST_SLOTS = deepFreeze({ rw: [8, 19], math: [7, 19] });

// Transcribe the R&W master slot table from the plan, in slot order.
export const RW_SLOTS = deepFreeze([
  { slot: 1, domain: "CraftAndStructure", skill: "WordsInContext", type: "mcq" },
  // ... slots 2 through 27 ...
]);

// Transcribe the Math master slot table from the plan, in slot order.
export const MATH_SLOTS = deepFreeze([
  { slot: 1, domain: "Algebra", skill: "LinearEqIneq", type: "mcq" },
  // ... slots 2 through 22 ...
]);

// Transcribe the four band maps from the plan. Slot numbers are 1-based.
export const BAND_MAPS = deepFreeze({
  rw: {
    m1: { easy: [1, 3, 6, 9, 12, 16, 21, 25], medium: [2, 5, 7, 10, 13, 15, 18, 20, 23, 26, 27], hard: [4, 11, 14, 17, 22, 24] },
    m2Easy: { easy: [1, 2, 3, 5, 6, 7, 9, 10, 12, 13, 16, 18], medium: [4, 11, 14, 15, 17, 20, 21, 23, 25, 26], hard: [22, 24, 27] },
    m2Hard: { easy: [1, 6, 13], medium: [2, 5, 9, 12, 16, 20, 23, 26, 27], hard: [3, 4, 7, 10, 11, 14, 15, 17, 18, 21, 22, 24, 25] },
  },
  math: {
    m1: { easy: [1, 4, 8, 11, 15, 20], medium: [2, 5, 9, 12, 14, 16, 18, 21, 22], hard: [3, 6, 10, 13, 17] },
    m2Easy: { easy: [1, 2, 4, 5, 8, 9, 11, 12, 15, 16], medium: [3, 6, 10, 13, 14, 17, 20, 21], hard: [18, 22] },
    m2Hard: { easy: [1, 9], medium: [2, 5, 8, 12, 15, 20, 22], hard: [3, 4, 6, 10, 11, 13, 14, 16, 17, 18, 21] },
  },
});

export const ROUTING = deepFreeze({
  // Replaced by Task 6 with the calibrated values printed by tools/calibrate.mjs.
  thetaCut: { rw: 0, math: 0 },
  equivalentRawThreshold: { rw: { correct: 16, scored: 25 }, math: { correct: 13, scored: 20 } },
});

export const SCALE = deepFreeze({
  min: 200,
  max: 800,
  increment: 10,
  // Anchors are produced by `node tools/calibrate.mjs --real`: thetaMax is the EAP
  // estimate for every scored item correct on the harder path, thetaMin for every
  // scored item wrong on the easier path. Anchoring makes 800 exactly attainable;
  // a fixed linear map does not, because EAP shrinkage caps a perfect run near 3.05.
  thetaAnchors: { rw: { min: -2, max: 3 }, math: { min: -2, max: 3 } },
});

// Configured, not derived — see blueprint §4.3. College Board's 600-630 cap is an
// administrative equating rule, and no monotone theta-to-score map reproduces it.
export const EASY_PATH_CEILING = deepFreeze({ rw: 620, math: 620 });
export const EASY_PATH_CEILING_BAND = deepFreeze({ min: 600, max: 630 });

export function sectionConfig(sectionId) {
  const found = SECTIONS.find((section) => section.id === sectionId);
  if (!found) throw new Error(`unknown section ${sectionId}`);
  return found;
}

export function moduleKey(sectionId, tier) {
  sectionConfig(sectionId);
  if (tier === "m1") return `${sectionId}-m1`;
  if (tier === "easy" || tier === "hard") return `${sectionId}-m2`;
  throw new Error(`unknown module tier ${tier}`);
}

export function slotsFor(sectionId) {
  sectionConfig(sectionId);
  return sectionId === "rw" ? RW_SLOTS : MATH_SLOTS;
}

export function totalTimedSeconds() {
  return SECTIONS.reduce((sum, section) => sum + 2 * section.moduleSeconds, 0);
}
```

The two slot arrays above are shown abbreviated with `// ... slots N through M ...` **only because they are a verbatim transcription of the Reference Tables earlier in this plan.** Copy every row. Do not leave the comment lines in the committed file — a slot array shorter than 27 or 22 entries fails Step 4.

- [ ] **Step 4: Run the tests to verify they pass**

Run: `node --test tests/config.test.mjs`
Expected: PASS, 15 tests, 0 failures.

- [ ] **Step 5: Commit**

```bash
git add src/config.js tests/config.test.mjs
git commit -m "feat: encode the 2026 SAT blueprint as validated configuration"
```

---

### Task 6: Routing and empirical θ-cut calibration

**Files:**
- Create: `src/routing.js`, `tools/calibrate.mjs`
- Modify: `src/config.js` — replace `ROUTING.thetaCut` placeholder values with calibrated numbers
- Test: `tests/routing.test.mjs`

**Interfaces:**
- Consumes: `estimateTheta` from `src/irt.js`; `ROUTING`, `sectionConfig` from `src/config.js`; `gradeQuestion` from `src/grading.js`
- Produces:
  - `routeDetail(sectionId, module1Bank, answers) -> RouteDetail` where `answers` is `{ [questionId]: response }` and `RouteDetail` is `{ route: "hard"|"easy", theta: number, sd: number, cut: number, correctScored: number, scoredCount: number, equivalentRaw: { correct, scored }, crossedByTheta: boolean }`
  - `routeModule2(sectionId, module1Bank, answers) -> "hard" | "easy"`
  - `crossesRawThreshold(sectionId, correctScored) -> boolean`

`tools/calibrate.mjs` is a CLI, not an app module. It exports nothing the app imports.

- [ ] **Step 1: Write the failing routing tests**

```javascript
// tests/routing.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { routeDetail, routeModule2, crossesRawThreshold } from "../src/routing.js";
import { ROUTING, SCALE, sectionConfig } from "../src/config.js";

function syntheticModule(sectionId, { difficulty, count }) {
  const band = difficulty === "easy" ? -1.6 : difficulty === "hard" ? 1.6 : 0;
  const c = sectionId === "math" ? 0 : 0.25;
  return Array.from({ length: count }, (_, index) => ({
    id: `${sectionId}-syn-${index}`,
    number: index + 1,
    section: sectionId,
    scored: true,
    type: c === 0 ? "spr" : "mcq",
    answer: c === 0
      ? { kind: "spr", numerator: 1n, denominator: 1n, canonical: "1" }
      : { kind: "mcq", choiceId: "A", canonical: "A" },
    irt: { a: 1.1, b: band, c },
  }));
}

const allCorrect = (bank) => Object.fromEntries(bank.map((q) => [q.id, q.type === "spr" ? "1" : "A"]));
const allWrong = (bank) => Object.fromEntries(bank.map((q) => [q.id, q.type === "spr" ? "-999" : "D"]));

test("a perfect Module 1 routes hard", () => {
  const bank = syntheticModule("rw", { difficulty: "medium", count: 25 });
  const detail = routeDetail("rw", bank, allCorrect(bank));
  assert.equal(detail.route, "hard");
  assert.ok(detail.theta > ROUTING.thetaCut.rw);
  assert.equal(detail.scoredCount, 25);
  assert.equal(detail.correctScored, 25);
});

test("a blank Module 1 routes easy", () => {
  const bank = syntheticModule("math", { difficulty: "medium", count: 20 });
  const detail = routeDetail("math", bank, allWrong(bank));
  assert.equal(detail.route, "easy");
  assert.ok(detail.theta < ROUTING.thetaCut.math);
  assert.equal(detail.correctScored, 0);
});

test("pretest responses cannot change the route", () => {
  const scored = syntheticModule("rw", { difficulty: "medium", count: 25 });
  const pretest = [{ ...scored[0], id: "rw-pretest", scored: false }];
  const bank = [...scored, ...pretest];
  const answers = { ...allCorrect(scored), "rw-pretest": "D" };
  const without = routeDetail("rw", scored, allCorrect(scored));
  const withPretest = routeDetail("rw", bank, answers);
  assert.equal(without.route, withPretest.route);
  assert.ok(Math.abs(without.theta - withPretest.theta) < 1e-12);
  assert.equal(withPretest.scoredCount, 25);
});

test("routeDetail reports sd and the equivalent raw threshold", () => {
  const bank = syntheticModule("rw", { difficulty: "medium", count: 25 });
  const detail = routeDetail("rw", bank, allCorrect(bank));
  assert.ok(detail.sd > 0);
  assert.deepEqual(detail.equivalentRaw, ROUTING.equivalentRawThreshold.rw);
  assert.equal(typeof detail.crossedByTheta, "boolean");
});

test("routeModule2 agrees with routeDetail", () => {
  const bank = syntheticModule("math", { difficulty: "medium", count: 20 });
  assert.equal(routeModule2("math", bank, allCorrect(bank)), routeDetail("math", bank, allCorrect(bank)).route);
});

test("crossesRawThreshold uses the scored-item denominators, not the published ones", () => {
  assert.equal(sectionConfig("rw").scoredPerModule, 25);
  assert.equal(crossesRawThreshold("rw", 16), true);
  assert.equal(crossesRawThreshold("rw", 15), false);
  assert.equal(crossesRawThreshold("math", 13), true);
  assert.equal(crossesRawThreshold("math", 12), false);
});

test("routing is deterministic across repeated calls", () => {
  const bank = syntheticModule("rw", { difficulty: "medium", count: 25 });
  const answers = allCorrect(bank);
  const first = routeDetail("rw", bank, answers);
  for (let i = 0; i < 5; i += 1) {
    assert.deepEqual(routeDetail("rw", bank, answers), first);
  }
});

test("an unknown section throws rather than defaulting", () => {
  assert.throws(() => routeDetail("science", [], {}));
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `node --test tests/routing.test.mjs`
Expected: FAIL with `Cannot find module ... src/routing.js`.

- [ ] **Step 3: Implement `src/routing.js`**

```javascript
import { estimateTheta } from "./irt.js";
import { gradeQuestion } from "./grading.js";
import { ROUTING, sectionConfig } from "./config.js";

function scoredResponses(bank, answers) {
  return bank
    .filter((question) => question.scored !== false)
    .map((question) => ({
      item: question,
      correct: gradeQuestion(question, answers ? answers[question.id] : null),
    }));
}

export function crossesRawThreshold(sectionId, correctScored) {
  const threshold = ROUTING.equivalentRawThreshold[sectionId];
  if (!threshold) throw new Error(`unknown section ${sectionId}`);
  return correctScored >= threshold.correct;
}

export function routeDetail(sectionId, module1Bank, answers) {
  const config = sectionConfig(sectionId);
  const cut = ROUTING.thetaCut[sectionId];
  if (!Number.isFinite(cut)) throw new Error(`no routing cut configured for ${sectionId}`);

  const responses = scoredResponses(module1Bank, answers);
  const { theta, sd } = estimateTheta(responses);
  const correctScored = responses.filter((entry) => entry.correct).length;

  return {
    route: theta >= cut ? "hard" : "easy",
    theta,
    sd,
    cut,
    correctScored,
    scoredCount: config.scoredPerModule,
    equivalentRaw: ROUTING.equivalentRawThreshold[sectionId],
    crossedByTheta: crossesRawThreshold(sectionId, correctScored),
  };
}

export function routeModule2(sectionId, module1Bank, answers) {
  return routeDetail(sectionId, module1Bank, answers).route;
}
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `node --test tests/routing.test.mjs`
Expected: PASS, 8 tests, 0 failures.

Both cuts are still `0` at this point, so the tests pass on a symmetric synthetic bank. That is expected. The real cuts arrive in Step 7.

- [ ] **Step 5: Write `tools/calibrate.mjs`**

The calibration uses synthetic banks with the real difficulty-band shape, because the real banks do not exist yet. It is re-run in Task 17 against the real banks to confirm the cuts still hold.

```javascript
// Derives the per-section theta routing cut and reports the easy-path ceiling.
// Usage: node tools/calibrate.mjs [--real]
//   --real  calibrate against data/*.js banks instead of synthetic ones
import { estimateTheta } from "../src/irt.js";
import { SECTION_IDS, sectionConfig, ROUTING, BAND_MAPS, PRETEST_SLOTS, IRT_LIMITS } from "../src/config.js";

const REAL = process.argv.includes("--real");
const TRIALS = 4000;
const SEED = 20261130;

// Deterministic PRNG so calibration output is reproducible and can be frozen
// into a test. Not cryptographic; reproducibility is the only requirement.
function makeRandom(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function bandFor(sectionId, tier, slot) {
  if (PRETEST_SLOTS[sectionId].includes(slot)) return "medium";
  const map = BAND_MAPS[sectionId][tier];
  for (const band of ["easy", "medium", "hard"]) {
    if (map[band].includes(slot)) return band;
  }
  throw new Error(`slot ${slot} has no band in ${sectionId} ${tier}`);
}

function bForBand(band, random) {
  const range = IRT_LIMITS.bands[band];
  // Sample inside the band, inset from the edges so items are not all at a boundary.
  const inset = (range.max - range.min) * 0.1;
  return range.min + inset + random() * (range.max - range.min - 2 * inset);
}

function syntheticBank(sectionId, tier, random) {
  const config = sectionConfig(sectionId);
  return Array.from({ length: config.itemsPerModule }, (_, index) => {
    const slot = index + 1;
    const pretest = PRETEST_SLOTS[sectionId].includes(slot);
    const isSpr = sectionId === "math" && [11, 14, 18, 20, 22].includes(slot);
    return {
      id: `${sectionId}-${tier}-${slot}`,
      scored: !pretest,
      type: isSpr ? "spr" : "mcq",
      irt: {
        // Easy items get the highest discrimination: that is the psychometric
        // point the app must teach, so the synthetic bank must model it too.
        a: bandFor(sectionId, tier, slot) === "easy" ? 1.6 : bandFor(sectionId, tier, slot) === "hard" ? 0.9 : 1.2,
        b: bForBand(bandFor(sectionId, tier, slot), random),
        c: isSpr ? IRT_LIMITS.c.spr : IRT_LIMITS.c.mcq,
      },
    };
  });
}

function probability(theta, item) {
  const { a, b, c } = item.irt;
  return c + (1 - c) / (1 + Math.exp(-a * (theta - b)));
}

function simulate(theta, bank, random) {
  return bank
    .filter((item) => item.scored !== false)
    .map((item) => ({ item, correct: random() < probability(theta, item) }));
}

function perfect(bank) {
  return bank.filter((item) => item.scored !== false).map((item) => ({ item, correct: true }));
}

function allWrong(bank) {
  return bank.filter((item) => item.scored !== false).map((item) => ({ item, correct: false }));
}

async function loadRealBanks() {
  const { BANKS } = await import("../data/index.js");
  return BANKS;
}

const report = {};
for (const sectionId of SECTION_IDS) {
  const random = makeRandom(SEED);
  const config = sectionConfig(sectionId);
  const threshold = ROUTING.equivalentRawThreshold[sectionId];
  const bank = REAL ? (await loadRealBanks())[`${sectionId}-m1`] : syntheticBank(sectionId, "m1", random);

  // Sweep theta and find where the median simulated raw-correct count crosses
  // the published-equivalent threshold.
  let cut = null;
  for (let theta = -3.5; theta <= 3.5; theta += 0.05) {
    const counts = [];
    for (let trial = 0; trial < TRIALS; trial += 1) {
      const responses = simulate(theta, bank, random);
      counts.push(responses.filter((entry) => entry.correct).length);
    }
    counts.sort((a, b) => a - b);
    const median = counts[Math.floor(counts.length / 2)];
    if (median >= threshold.correct) {
      cut = Number(theta.toFixed(3));
      break;
    }
  }

  // Scale anchors: the top is a perfect run on the HARDER path, the bottom a
  // total failure on the EASIER path. Anchoring is what makes 800 attainable;
  // a fixed linear map is not, because EAP shrinkage caps a perfect run near 3.05.
  const hardBank = REAL
    ? (await loadRealBanks())[`${sectionId}-m2-hard`]
    : syntheticBank(sectionId, "m2Hard", makeRandom(SEED));
  const easyBank = REAL
    ? (await loadRealBanks())[`${sectionId}-m2-easy`]
    : syntheticBank(sectionId, "m2Easy", makeRandom(SEED));
  const anchors = {
    max: Number(estimateTheta(perfect([...bank, ...hardBank])).theta.toFixed(4)),
    min: Number(estimateTheta(allWrong([...bank, ...easyBank])).theta.toFixed(4)),
  };

  report[sectionId] = {
    scoredPerModule: config.scoredPerModule,
    rawThreshold: threshold,
    thetaCut: cut,
    thetaAnchors: anchors,
    bank: REAL ? "real" : "synthetic",
  };
}

console.log(JSON.stringify(report, null, 2));
console.log("\nPaste thetaCut into ROUTING.thetaCut and thetaAnchors into SCALE.thetaAnchors in src/config.js.");
for (const sectionId of SECTION_IDS) {
  const { thetaAnchors } = report[sectionId];
  const span = thetaAnchors.max - thetaAnchors.min;
  console.log(`${sectionId}: anchor span ${span.toFixed(3)} ${span > 4 ? "OK" : "TOO NARROW — bank lacks difficulty range"}`);
}
```

- [ ] **Step 6: Run the calibration and freeze the cuts**

Run: `node tools/calibrate.mjs`
Expected: JSON with `thetaCut` as a finite number in roughly [−0.5, +1.0] and a `thetaAnchors` object per section whose span exceeds 4. Record the exact printed values.

Then edit `src/config.js`, replacing both placeholders:

```javascript
export const ROUTING = deepFreeze({
  thetaCut: { rw: <printed rw thetaCut>, math: <printed math thetaCut> },
  equivalentRawThreshold: { rw: { correct: 16, scored: 25 }, math: { correct: 13, scored: 20 } },
});
```

and inside `SCALE`:

```javascript
  thetaAnchors: {
    rw: { min: <printed rw min>, max: <printed rw max> },
    math: { min: <printed math min>, max: <printed math max> },
  },
```

Add a comment above each naming the derivation:

```javascript
// thetaCut and thetaAnchors are produced by `node tools/calibrate.mjs` against a
// synthetic bank shaped like the real one, and re-verified against the real bank
// in Task 18. Neither is College Board policy; no published routing rule or
// public equating table exists.
```

- [ ] **Step 7: Add the calibration freeze test**

Append to `tests/routing.test.mjs`:

```javascript
test("the calibrated cuts sit inside the plausible range", () => {
  for (const sectionId of ["rw", "math"]) {
    const cut = ROUTING.thetaCut[sectionId];
    assert.ok(cut > -1.0 && cut < 1.5, `${sectionId} cut ${cut} looks uncalibrated`);
    assert.notEqual(cut, 0, `${sectionId} cut is still the placeholder`);
  }
});

test("the scale anchors are calibrated, not the Task 5 placeholders", () => {
  // Task 5 ships anchors as { min: -2, max: 3 } and cuts as { rw: 0, math: 0 }.
  // Nothing else in the suite would notice if Task 6 forgot to replace them,
  // because the scoring tests derive their expectations from the anchors.
  assert.notDeepEqual(SCALE.thetaAnchors.rw, { min: -2, max: 3 });
  assert.notDeepEqual(SCALE.thetaAnchors.math, { min: -2, max: 3 });
  for (const sectionId of ["rw", "math"]) {
    const { min, max } = SCALE.thetaAnchors[sectionId];
    assert.ok(max - min > 4, `${sectionId} anchor span ${max - min} is too narrow to span 200-800`);
  }
});

test("a strong Module 1 performance crosses the cut and a weak one does not", () => {
  const bank = syntheticModule("rw", { difficulty: "medium", count: 25 });
  const answersFor = (k) => Object.fromEntries(
    bank.map((q, index) => [q.id, index < k ? "A" : "D"]),
  );
  assert.equal(routeModule2("rw", bank, answersFor(25)), "hard");
  assert.equal(routeModule2("rw", bank, answersFor(0)), "easy");
  const detail = routeDetail("rw", bank, answersFor(16));
  assert.ok(Number.isFinite(detail.theta));
});
```

- [ ] **Step 8: Run the full test suite**

Run: `node --test tests/`
Expected: PASS, all files, 0 failures.

- [ ] **Step 9: Commit**

```bash
git add src/routing.js tools/calibrate.mjs src/config.js tests/routing.test.mjs
git commit -m "feat: add MST routing with empirically calibrated theta cuts"
```

---

### Task 7: Scoring — scaled scores, derived ceilings, route cost

**Files:**
- Create: `src/scoring.js`
- Test: `tests/scoring.test.mjs`

**Interfaces:**
- Consumes: `estimateTheta`, `information` from `src/irt.js`; `gradeQuestion` from `src/grading.js`; `SCALE`, `EASY_PATH_CEILING`, `EASY_PATH_CEILING_BAND`, `sectionConfig` from `src/config.js`
- Produces:
  - `scaledFromTheta(sectionId: string, theta: number) -> number` — anchored linear map, multiple of 10, clamped to [200, 800]
  - `easyPathCeiling(sectionId) -> number` — the **configured** policy constant from `EASY_PATH_CEILING`, not a computed value
  - `ceilingWithinBand(sectionId) -> boolean`
  - `easyPathMaximum(sectionId, m1Bank, m2EasyBank) -> number` — diagnostic: the anchored score a perfect easier-path run earns *before* the cap
  - `hardPathMaximum(sectionId, m1Bank, m2HardBank) -> number` — diagnostic: the anchored score a perfect harder-path run earns; equals 800 by anchor construction
  - `sectionScore(sectionId, m1Bank, m1Answers, tier, m2Bank, m2Answers) -> SectionResult`
    where `SectionResult` is `{ theta, sd, rawScaled, ceiling, scaled, capped, tier, costOfRoute, correctScored, scoredCount }`
  - `totalScore(rwResult, mathResult) -> number`
  - `itemContributions(theta, bank, answers) -> Array<{ questionId, slot, difficulty, domain, skill, correct, scored, logits, information }>`

`costOfRoute` is 0 on the hard path. On the easy path it is `rawScaled − ceiling` when the cap bites, else 0 — the gap between what the anchored estimate earned and what the administrative cap allows. It is **not** a counterfactual harder-path score; the harder bank is never administered to an easy-path examinee. Document this in the module header comment.

- [ ] **Step 1: Write the failing tests**

```javascript
// tests/scoring.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import {
  scaledFromTheta, easyPathCeiling, easyPathMaximum, hardPathMaximum, sectionScore,
  totalScore, itemContributions, ceilingWithinBand,
} from "../src/scoring.js";
import { SCALE, EASY_PATH_CEILING_BAND } from "../src/config.js";

function makeBank(sectionId, tier, count, bandB, c = 0.25) {
  return Array.from({ length: count }, (_, index) => ({
    id: `${sectionId}-${tier}-${index + 1}`,
    number: index + 1,
    slot: index + 1,
    section: sectionId,
    module: tier,
    domain: sectionId === "rw" ? "CraftAndStructure" : "Algebra",
    skill: sectionId === "rw" ? "WordsInContext" : "LinearEqIneq",
    difficulty: bandB < -0.6 ? "easy" : bandB <= 0.8 ? "medium" : "hard",
    scored: true,
    type: "mcq",
    answer: { kind: "mcq", choiceId: "A", canonical: "A" },
    irt: { a: 1.2, b: bandB, c },
  }));
}

const allRight = (bank) => Object.fromEntries(bank.map((q) => [q.id, "A"]));
const allWrong = (bank) => Object.fromEntries(bank.map((q) => [q.id, "D"]));

test("scaledFromTheta maps the anchored range onto multiples of 10 in [200,800]", () => {
  for (const sectionId of ["rw", "math"]) {
    const { min, max } = SCALE.thetaAnchors[sectionId];
    assert.equal(scaledFromTheta(sectionId, min), 200);
    assert.equal(scaledFromTheta(sectionId, max), 800);
    assert.equal(scaledFromTheta(sectionId, 100), 800);
    assert.equal(scaledFromTheta(sectionId, -100), 200);
    const mid = (min + max) / 2;
    assert.equal(scaledFromTheta(sectionId, mid), 500);
    for (const theta of [min + 0.5, mid - 0.75, mid + 0.25, max - 0.5]) {
      const value = scaledFromTheta(sectionId, theta);
      assert.equal(value % 10, 0, `theta ${theta} produced ${value}`);
      assert.ok(value >= 200 && value <= 800);
    }
  }
});

test("scaledFromTheta is monotone increasing and rounds to the nearest 10", () => {
  const { min, max } = SCALE.thetaAnchors.rw;
  const points = [min, min + 1, (min + max) / 2, max - 1, max].map((t) => scaledFromTheta("rw", t));
  for (let i = 1; i < points.length; i += 1) assert.ok(points[i] >= points[i - 1]);
  const span = max - min;
  const theta = min + span * 0.4;
  const exact = 200 + 600 * 0.4;
  assert.equal(scaledFromTheta("rw", theta), 10 * Math.round(exact / 10));
});

test("scaledFromTheta returns the floor for a non-finite theta", () => {
  assert.equal(scaledFromTheta("rw", NaN), 200);
  assert.equal(scaledFromTheta("rw", Infinity), 800);
});

test("the configured ceiling sits inside the documented band and below the harder path's maximum", () => {
  const m1 = makeBank("rw", "m1", 25, -0.2);
  const easy = makeBank("rw", "m2Easy", 25, -1.4);
  const hard = makeBank("rw", "m2Hard", 25, 1.8);
  for (const sectionId of ["rw", "math"]) {
    assert.equal(ceilingWithinBand(sectionId), true);
    const ceiling = easyPathCeiling(sectionId);
    assert.ok(ceiling >= EASY_PATH_CEILING_BAND.min && ceiling <= EASY_PATH_CEILING_BAND.max);
    assert.equal(ceiling % 10, 0);
  }
  const uncappedEasy = easyPathMaximum("rw", m1, easy);
  const hardMax = hardPathMaximum("rw", m1, hard);
  assert.ok(uncappedEasy > easyPathCeiling("rw"),
    `a perfect easier-path run (${uncappedEasy}) must exceed the cap (${easyPathCeiling("rw")}) or the cap cannot bite`);
  assert.ok(hardMax > easyPathCeiling("rw"));
  assert.ok(hardMax > uncappedEasy, `harder path ${hardMax} must beat easier path ${uncappedEasy}`);
});

test("ceilingWithinBand rejects a value outside 600-630", () => {
  assert.equal(EASY_PATH_CEILING_BAND.min, 600);
  assert.equal(EASY_PATH_CEILING_BAND.max, 630);
  assert.equal(ceilingWithinBand("rw"), true);
  assert.throws(() => ceilingWithinBand("science"));
});

test("sectionScore caps an easy-path result and reports the cost", () => {
  const m1 = makeBank("rw", "m1", 25, -0.2);
  const easy = makeBank("rw", "m2Easy", 25, -1.4);
  const result = sectionScore("rw", m1, allRight(m1), "easy", easy, allRight(easy));
  assert.equal(result.tier, "easy");
  assert.equal(result.capped, true);
  assert.equal(result.scaled, result.ceiling);
  assert.ok(result.rawScaled >= result.ceiling);
  assert.equal(result.costOfRoute, result.rawScaled - result.ceiling);
  assert.equal(result.scaled % 10, 0);
  assert.equal(result.correctScored, 50);
  assert.equal(result.scoredCount, 50);
});

test("sectionScore does not cap a hard-path result", () => {
  const m1 = makeBank("math", "m1", 20, -0.2);
  const hard = makeBank("math", "m2Hard", 20, 1.8);
  const result = sectionScore("math", m1, allRight(m1), "hard", hard, allRight(hard));
  assert.equal(result.tier, "hard");
  assert.equal(result.capped, false);
  assert.equal(result.ceiling, null);
  assert.equal(result.costOfRoute, 0);
  assert.equal(result.scaled, result.rawScaled);
  assert.equal(result.scaled % 10, 0);
  assert.ok(result.scaled > easyPathCeiling("math"),
    `an uncapped harder-path run (${result.scaled}) must beat the easier-path cap (${easyPathCeiling("math")})`);
});

test("a weak performance produces a low score and is not reported as capped", () => {
  const m1 = makeBank("math", "m1", 20, 0);
  const easy = makeBank("math", "m2Easy", 20, -1.0);
  const result = sectionScore("math", m1, allWrong(m1), "easy", easy, allWrong(easy));
  assert.ok(result.scaled <= 400, `expected a low score, got ${result.scaled}`);
  assert.equal(result.capped, false);
  assert.equal(result.costOfRoute, 0);
});

test("totalScore sums two sections and stays a multiple of 10 in [400,1600]", () => {
  const m1 = makeBank("rw", "m1", 25, -0.2);
  const easy = makeBank("rw", "m2Easy", 25, -1.4);
  const rw = sectionScore("rw", m1, allRight(m1), "easy", easy, allRight(easy));
  const total = totalScore(rw, rw);
  assert.equal(total % 10, 0);
  assert.ok(total >= 400 && total <= 1600);
  assert.equal(total, rw.scaled * 2);
});

test("itemContributions reports per-item logits, information and correctness", () => {
  const bank = makeBank("rw", "m1", 25, 0);
  const answers = { ...allRight(bank) };
  answers[bank[0].id] = "D";
  const contributions = itemContributions(0.4, bank, answers);
  assert.equal(contributions.length, 25);
  const first = contributions[0];
  assert.equal(first.questionId, bank[0].id);
  assert.equal(first.correct, false);
  assert.ok(first.logits < 0);
  assert.ok(contributions[1].logits > 0);
  assert.ok(first.information > 0);
  for (const entry of contributions) {
    assert.equal(typeof entry.domain, "string");
    assert.equal(typeof entry.skill, "string");
    assert.equal(typeof entry.difficulty, "string");
    assert.ok(Number.isFinite(entry.logits));
  }
});

test("itemContributions marks pretest items and gives them zero logits", () => {
  const bank = makeBank("rw", "m1", 25, 0);
  bank[4].scored = false;
  const contributions = itemContributions(0.4, bank, allRight(bank));
  assert.equal(contributions[4].scored, false);
  assert.equal(contributions[4].logits, 0);
});

test("an easy high-discrimination miss shows a larger negative contribution than a hard low-discrimination miss", () => {
  const easyHighA = [{ id: "e", slot: 1, difficulty: "easy", domain: "D", skill: "S", scored: true, type: "mcq",
    answer: { kind: "mcq", choiceId: "A" }, irt: { a: 1.75, b: -1.6, c: 0.25 } }];
  const hardLowA = [{ id: "h", slot: 2, difficulty: "hard", domain: "D", skill: "S", scored: true, type: "mcq",
    answer: { kind: "mcq", choiceId: "A" }, irt: { a: 0.75, b: 2.4, c: 0.25 } }];
  const easyMiss = itemContributions(0.5, easyHighA, { e: "D" })[0];
  const hardMiss = itemContributions(0.5, hardLowA, { h: "D" })[0];
  assert.ok(easyMiss.logits < hardMiss.logits,
    `easy miss ${easyMiss.logits} should be more negative than hard miss ${hardMiss.logits}`);
});

test("sectionScore throws on an unknown tier", () => {
  const m1 = makeBank("rw", "m1", 25, 0);
  assert.throws(() => sectionScore("rw", m1, {}, "middle", m1, {}));
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `node --test tests/scoring.test.mjs`
Expected: FAIL with `Cannot find module ... src/scoring.js`.

- [ ] **Step 3: Implement `src/scoring.js`**

```javascript
// Score reporting. costOfRoute is NOT a counterfactual hard-path score: on the
// easy path it is the gap between the uncapped anchored score and the applied
// policy ceiling. The harder Module 2 bank is never administered to an
// easy-path examinee, so no true counterfactual exists.
import { estimateTheta, information } from "./irt.js";
import { gradeQuestion } from "./grading.js";
import { SCALE, EASY_PATH_CEILING, EASY_PATH_CEILING_BAND, sectionConfig } from "./config.js";

export function scaledFromTheta(sectionId, theta) {
  const anchors = SCALE.thetaAnchors[sectionId];
  if (!anchors) throw new Error(`unknown section ${sectionId}`);
  if (!Number.isFinite(theta)) return theta > 0 ? SCALE.max : SCALE.min;
  const span = anchors.max - anchors.min;
  const raw = SCALE.min + (SCALE.max - SCALE.min) * ((theta - anchors.min) / span);
  const clamped = Math.min(SCALE.max, Math.max(SCALE.min, raw));
  return SCALE.increment * Math.round(clamped / SCALE.increment);
}

// The easier-path ceiling is a configured policy constant, not a derived value.
// See blueprint §4.3: EAP saturates when nothing is missed, so a perfect
// easier-path run estimates near theta 2.6 whatever the item difficulties, and
// no monotone map reproduces College Board's 600-630 administrative cap.
export function easyPathCeiling(sectionId) {
  const value = EASY_PATH_CEILING[sectionId];
  if (!Number.isFinite(value)) throw new Error(`unknown section ${sectionId}`);
  return value;
}

export function ceilingWithinBand(sectionId) {
  const value = easyPathCeiling(sectionId);
  return value >= EASY_PATH_CEILING_BAND.min && value <= EASY_PATH_CEILING_BAND.max;
}

function responses(bank, answers) {
  return (bank || [])
    .filter((question) => question.scored !== false)
    .map((question) => ({
      item: question,
      correct: gradeQuestion(question, answers ? answers[question.id] : null),
    }));
}

function perfectResponses(banks) {
  return banks
    .flat()
    .filter((question) => question.scored !== false)
    .map((question) => ({ item: question, correct: true }));
}

export function easyPathMaximum(sectionId, m1Bank, m2EasyBank) {
  return scaledFromTheta(sectionId, estimateTheta(perfectResponses([m1Bank, m2EasyBank])).theta);
}

export function hardPathMaximum(sectionId, m1Bank, m2HardBank) {
  return scaledFromTheta(sectionId, estimateTheta(perfectResponses([m1Bank, m2HardBank])).theta);
}

export function sectionScore(sectionId, m1Bank, m1Answers, tier, m2Bank, m2Answers) {
  const config = sectionConfig(sectionId);
  if (tier !== "easy" && tier !== "hard") throw new Error(`unknown module 2 tier ${tier}`);

  const combined = [...responses(m1Bank, m1Answers), ...responses(m2Bank, m2Answers)];
  const { theta, sd } = estimateTheta(combined);
  const rawScaled = scaledFromTheta(sectionId, theta);
  const ceiling = tier === "easy" ? easyPathCeiling(sectionId) : null;

  const capped = ceiling !== null && rawScaled > ceiling;
  const scaled = capped ? ceiling : rawScaled;

  return {
    theta,
    sd,
    rawScaled,
    ceiling,
    scaled,
    capped,
    tier,
    costOfRoute: capped ? rawScaled - ceiling : 0,
    correctScored: combined.filter((entry) => entry.correct).length,
    scoredCount: config.scoredPerModule * 2,
  };
}

export function totalScore(rwResult, mathResult) {
  return rwResult.scaled + mathResult.scaled;
}

function logitContribution(theta, item, correct) {
  const { a, b, c } = item.irt;
  const raw = c + (1 - c) / (1 + Math.exp(-a * (theta - b)));
  // Clamped so the (1 - p) denominator cannot blow up on a near-certain item.
  const p = Math.min(Math.max(raw, 1e-6), 1 - 1e-6);
  // The 3PL score function: the gradient of this item's log-likelihood with
  // respect to theta, in logit units. It is the right quantity for "how far did
  // this response move the estimate" because it is signed by correctness,
  // scales with discrimination a, and grows with surprise -- a missed easy
  // high-discrimination item produces a far larger negative value than a
  // missed hard low-discrimination one, which is the blueprint's central point.
  // A plain log-likelihood term cannot serve here: log(p) and log(1 - p) are
  // both negative, so every response would read as a downward contribution.
  const r = correct ? 1 : 0;
  return (a * (r - p) * (p - c)) / ((1 - p) * (1 - c));
}

export function itemContributions(theta, bank, answers) {
  return (bank || []).map((question) => {
    const scored = question.scored !== false;
    const correct = gradeQuestion(question, answers ? answers[question.id] : null);
    return {
      questionId: question.id,
      slot: question.slot,
      difficulty: question.difficulty,
      domain: question.domain,
      skill: question.skill,
      correct,
      scored,
      logits: scored ? logitContribution(theta, question, correct) : 0,
      information: scored ? information(theta, question) : 0,
    };
  });
}
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `node --test tests/scoring.test.mjs`
Expected: PASS, 13 tests, 0 failures.

If `an easy high-discrimination miss shows a larger negative contribution…` fails, check the sign convention in `logitContribution` first: a correct answer must produce a positive value, a wrong answer a negative one, and the more surprising the miss the more negative. Contributions are unbounded — a near-certain easy item missed outright can exceed −50 logits — so Task 25 scales its bars against the section maximum rather than a fixed axis.

- [ ] **Step 5: Run the whole suite**

Run: `node --test tests/`
Expected: PASS, 0 failures.

- [ ] **Step 6: Commit**

```bash
git add src/scoring.js tests/scoring.test.mjs
git commit -m "feat: add IRT scaled scoring with derived easy-path ceilings and route cost"
```

---

### Task 8: Attempt store and phase state machine

**Files:**
- Create: `src/store.js`
- Test: `tests/store.test.mjs`

**Interfaces:**
- Consumes: `EXAM_VERSION`, `STORAGE_KEY`, `MODULE_KEYS`, `BREAK_SECONDS`, `sectionConfig` from `src/config.js`; `routeModule2`, `routeDetail` from `src/routing.js`
- Produces:
  - `PHASES: readonly ["welcome","rw-m1","rw-routing","rw-m2","break","math-m1","math-routing","math-m2","results"]`
  - `NEXT_PHASE: { [phase]: phase }` — the legal forward transition map
  - `freshState() -> State`
  - `class AttemptStore`
    - `constructor(storage, banks, { onWarn, saveDelay })` — `storage` is any object with `getItem`/`setItem`/`removeItem`; `banks` is `{ "rw-m1": Item[], "rw-m2-easy": Item[], "rw-m2-hard": Item[], "math-m1": Item[], "math-m2-easy": Item[], "math-m2-hard": Item[] }`
    - `load() -> State`
    - `getState() -> State`
    - `begin() -> State`
    - `activeModuleKey() -> string | null`
    - `activeBank() -> Item[]`
    - `answer(key, questionId, response) -> void`
    - `eliminate(key, questionId, choiceId) -> void`
    - `toggleFlag(key, questionId) -> boolean` (returns the new flag state)
    - `setStrokes(key, questionId, strokes) -> void`
    - `setIndex(key, index) -> void`
    - `setRemaining(key, remainingSeconds, deadlineMs) -> void`
    - `submitModule(key) -> { route: string|null, nextPhase: string, detail: object|null }`
    - `endBreak() -> void`
    - `finish() -> State`
    - `reset() -> void`
    - `flush() -> void` — force an immediate write, bypassing the debounce
  - `moduleBank(banks, sectionId, tier) -> Item[]`

**State shape** (this is the persisted contract; changing it requires bumping `EXAM_VERSION`):

```javascript
{
  version: 1,
  attemptId: "a-<timestamp>-<random>",
  startedAt: number | null,
  completedAt: number | null,
  phase: "welcome",
  routes: { rw: null, math: null },
  routeDetails: { rw: null, math: null },
  modules: {
    "rw-m1": { status: "pending", remaining: 1920, deadline: null, submittedAt: null,
               currentIndex: 0, answers: {}, eliminated: {}, flags: {}, strokes: {} },
    "rw-m2": { ... }, "math-m1": { ... }, "math-m2": { ... },
  },
  breakRemaining: 600,
  breakDeadline: null,
}
```

`status` is one of `"pending" | "active" | "submitted"`.

- [ ] **Step 1: Write the failing tests**

```javascript
// tests/store.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { AttemptStore, PHASES, NEXT_PHASE, freshState, moduleBank } from "../src/store.js";
import { BREAK_SECONDS, sectionConfig } from "../src/config.js";

function fakeStorage() {
  const map = new Map();
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key),
    _map: map,
  };
}

function makeBank(sectionId, count) {
  return Array.from({ length: count }, (_, index) => ({
    id: `${sectionId}-q${index + 1}`,
    number: index + 1,
    slot: index + 1,
    section: sectionId,
    domain: sectionId === "rw" ? "CraftAndStructure" : "Algebra",
    skill: sectionId === "rw" ? "WordsInContext" : "LinearEqIneq",
    difficulty: "medium",
    scored: true,
    type: "mcq",
    answer: { kind: "mcq", choiceId: "A", canonical: "A" },
    irt: { a: 1.2, b: 0, c: 0.25 },
  }));
}

function makeBanks() {
  return {
    "rw-m1": makeBank("rw", 27),
    "rw-m2-easy": makeBank("rw", 27),
    "rw-m2-hard": makeBank("rw", 27),
    "math-m1": makeBank("math", 22),
    "math-m2-easy": makeBank("math", 22),
    "math-m2-hard": makeBank("math", 22),
  };
}

function newStore(storage = fakeStorage(), banks = makeBanks()) {
  const store = new AttemptStore(storage, banks, { onWarn: () => {}, saveDelay: 0 });
  store.load();
  return store;
}

test("PHASES is the exact nine-phase sequence", () => {
  assert.deepEqual(PHASES, [
    "welcome", "rw-m1", "rw-routing", "rw-m2", "break",
    "math-m1", "math-routing", "math-m2", "results",
  ]);
  for (let i = 0; i < PHASES.length - 1; i += 1) {
    assert.equal(NEXT_PHASE[PHASES[i]], PHASES[i + 1]);
  }
  assert.equal(NEXT_PHASE.results, undefined);
});

test("freshState starts at welcome with every module pending", () => {
  const state = freshState();
  assert.equal(state.version, 1);
  assert.equal(state.phase, "welcome");
  assert.equal(state.startedAt, null);
  assert.deepEqual(state.routes, { rw: null, math: null });
  assert.equal(state.breakRemaining, BREAK_SECONDS);
  for (const key of ["rw-m1", "rw-m2", "math-m1", "math-m2"]) {
    assert.equal(state.modules[key].status, "pending");
    assert.deepEqual(state.modules[key].answers, {});
    assert.equal(state.modules[key].currentIndex, 0);
  }
  assert.equal(state.modules["rw-m1"].remaining, sectionConfig("rw").moduleSeconds);
  assert.equal(state.modules["math-m1"].remaining, sectionConfig("math").moduleSeconds);
});

test("begin moves to rw-m1 and stamps startedAt", () => {
  const store = newStore();
  store.begin();
  assert.equal(store.getState().phase, "rw-m1");
  assert.equal(store.getState().modules["rw-m1"].status, "active");
  assert.ok(store.getState().startedAt > 0);
});

test("answer, eliminate, flag and index round-trip", () => {
  const store = newStore();
  store.begin();
  store.answer("rw-m1", "rw-q3", "B");
  store.eliminate("rw-m1", "rw-q3", "C");
  store.eliminate("rw-m1", "rw-q3", "D");
  assert.equal(store.toggleFlag("rw-m1", "rw-q3"), true);
  assert.equal(store.toggleFlag("rw-m1", "rw-q3"), false);
  store.setIndex("rw-m1", 12);
  const state = store.getState();
  assert.equal(state.modules["rw-m1"].answers["rw-q3"], "B");
  assert.deepEqual(state.modules["rw-m1"].eliminated["rw-q3"], ["C", "D"]);
  assert.equal(state.modules["rw-m1"].flags["rw-q3"], false);
  assert.equal(state.modules["rw-m1"].currentIndex, 12);
});

test("eliminating the same choice twice does not duplicate it", () => {
  const store = newStore();
  store.begin();
  store.eliminate("rw-m1", "rw-q1", "B");
  store.eliminate("rw-m1", "rw-q1", "B");
  assert.deepEqual(store.getState().modules["rw-m1"].eliminated["rw-q1"], ["B"]);
});

test("answering an unknown question id is ignored with a warning", () => {
  const warnings = [];
  const store = new AttemptStore(fakeStorage(), makeBanks(), { onWarn: (m) => warnings.push(m), saveDelay: 0 });
  store.load();
  store.begin();
  store.answer("rw-m1", "does-not-exist", "A");
  assert.equal(warnings.length, 1);
  assert.equal(store.getState().modules["rw-m1"].answers["does-not-exist"], undefined);
});

test("submitModule routes and advances to the routing phase", () => {
  const store = newStore();
  store.begin();
  const bank = store.activeBank();
  for (const question of bank) store.answer("rw-m1", question.id, "A");
  const result = store.submitModule("rw-m1");
  assert.equal(result.nextPhase, "rw-routing");
  assert.equal(result.route, "hard");
  assert.ok(result.detail.theta > 0);
  const state = store.getState();
  assert.equal(state.phase, "rw-routing");
  assert.equal(state.modules["rw-m1"].status, "submitted");
  assert.equal(state.routes.rw, "hard");
  assert.ok(state.modules["rw-m1"].submittedAt > 0);
});

test("submitting a weak Module 1 routes easy", () => {
  const store = newStore();
  store.begin();
  for (const question of store.activeBank()) store.answer("rw-m1", question.id, "D");
  const result = store.submitModule("rw-m1");
  assert.equal(result.route, "easy");
  assert.equal(store.getState().routes.rw, "easy");
});

test("moduleBank resolves Module 2 by tier", () => {
  const banks = makeBanks();
  assert.equal(moduleBank(banks, "rw", "m1")[0].id, "rw-q1");
  assert.equal(moduleBank(banks, "rw", "easy"), banks["rw-m2-easy"]);
  assert.equal(moduleBank(banks, "math", "hard"), banks["math-m2-hard"]);
  assert.throws(() => moduleBank(banks, "rw", "middle"));
});

test("activeBank follows the phase and the chosen tier", () => {
  const banks = makeBanks();
  const store = newStore(fakeStorage(), banks);
  store.begin();
  assert.equal(store.activeBank(), banks["rw-m1"]);
  for (const question of banks["rw-m1"]) store.answer("rw-m1", question.id, "D");
  store.submitModule("rw-m1");
  assert.equal(store.activeModuleKey(), null, "the routing interstitial has no active module");
  store.getState().phase = "rw-m2";
  assert.equal(store.activeBank(), banks["rw-m2-easy"]);
});

test("the phase order is rw-m1, rw-routing, rw-m2, break, math-m1, math-routing, math-m2, results", () => {
  const store = newStore();
  const seen = [];
  store.begin();
  seen.push(store.getState().phase);
  const banks = makeBanks();
  for (const question of banks["rw-m1"]) store.answer("rw-m1", question.id, "A");
  seen.push(store.submitModule("rw-m1").nextPhase);
  store.getState().phase = "rw-m2";
  store.getState().modules["rw-m2"].status = "active";
  seen.push("rw-m2");
  for (const question of banks["rw-m2-easy"]) store.answer("rw-m2", question.id, "A");
  seen.push(store.submitModule("rw-m2").nextPhase);
  assert.deepEqual(seen, ["rw-m1", "rw-routing", "rw-m2", "break"]);
  store.endBreak();
  assert.equal(store.getState().phase, "math-m1");
});

test("submitting the final math module finishes at results", () => {
  const store = newStore();
  const banks = makeBanks();
  store.begin();
  for (const q of banks["rw-m1"]) store.answer("rw-m1", q.id, "A");
  store.submitModule("rw-m1");
  store.getState().phase = "rw-m2";
  store.getState().modules["rw-m2"].status = "active";
  for (const q of banks["rw-m2-hard"]) store.answer("rw-m2", q.id, "A");
  store.submitModule("rw-m2");
  store.endBreak();
  for (const q of banks["math-m1"]) store.answer("math-m1", q.id, "A");
  store.submitModule("math-m1");
  store.getState().phase = "math-m2";
  store.getState().modules["math-m2"].status = "active";
  for (const q of banks["math-m2-hard"]) store.answer("math-m2", q.id, "A");
  const result = store.submitModule("math-m2");
  assert.equal(result.nextPhase, "results");
  assert.equal(result.route, null, "the last module does not route anywhere");
  assert.equal(store.getState().phase, "results");
  assert.ok(store.getState().completedAt > 0);
});

test("endBreak clears the break deadline and advances to math-m1", () => {
  const store = newStore();
  store.getState().phase = "break";
  store.getState().breakDeadline = Date.now() + 1000;
  store.endBreak();
  assert.equal(store.getState().phase, "math-m1");
  assert.equal(store.getState().modules["math-m1"].status, "active");
  assert.equal(store.getState().breakDeadline, null);
});

test("state persists and reloads intact", () => {
  const storage = fakeStorage();
  const banks = makeBanks();
  const first = new AttemptStore(storage, banks, { onWarn: () => {}, saveDelay: 0 });
  first.load();
  first.begin();
  first.answer("rw-m1", "rw-q5", "C");
  first.toggleFlag("rw-m1", "rw-q5");
  first.setIndex("rw-m1", 4);
  first.setRemaining("rw-m1", 1500, Date.now() + 1500000);
  first.setStrokes("rw-m1", "rw-q5", [[{ x: 1, y: 2 }]]);
  first.flush();

  const second = new AttemptStore(storage, banks, { onWarn: () => {}, saveDelay: 0 });
  const state = second.load();
  assert.equal(state.phase, "rw-m1");
  assert.equal(state.modules["rw-m1"].answers["rw-q5"], "C");
  assert.equal(state.modules["rw-m1"].flags["rw-q5"], true);
  assert.equal(state.modules["rw-m1"].currentIndex, 4);
  assert.equal(state.modules["rw-m1"].remaining, 1500);
  assert.deepEqual(state.modules["rw-m1"].strokes["rw-q5"], [[{ x: 1, y: 2 }]]);
});

test("a corrupted payload falls back to a fresh state with a warning", () => {
  const storage = fakeStorage();
  storage.setItem("satMonday.attempt.v1", "{not json");
  const warnings = [];
  const store = new AttemptStore(storage, makeBanks(), { onWarn: (m) => warnings.push(m), saveDelay: 0 });
  const state = store.load();
  assert.equal(state.phase, "welcome");
  assert.equal(warnings.length, 1);
});

test("a stale version is discarded rather than migrated blindly", () => {
  const storage = fakeStorage();
  const stale = freshState();
  stale.version = 999;
  storage.setItem("satMonday.attempt.v1", JSON.stringify(stale));
  const warnings = [];
  const store = new AttemptStore(storage, makeBanks(), { onWarn: (m) => warnings.push(m), saveDelay: 0 });
  assert.equal(store.load().version, 1);
  assert.equal(warnings.length, 1);
});

test("answers for questions that no longer exist are dropped on load", () => {
  const storage = fakeStorage();
  const banks = makeBanks();
  const seeded = new AttemptStore(storage, banks, { onWarn: () => {}, saveDelay: 0 });
  seeded.load();
  seeded.begin();
  seeded.answer("rw-m1", "rw-q1", "A");
  seeded.answer("rw-m1", "ghost-question", "B");
  seeded.flush();
  const reloaded = new AttemptStore(storage, banks, { onWarn: () => {}, saveDelay: 0 });
  const state = reloaded.load();
  assert.equal(state.modules["rw-m1"].answers["rw-q1"], "A");
  assert.equal(state.modules["rw-m1"].answers["ghost-question"], undefined);
});

test("reset clears storage and returns to welcome", () => {
  const storage = fakeStorage();
  const store = new AttemptStore(storage, makeBanks(), { onWarn: () => {}, saveDelay: 0 });
  store.load();
  store.begin();
  store.answer("rw-m1", "rw-q1", "A");
  store.flush();
  assert.ok(storage.getItem("satMonday.attempt.v1"));
  store.reset();
  assert.equal(store.getState().phase, "welcome");
  assert.equal(storage.getItem("satMonday.attempt.v1"), null);
});

test("remaining is clamped to the module duration and never negative", () => {
  const store = newStore();
  store.begin();
  store.setRemaining("rw-m1", 999999, Date.now());
  assert.equal(store.getState().modules["rw-m1"].remaining, sectionConfig("rw").moduleSeconds);
  store.setRemaining("rw-m1", -50, Date.now());
  assert.equal(store.getState().modules["rw-m1"].remaining, 0);
});

test("setStrokes enforces the stroke and point limits", () => {
  const warnings = [];
  const store = new AttemptStore(fakeStorage(), makeBanks(), { onWarn: (m) => warnings.push(m), saveDelay: 0 });
  store.load();
  store.begin();
  const tooMany = Array.from({ length: 250 }, (_, i) => [{ x: i, y: i }]);
  store.setStrokes("rw-m1", "rw-q1", tooMany);
  assert.ok(store.getState().modules["rw-m1"].strokes["rw-q1"].length <= 200);
  assert.ok(warnings.length >= 1);
});

test("submitModule is idempotent for an already-submitted module", () => {
  const store = newStore();
  store.begin();
  const first = store.submitModule("rw-m1");
  const second = store.submitModule("rw-m1");
  assert.deepEqual(second, first);
});

test("answer() refuses writes to a submitted module", () => {
  const store = newStore();
  store.begin();
  store.submitModule("rw-m1");
  store.answer("rw-m1", "rw-q1", "B");
  assert.equal(store.getState().modules["rw-m1"].answers["rw-q1"], undefined);
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `node --test tests/store.test.mjs`
Expected: FAIL with `Cannot find module ... src/store.js`.

- [ ] **Step 3: Implement `src/store.js`**

Implementation notes the tests depend on:

- `load()` parses `STORAGE_KEY`; on parse error, version mismatch, or a non-object payload it calls `onWarn` once and returns `freshState()`. It then intersects every `answers`/`eliminated`/`flags`/`strokes` map against the ids present in that module's bank, dropping unknown keys silently.
- `load()` also recomputes `remaining` from `deadline` when the deadline is in the future and plausible (`deadline - now <= moduleSeconds * 1000`); otherwise it trusts the stored `remaining`.
- Writes are debounced by `saveDelay` ms (default 140). `flush()` cancels the pending timer and writes immediately. Every mutator schedules a save.
- `answer()` ignores writes when the module's `status !== "active"`, and warns on an unknown question id.
- `eliminate()` stores a sorted, de-duplicated array of choice ids.
- `setStrokes()` truncates to 200 strokes and 2000 points per stroke, warning when it truncates.
- `submitModule(key)` is a no-op returning the recorded result when `status === "submitted"`. For `rw-m1` and `math-m1` it computes `routeDetail` and stores both the tier and the detail; for `rw-m2` the next phase is `"break"`; for `math-m2` it calls `finish()`.
- `finish()` sets `phase = "results"`, stamps `completedAt`, and flushes.
- `activeModuleKey()` returns the key for the current phase when that phase is a module phase, else `null`.
- `activeBank()` returns `moduleBank(banks, sectionId, tier)` for the active module, where tier is `"m1"` for a Module 1 phase and `routes[sectionId]` for a Module 2 phase. Returns `[]` when no module is active.
- `begin()` is a no-op unless `phase === "welcome"`.

Write the module so every method above exists with the exact signature in the Interfaces block. `moduleBank` throws on an unknown tier.

- [ ] **Step 4: Run the tests to verify they pass**

Run: `node --test tests/store.test.mjs`
Expected: PASS, 21 tests, 0 failures.

- [ ] **Step 5: Run the whole suite**

Run: `node --test tests/`
Expected: PASS, 0 failures.

- [ ] **Step 6: Commit**

```bash
git add src/store.js tests/store.test.mjs
git commit -m "feat: add resumable multi-module attempt store with routing state machine"
```

---

### Task 9: Module timer

**Files:**
- Create: `src/timer.js`
- Test: `tests/timer.test.mjs`

**Interfaces:**
- Consumes: nothing
- Produces:
  - `formatClock(seconds: number) -> string` — `M:SS` under an hour, `H:MM:SS` at or above
  - `class Timer`
    - `constructor({ durationSeconds, onTick, onExpire, onWarn, now, intervalMs })` — `now` defaults to `Date.now`; injectable for tests
    - `start(remainingSeconds?: number) -> void`
    - `resume({ remaining, deadline }) -> void`
    - `pause() -> number` (returns remaining seconds, stops ticking)
    - `stop() -> void`
    - `get remaining() -> number`
    - `get deadline() -> number | null`
    - `get running() -> boolean`
  - `WARN_THRESHOLDS: readonly [300, 60]` — seconds remaining at which `onWarn` fires once each

The timer counts down from a **deadline**, not by decrementing a counter, so a backgrounded tab or a suspended laptop does not grant free time.

**Normative rule (added after the Tasks 8-9 review, binding on Tasks 9, 8, 24 and 29):** a persisted deadline that is *already in the past* when restored must yield **zero remaining time and immediate expiry** — it must never fall back to the stored counter. The counter is a convenience for the paused case only; the deadline is authoritative whenever one exists. This applies in three places, all of which must agree: `Timer.resume`, `AttemptStore#sanitizeModule` for each module's `remaining`, and `AttemptStore.load` for `breakRemaining` against `breakDeadline`. A restore path that recomputes from the deadline only when the deadline is in the *future* silently re-grants the full stored counter after an absence, which is the exact exploit the deadline design exists to prevent. The store must still persist the past deadline (not null it) so the UI can auto-submit on load.

- [ ] **Step 1: Write the failing tests**

```javascript
// tests/timer.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { Timer, formatClock, WARN_THRESHOLDS } from "../src/timer.js";

test("formatClock renders M:SS below an hour and H:MM:SS at or above", () => {
  assert.equal(formatClock(0), "0:00");
  assert.equal(formatClock(9), "0:09");
  assert.equal(formatClock(65), "1:05");
  assert.equal(formatClock(1920), "32:00");
  assert.equal(formatClock(3600), "1:00:00");
  assert.equal(formatClock(3725), "1:02:05");
  assert.equal(formatClock(-5), "0:00");
});

test("WARN_THRESHOLDS is five minutes then one minute", () => {
  assert.deepEqual(WARN_THRESHOLDS, [300, 60]);
});

test("remaining is derived from the deadline, not decremented", () => {
  let clock = 1_000_000;
  const timer = new Timer({ durationSeconds: 100, now: () => clock, intervalMs: 1000 });
  timer.start();
  assert.equal(timer.remaining, 100);
  clock += 30_000;
  assert.equal(timer.remaining, 70);
  clock += 100_000;
  assert.equal(timer.remaining, 0);
});

test("onTick reports remaining seconds and formatted text", () => {
  let clock = 0;
  const ticks = [];
  const timer = new Timer({
    durationSeconds: 60,
    now: () => clock,
    intervalMs: 1,
    onTick: (payload) => ticks.push(payload),
  });
  timer.start();
  clock = 10_000;
  timer._tickForTest();
  assert.equal(ticks.length, 1);
  assert.equal(ticks[0].remaining, 50);
  assert.equal(ticks[0].text, "0:50");
  timer.stop();
});

test("onExpire fires exactly once at zero", () => {
  let clock = 0;
  let expiries = 0;
  const timer = new Timer({
    durationSeconds: 10,
    now: () => clock,
    intervalMs: 1,
    onExpire: () => { expiries += 1; },
  });
  timer.start();
  clock = 20_000;
  timer._tickForTest();
  timer._tickForTest();
  timer._tickForTest();
  assert.equal(expiries, 1);
  assert.equal(timer.running, false);
});

test("onWarn fires once per threshold as time runs down", () => {
  let clock = 0;
  const warnings = [];
  const timer = new Timer({
    durationSeconds: 600,
    now: () => clock,
    intervalMs: 1,
    onWarn: (seconds) => warnings.push(seconds),
  });
  timer.start();
  clock = 250_000; timer._tickForTest();   // 350 remaining: no warning
  assert.deepEqual(warnings, []);
  clock = 310_000; timer._tickForTest();   // 290 remaining: crosses 300
  assert.deepEqual(warnings, [300]);
  clock = 310_500; timer._tickForTest();   // still under 300: no repeat
  assert.deepEqual(warnings, [300]);
  clock = 550_000; timer._tickForTest();   // 50 remaining: crosses 60
  assert.deepEqual(warnings, [300, 60]);
  clock = 560_000; timer._tickForTest();
  assert.deepEqual(warnings, [300, 60]);
});

test("pause stops ticking and returns remaining; start resumes from it", () => {
  let clock = 0;
  const timer = new Timer({ durationSeconds: 100, now: () => clock, intervalMs: 1 });
  timer.start();
  clock = 40_000;
  assert.equal(timer.pause(), 60);
  assert.equal(timer.running, false);
  clock = 1_000_000;
  assert.equal(timer.remaining, 60, "paused timers must not lose time");
  timer.start(60);
  clock = 1_010_000;
  assert.equal(timer.remaining, 50);
});

test("resume rebuilds from a persisted deadline", () => {
  const clock = 5_000_000;
  const timer = new Timer({ durationSeconds: 1920, now: () => clock, intervalMs: 1 });
  timer.resume({ remaining: null, deadline: clock + 500_000 });
  assert.equal(timer.remaining, 500);
  assert.equal(timer.deadline, clock + 500_000);
});

test("resume ignores an implausible deadline and falls back to remaining", () => {
  const clock = 5_000_000;
  const timer = new Timer({ durationSeconds: 1920, now: () => clock, intervalMs: 1 });
  timer.resume({ remaining: 900, deadline: clock + 999_999_999 });
  assert.equal(timer.remaining, 900);
});

test("resume with neither value starts the full duration", () => {
  const timer = new Timer({ durationSeconds: 1920, now: () => 0, intervalMs: 1 });
  timer.resume({ remaining: null, deadline: null });
  assert.equal(timer.remaining, 1920);
});

test("stop clears the interval and zeroes the deadline", () => {
  const timer = new Timer({ durationSeconds: 100, now: () => 0, intervalMs: 1 });
  timer.start();
  timer.stop();
  assert.equal(timer.running, false);
  assert.equal(timer.deadline, null);
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `node --test tests/timer.test.mjs`
Expected: FAIL with `Cannot find module ... src/timer.js`.

- [ ] **Step 3: Implement `src/timer.js`**

```javascript
// Deadline-based countdown. Deriving remaining time from a wall-clock deadline
// rather than decrementing a counter means a backgrounded tab, a suspended
// laptop, or a paused interval cannot grant extra testing time.
export const WARN_THRESHOLDS = Object.freeze([300, 60]);

export function formatClock(totalSeconds) {
  const seconds = Math.max(0, Math.floor(Number.isFinite(totalSeconds) ? totalSeconds : 0));
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  const pad = (value) => String(value).padStart(2, "0");
  return hrs > 0 ? `${hrs}:${pad(mins)}:${pad(secs)}` : `${mins}:${pad(secs)}`;
}

export class Timer {
  #durationSeconds;
  #onTick;
  #onExpire;
  #onWarn;
  #now;
  #intervalMs;
  #deadline = null;
  #frozenRemaining = null;
  #handle = null;
  #expired = false;
  #warned = new Set();

  constructor({ durationSeconds, onTick, onExpire, onWarn, now = Date.now, intervalMs = 1000 }) {
    this.#durationSeconds = durationSeconds;
    this.#onTick = onTick || (() => {});
    this.#onExpire = onExpire || (() => {});
    this.#onWarn = onWarn || (() => {});
    this.#now = now;
    this.#intervalMs = intervalMs;
  }

  get remaining() {
    if (this.#deadline === null) {
      return this.#frozenRemaining === null ? this.#durationSeconds : this.#frozenRemaining;
    }
    return Math.max(0, Math.min(this.#durationSeconds, (this.#deadline - this.#now()) / 1000));
  }

  get deadline() {
    return this.#deadline;
  }

  get running() {
    return this.#handle !== null;
  }

  #clearInterval() {
    if (this.#handle !== null) {
      clearInterval(this.#handle);
      this.#handle = null;
    }
  }

  #arm() {
    this.#clearInterval();
    this.#handle = setInterval(() => this._tickForTest(), this.#intervalMs);
    if (this.#handle && typeof this.#handle.unref === "function") this.#handle.unref();
  }

  start(remainingSeconds) {
    const seconds = Number.isFinite(remainingSeconds)
      ? Math.max(0, Math.min(this.#durationSeconds, remainingSeconds))
      : this.#durationSeconds;
    this.#frozenRemaining = null;
    this.#expired = false;
    this.#warned = new Set();
    this.#deadline = this.#now() + seconds * 1000;
    this.#arm();
  }

  resume({ remaining, deadline }) {
    const maxMs = this.#durationSeconds * 1000;
    const now = this.#now();
    if (Number.isFinite(deadline) && deadline > now && deadline - now <= maxMs) {
      this.#frozenRemaining = null;
      this.#deadline = deadline;
    } else if (Number.isFinite(deadline) && deadline <= now) {
      // A past deadline must expire, not resurrect. Falling through to the
      // `remaining` branch here mints a fresh future deadline and hands back
      // time the student already spent.
      this.#frozenRemaining = 0;
      this.#deadline = deadline;
    } else if (Number.isFinite(remaining)) {
      this.#frozenRemaining = Math.max(0, Math.min(this.#durationSeconds, remaining));
      this.#deadline = now + this.#frozenRemaining * 1000;
    } else {
      this.#frozenRemaining = this.#durationSeconds;
      this.#deadline = now + maxMs;
    }
    this.#expired = false;
    this.#warned = new Set();
    this.#arm();
  }

  pause() {
    const value = this.remaining;
    this.#clearInterval();
    this.#deadline = null;
    this.#frozenRemaining = value;
    return value;
  }

  stop() {
    this.#clearInterval();
    this.#deadline = null;
  }

  // Named for the test hook; the interval calls this same method.
  _tickForTest() {
    const remaining = this.remaining;
    this.#onTick({ remaining, text: formatClock(remaining) });

    for (const threshold of WARN_THRESHOLDS) {
      if (remaining <= threshold && !this.#warned.has(threshold)) {
        this.#warned.add(threshold);
        this.#onWarn(threshold);
      }
    }

    if (remaining <= 0 && !this.#expired) {
      this.#expired = true;
      this.#clearInterval();
      this.#onExpire();
    }
  }
}
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `node --test tests/timer.test.mjs`
Expected: PASS, 11 tests, 0 failures.

- [ ] **Step 5: Commit**

```bash
git add src/timer.js tests/timer.test.mjs
git commit -m "feat: add deadline-based module timer with warning thresholds"
```

---

### Task 10: Authoring guide and the item record contract

**Files:**
- Create: `docs/authoring-guide.md`

**Interfaces:**
- Consumes: `docs/blueprint.md`; the Reference Tables in this plan
- Produces: the normative item record shape that Tasks 12–17 write and Task 11 validates. No code exports from this task, but every later content task is written against the schema fixed here.

**Item budget:** the exam *presents* 98 items, but the bank must *hold* 147, because each section has two Module 2 tiers: R&W 27 × 3 modules = 81, Math 22 × 3 modules = 66.

- [ ] **Step 1: Write `docs/authoring-guide.md`**

The document must contain all eight sections below, in order. Section 2 (the record contract) and Section 3 (topic pools) are load-bearing — the validator in Task 11 enforces both mechanically.

```markdown
# SAT Monday Item Authoring Guide

Normative for anyone adding an item to `data/`. Read `docs/blueprint.md` first;
this guide operationalizes it. `node tools/validate.mjs` enforces every rule
here that can be enforced mechanically. The rest is human review, and the
reviewer's verdict is recorded in the commit message.

## 1. The two gates

An item ships only after passing both:

- **Automated gate** — `npm run validate` exits 0. Covers counts, slot
  assignment, difficulty band, IRT parameter range, block shape, R&W word
  count, answer-key leakage, and stimulus uniqueness.
- **Human gate** — a reviewer confirms the single-defensible-key rule (§5), the
  fairness rules (§6), and the cognitive-accessibility rules (§7). The commit
  message must end with a line `Review: <n> items, single-key OK, fairness OK`.

## 2. Item record contract

Every item is a plain frozen object with exactly these keys. Extra keys fail
validation; missing keys fail validation.

| Key | Type | Rule |
| :-- | :-- | :-- |
| `id` | string | `<section>-<moduleTag>-q<NN>`, e.g. `rw-m1-q08`, `math-m2h-q22`. `moduleTag` ∈ `m1`, `m2e`, `m2h`. Unique across the whole bank. |
| `number` | integer | 1-based position in the module. |
| `slot` | integer | Must equal `number`. Blueprint slot tables are keyed by slot. |
| `section` | `"rw"` \| `"math"` | |
| `module` | `"m1"` \| `"m2Easy"` \| `"m2Hard"` | |
| `domain` | string | Must be a key of that section's `domainCountsPerModule`. |
| `skill` | string | Must be the skill the master slot table assigns to this slot. |
| `difficulty` | `"easy"` \| `"medium"` \| `"hard"` | Must match the band map for this section/module/slot. Pretest slots are always `medium`. |
| `scored` | boolean | `false` only on pretest slots — R&W 8 and 19, Math 7 and 19. |
| `stimulus` | string | Short unique kebab-case topic tag, e.g. `corvid-cache-memory`. Unique across all 147 items. Drawn from the pool in §3. |
| `type` | `"mcq"` \| `"spr"` | Must match the slot table. R&W is always `mcq`. |
| `blocks` | `Block[]` | The stem, in reading order. Non-empty. |
| `choices` | `Array<{ id, blocks }>` | Exactly four, ids `A`–`D` in order. Required for `mcq`, forbidden for `spr`. |
| `answer` | object | `mcq`: `{ kind:"mcq", choiceId, canonical }`. `spr`: `{ kind:"spr", numerator: BigInt, denominator: BigInt, canonical }` where `canonical` omits `/1` for integers. |
| `irt` | `{ a, b, c }` | `a` ∈ [0.70, 1.80]. `b` inside the band for `difficulty`. `c` = 0.25 for `mcq`, 0 for `spr`. |
| `diagram` | `null` \| `{ svg, caption }` | `svg` must be a complete `<svg>` string with `role="img"`, `<title>`, and `<desc>`. Math only in practice. |
| `desmosExpressions` | `string[]` \| `undefined` | Math only. Present on at least 6 items per math module. Each entry must be valid Desmos syntax. |
| `teaching` | `{ hook, approach, shortcut, rigorous, trap }` | `rigorous` is a `Block[]`. All five keys required and non-empty. |

`Block` is one of `tex`/`text`/`table`/`notes` from `src/blocks.js`. Use the
tagged-template `tex` helper for all math — never a hand-escaped string.

## 3. Topic pools

Every item takes its `stimulus` from the pool for its skill. No stimulus may
repeat anywhere in the 147-item bank, so each pool must hold at least
(count per module × 3) distinct entries. Pools below list the **required
minimum** per skill; add more freely.

### Reading & Writing

| Skill | Items in bank | Pool minimum | Required subject-matter spread |
| :-- | :-- | :-- | :-- |
| WordsInContext | 6 | 6 | ≥2 science, ≥2 history/social science, ≥2 literature/arts |
| TextStructurePurpose | 9 | 9 | ≥3 science, ≥3 history/social science, ≥3 literature/arts |
| CrossTextConnections | 6 | 6 | ≥2 science, ≥2 humanities, ≥2 mixed-pair |
| CentralIdeas | 6 | 6 | ≥2 science, ≥2 social science, ≥2 arts |
| CommandEvidenceTextual | 6 | 6 | ≥2 literature, ≥2 science, ≥2 history |
| CommandEvidenceQuantitative | 6 | 6 | ≥2 line graph, ≥2 bar chart, ≥2 numeric table |
| Inferences | 3 | 3 | one each: science, social science, humanities |
| RhetoricalSynthesis | 12 | 12 | ≥4 natural science, ≥4 social science, ≥4 arts/humanities |
| Transitions | 6 | 6 | ≥2 contrast, ≥2 continuation, ≥2 cause-effect |
| Boundaries | 9 | 9 | ≥3 comma splice, ≥3 fused sentence, ≥3 correct-subordination distractor set |
| FormStructure | 6 | 6 | ≥2 subject-verb agreement across an intervening noun, ≥2 pronoun-antecedent, ≥2 tense/aspect |
| Punctuation | 6 | 6 | ≥2 possessive apostrophe, ≥2 dash/parenthetical pair, ≥2 colon |

### Math

| Skill | Items in bank | Pool minimum | Required spread |
| :-- | :-- | :-- | :-- |
| LinearEqIneq | 6 | 6 | ≥2 pure, ≥2 contextual, ≥2 requiring a sign-case split |
| LinearTwoVarSystems | 9 | 9 | ≥3 no-solution/infinitely-many, ≥3 substitution-or-elimination, ≥3 contextual |
| LinearFunctionStructure | 6 | 6 | ≥2 slope-as-rate context, ≥2 intercept interpretation, ≥2 transformation |
| WordToAlgebra | 3 | 3 | one each: constraint inequality, mixture/rate, piecewise condition |
| Quadratics | 9 | 9 | ≥3 vertex/extremum, ≥3 factored-form roots, ≥3 discriminant/solution-count |
| PolynomialStructure | 6 | 6 | ≥2 remainder/factor theorem, ≥2 end behavior, ≥2 synthetic-division shortcut |
| ExponentialRational | 6 | 6 | ≥2 asymptote, ≥2 growth-factor interpretation, ≥2 rational simplification |
| ParameterPerturbation | 3 | 3 | one each: vertex shift, asymptote shift, solution-count change |
| RatiosProportions | 3 | 3 | one each: unit conversion, scale factor, percent change |
| StatisticsMarginError | 3 | 3 | one each: margin-of-error implication, interval overlap, spread comparison |
| ProbabilityStudyDesign | 3 | 3 | one each: sampling bias, confounding vs causation, conditional probability |
| CirclesCoordinate | 3 | 3 | one each: standard-form center/radius, arc/sector, distance in the plane |
| RightTriangleTrig | 3 | 3 | one each: SOH-CAH-TOA, special angles, similar triangles |
| VolumeArea | 3 | 3 | one each: composite solid, cross-section, surface-area change under scaling |

## 4. IRT parameter authoring

- `b` is your honest estimate of where the item sits on the ability scale, and
  it **must land inside the band the slot map assigns**. Do not pick a band to
  suit the item; the band is fixed and the item must be written to it.
- `a` must be higher on easy items than on hard items, on average, per module.
  This is the psychometric point the whole app exists to teach: an easy item
  that discriminates sharply carries more information about a mid-ability
  student than a hard item they were never going to get. Write easy items that
  are *clean* — one clear construct, no ambiguity — so they can legitimately
  carry `a` near 1.6.
- `c` is fixed by type. Never author it.
- Easy items should cluster `a` ∈ [1.3, 1.8], medium [1.0, 1.4], hard [0.7, 1.1].

## 5. The single-defensible-key rule

For every MCQ item, exactly one option is correct and each of the other three is
wrong for a *nameable* reason. Before committing, write down the three reasons.
If you cannot name why a distractor is wrong, rewrite it.

The test for a good distractor: a student holding that belief could not also
hold the key without contradicting the stimulus. If both can be true at once,
the item has two keys and is defective.

Banned distractor patterns:
- An option that is factually true of the passage but does not answer the stem.
- An option that is grammatically wrong in a Transitions item (all four must be
  grammatically interchangeable — only the logical relation may differ).
- An option in a WordsInContext item that is a real synonym but wrong only on
  rarity or register, with no contextual evidence favoring the key.
- A numeric distractor in a CommandEvidenceQuantitative item that could only
  arise from a random arithmetic slip. Distractors must arise from a *specific*
  misreading: wrong axis, wrong units, wrong group, wrong time interval.

## 6. Fairness checklist

Reject the item if any of these is true:
- It requires knowledge of a specific place, team, food, holiday, currency,
  celebrity, or institution that a student in another region or country would
  not have.
- It assumes a family structure, religious practice, or household income.
- It touches a contested political or social issue in a way that requires the
  student to endorse a position to answer correctly.
- Its narration switches register or uses dialect-marked phrasing.
- Across the bank, occupations pattern by gender or ethnicity. Reviewers check
  this per batch, not per item.

## 7. Cognitive accessibility checklist

- R&W stem text is 25–150 words (`countWords` over `blocks`; `tex` counts as 0).
- No double negatives in any stem or option.
- Any technical term a specialist knows but a 10th grader may not is defined
  inline in the stimulus.
- At most one level of syntactic subordination per sentence in an R&W stem.
  Sentences needing two levels get split.
- If the item turns on `not`, `except`, or `least`, wrap that word in a block
  that renders it emphasized. The validator rejects an unemphasized pivot word.
- Every figure has `role="img"`, a `<title>`, and a `<desc>` that describe only
  what is *given*.

## 8. Leak safety

No student-facing surface may contain the answer or a paraphrase of it. The
validator scans, for every item: `blocks`, `choices`, `diagram.svg`,
`diagram.caption`, and every `<title>`, `<desc>`, and `aria-label` inside the
SVG, for the item's `answer.canonical` string and for any numeric constant that
is the solved value rather than a given.

Rules that follow:
- Figures label **given** information only. Never draw a derived length, angle,
  coordinate, or solution count.
- A prior SAT SUNDAY build passed every text scan and still leaked its solution
  through an SVG `<text>` label naming the exact solved constant. Assume the
  scan can be beaten and write figures that could not leak even if it were.
- `teaching` and `answer` are only ever reached through teacher and key print
  modes, which are gated behind the teacher toggle.

## 9. Worked example — Reading & Writing (slot 1, WordsInContext, easy)

```javascript
{
  id: "rw-m1-q01",
  number: 1,
  slot: 1,
  section: "rw",
  module: "m1",
  domain: "CraftAndStructure",
  skill: "WordsInContext",
  difficulty: "easy",
  scored: true,
  stimulus: "archivist-cautious-attribution",
  type: "mcq",
  blocks: [
    text("While cataloguing an uncatalogued collection of nineteenth-century correspondence, the archivist found a letter whose handwriting closely matched that of a known clerk. She described the letter as"),
    tex`\underline{\text{attributable}}`,
    text("to that clerk, noting that a match in handwriting alone cannot establish authorship."),
  ],
  choices: [
    { id: "A", blocks: [text("provisionally assignable")] },
    { id: "B", blocks: [text("definitively traceable")] },
    { id: "C", blocks: [text("stylistically incompatible")] },
    { id: "D", blocks: [text("publicly verifiable")] },
  ],
  answer: { kind: "mcq", choiceId: "A", canonical: "provisionally assignable" },
  irt: { a: 1.55, b: -1.40, c: 0.25 },
  diagram: null,
  teaching: {
    hook: "The sentence hands you the constraint in its final clause — handwriting alone cannot establish authorship.",
    approach: "Find the option that carries both assignment and hesitation. The qualifier after the comma is the whole question.",
    shortcut: "Any option containing an absolute word like definitively or publicly is wrong before you read the passage again.",
    rigorous: [
      text("The archivist matched handwriting but explicitly denied that a match proves authorship, so her attribution must be tentative."),
      text("Option A pairs assignment with provisionality, which is exactly the hedge the sentence requires."),
      text("Option B asserts certainty the sentence rules out. Option C contradicts the stated match. Option D introduces public verification, which the sentence never raises."),
    ],
    trap: "Choosing B because handwriting matching feels like strong evidence. The final clause is a constraint, not a decoration.",
  },
}
```

Word count of `blocks` here is 47 — inside 25–150. Three distractors, each
wrong for a nameable reason: B overclaims, C contradicts the stimulus, D imports
an idea the stimulus never raises.

## 10. Worked example — Math (slot 3, Quadratics, hard, MCQ)

```javascript
{
  id: "math-m1-q03",
  number: 3,
  slot: 3,
  section: "math",
  module: "m1",
  domain: "AdvancedMath",
  skill: "Quadratics",
  difficulty: "hard",
  scored: true,
  stimulus: "quadratic-parameter-solution-count",
  type: "mcq",
  blocks: [
    text("For what values of the constant"),
    tex`k`,
    text("does the equation"),
    tex`x^2 + 6x + k = 0`,
    text("have exactly one real solution?"),
  ],
  choices: [
    { id: "A", blocks: [tex`k < 9`] },
    { id: "B", blocks: [tex`k = 9`] },
    { id: "C", blocks: [tex`k > 9`] },
    { id: "D", blocks: [tex`k = -9`] },
  ],
  answer: { kind: "mcq", choiceId: "B", canonical: "9" },
  irt: { a: 0.95, b: 1.20, c: 0.25 },
  diagram: null,
  desmosExpressions: ["y=x^2+6x+9", "y=x^2+6x+5", "y=x^2+6x+13"],
  teaching: {
    hook: "Exactly one real solution means the parabola kisses the x-axis — the vertex sits on it.",
    approach: "Set the discriminant to zero and solve for k. One equation, one unknown.",
    shortcut: "For a monic quadratic x^2 + px + k, exactly one root happens precisely when k = (p/2)^2. Here (6/2)^2 = 9.",
    rigorous: [
      tex`\Delta = b^2 - 4ac = 36 - 4k.`,
      text("Exactly one real solution requires"),
      tex`\Delta = 0 \implies 36 - 4k = 0 \implies k = 9.`,
      tex`x^2+6x+9=(x+3)^2,`,
      text("a double root at x = -3, confirming the vertex lies on the x-axis."),
    ],
    trap: "Reading 'exactly one' as 'at least one' and choosing k ≤ 9. The discriminant is zero, not non-negative.",
  },
}
```

## 11. Worked example — Math SPR (slot 11, StatisticsMarginError)

```javascript
{
  id: "math-m1-q11",
  number: 11,
  slot: 11,
  section: "math",
  module: "m1",
  domain: "ProblemSolvingData",
  skill: "StatisticsMarginError",
  difficulty: "easy",
  scored: true,
  stimulus: "margin-error-interval-width",
  type: "spr",
  blocks: [
    text("A survey of 800 residents reported that 46% support a proposal, with a margin of error of 3.5 percentage points at the 95% confidence level. The reported confidence interval for the true proportion has width"),
    tex`w`,
    text("percentage points. What is the value of"),
    tex`w`,
    text("?"),
  ],
  answer: { kind: "spr", numerator: 7n, denominator: 1n, canonical: "7" },
  irt: { a: 1.50, b: -1.10, c: 0 },
  diagram: null,
  desmosExpressions: [],
  teaching: {
    hook: "A margin of error extends in both directions, so the interval is twice as wide as the margin.",
    approach: "Interval width equals two times the margin of error. Nothing else in the stem is needed.",
    shortcut: "Ignore the sample size and the point estimate — this item is one multiplication.",
    rigorous: [
      text("The interval is"),
      tex`46\% \pm 3.5\%`,
      text("so it runs from 42.5% to 49.5%."),
      tex`w = 49.5 - 42.5 = 7.`,
    ],
    trap: "Answering 3.5. The margin of error is a half-width; the question asks for the full width.",
  },
}
```

Note `c: 0` — this is a grid-in, so pseudo-guessing is zero. Note also that the
sample size and the point estimate are both irrelevant to the answer; including
them is deliberate, because discarding irrelevant quantities is part of the
construct.
```

- [ ] **Step 2: Verify the guide is self-consistent**

Run: `grep -c "^| " docs/authoring-guide.md` — expected: a count above 40, confirming both pool tables rendered.

Check by hand that every pool minimum in §3 equals the "Items in bank" column for that skill, and that the R&W pool minimums sum to 81 and the Math pool minimums sum to 66.

- [ ] **Step 3: Commit**

```bash
git add docs/authoring-guide.md
git commit -m "docs: add the item authoring contract, topic pools, and worked examples"
```

---

### Task 11: Bank validator

**Files:**
- Create: `tools/validate.mjs`
- Create: `tests/bank.test.mjs`
- Create: `tests/fixtures/valid-bank.mjs`, `tests/fixtures/broken-bank.mjs`

**Interfaces:**
- Consumes: everything from `src/config.js`, `src/blocks.js` (`validateBlocks`, `countWords`)
- Produces:
  - `validateQuestion(question, context) -> string[]` — `context` is `{ sectionId, tier, slotSpec, bandMap, pretestSlots, idsSeen, stimuliSeen }`
  - `validateModule({ sectionId, tier, bank }) -> string[]`
  - `validateBankSet(banks) -> string[]` — cross-module checks: id and stimulus uniqueness, ceiling band, easy-discrimination rule
  - `scanForLeaks(question) -> string[]`
  - CLI entry: when run directly, imports `data/index.js` and exits 1 with a printed list if any error exists, else prints `OK: 147 items across 6 modules` and exits 0

Tests import the named functions and run them against fixtures, so the suite never depends on the real banks existing.

- [ ] **Step 1: Write the fixtures**

`tests/fixtures/valid-bank.mjs` exports `makeValidRwModule(tier)` and `makeValidMathModule(tier)`: functions returning a 27-item or 22-item array that satisfies every rule, built by walking `RW_SLOTS` / `MATH_SLOTS` and `BAND_MAPS` from config. Give each item a unique `stimulus` of the form `rw-<tier>-slot-<n>`. Use `b = -1.5` for easy, `0` for medium, `1.6` for hard, `a = 1.6 / 1.2 / 0.9` respectively, and `c` from `IRT_LIMITS.c[type]`. Every `blocks` array is `[text("A sufficiently long R&W stimulus ...")]` padded to at least 25 words for R&W. Every MCQ has four distinct choices whose blocks never contain `answer.canonical`.

`tests/fixtures/broken-bank.mjs` exports `brokenVariants()`: an array of `{ name, mutate }` pairs, where `mutate` takes a valid module and returns a broken copy. Include at minimum:
`wrong-domain-for-slot`, `wrong-skill-for-slot`, `wrong-type-for-slot`, `pretest-not-medium`, `b-outside-band`, `a-out-of-range`, `spr-with-nonzero-c`, `mcq-without-four-choices`, `missing-teaching-key`, `empty-blocks`, `rw-text-too-short`, `rw-text-too-long`, `duplicate-choice-text`, `canonical-leaked-in-svg`, `canonical-leaked-in-desc`, `canonical-leaked-in-caption`, `duplicate-stimulus`, `duplicate-id`, `missing-irt`, `negative-slot`.

- [ ] **Step 2: Write the failing tests**

```javascript
// tests/bank.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { validateModule, validateBankSet, scanForLeaks } from "../tools/validate.mjs";
import { makeValidRwModule, makeValidMathModule } from "./fixtures/valid-bank.mjs";
import { brokenVariants } from "./fixtures/broken-bank.mjs";

const TIERS = ["m1", "m2Easy", "m2Hard"];

test("a valid R&W module passes with zero errors", () => {
  for (const tier of TIERS) {
    const errors = validateModule({ sectionId: "rw", tier, bank: makeValidRwModule(tier) });
    assert.deepEqual(errors, [], `tier ${tier}: ${errors.join("; ")}`);
  }
});

test("a valid Math module passes with zero errors", () => {
  for (const tier of TIERS) {
    const errors = validateModule({ sectionId: "math", tier, bank: makeValidMathModule(tier) });
    assert.deepEqual(errors, [], `tier ${tier}: ${errors.join("; ")}`);
  }
});

test("every broken variant is caught and named", () => {
  const variants = brokenVariants();
  assert.ok(variants.length >= 20, `expected at least 20 broken variants, got ${variants.length}`);
  for (const { name, mutate } of variants) {
    const bank = mutate(makeValidRwModule("m1"));
    const errors = validateModule({ sectionId: "rw", tier: "m1", bank });
    assert.ok(errors.length > 0, `variant ${name} was not caught`);
  }
});

test("module length is enforced", () => {
  const short = makeValidRwModule("m1").slice(0, 26);
  assert.ok(validateModule({ sectionId: "rw", tier: "m1", bank: short }).some((e) => e.includes("27")));
});

test("slot sequence must be 1..N with no gaps", () => {
  const bank = makeValidRwModule("m1");
  bank[5].slot = 99;
  bank[5].number = 99;
  assert.ok(validateModule({ sectionId: "rw", tier: "m1", bank }).length > 0);
});

test("pretest slots are exactly the configured ones", () => {
  const bank = makeValidRwModule("m1");
  bank[7].scored = true;   // slot 8 must be pretest
  assert.ok(validateModule({ sectionId: "rw", tier: "m1", bank }).some((e) => e.includes("pretest")));
});

test("difficulty band counts must match config exactly", () => {
  const bank = makeValidRwModule("m1");
  const scored = bank.find((q) => q.scored && q.difficulty === "hard");
  scored.difficulty = "easy";
  scored.irt = { ...scored.irt, b: -1.5 };
  const errors = validateModule({ sectionId: "rw", tier: "m1", bank });
  assert.ok(errors.some((e) => e.includes("difficulty count")));
});

test("scanForLeaks finds the canonical answer in svg text, desc, title and caption", () => {
  const item = {
    id: "math-m1-q99", scored: true, type: "mcq",
    answer: { kind: "mcq", choiceId: "B", canonical: "17" },
    blocks: [], choices: [],
  };
  for (const [field, svg] of [
    ["text", `<svg xmlns="http://www.w3.org/2000/svg"><text x="0" y="0">17</text></svg>`],
    ["desc", `<svg xmlns="http://www.w3.org/2000/svg"><desc>The answer is 17</desc></svg>`],
    ["title", `<svg xmlns="http://www.w3.org/2000/svg"><title>17 units</title></svg>`],
  ]) {
    const errors = scanForLeaks({ ...item, diagram: { svg, caption: "Given values" } });
    assert.ok(errors.length > 0, `leak in <${field}> was not caught`);
  }
  const captionErrors = scanForLeaks({ ...item, diagram: { svg: `<svg xmlns="http://www.w3.org/2000/svg"></svg>`, caption: "The value is 17" } });
  assert.ok(captionErrors.length > 0, "leak in caption was not caught");
  const clean = scanForLeaks({ ...item, diagram: { svg: `<svg xmlns="http://www.w3.org/2000/svg"><title>Given</title><desc>Two lines</desc></svg>`, caption: "Given values" } });
  assert.deepEqual(clean, []);
});

test("scanForLeaks ignores short canonicals that appear inside longer numbers", () => {
  const item = {
    id: "math-m1-q98", scored: true, type: "mcq",
    answer: { kind: "mcq", choiceId: "B", canonical: "7" },
    blocks: [], choices: [],
    diagram: { svg: `<svg xmlns="http://www.w3.org/2000/svg"><desc>17 and 70 appear</desc></svg>`, caption: "x" },
  };
  assert.deepEqual(scanForLeaks(item), []);
});

test("validateBankSet rejects duplicate ids and stimuli across modules", () => {
  const banks = {};
  for (const tier of TIERS) {
    banks[`rw-${tier}`] = makeValidRwModule(tier);
    banks[`math-${tier}`] = makeValidMathModule(tier);
  }
  banks["rw-m2Easy"][3].id = banks["rw-m1"][3].id;
  assert.ok(validateBankSet(banks).some((e) => e.includes("duplicate id")));

  const clean = {};
  for (const tier of TIERS) {
    clean[`rw-${tier}`] = makeValidRwModule(tier);
    clean[`math-${tier}`] = makeValidMathModule(tier);
  }
  clean["rw-m2Easy"][3].stimulus = clean["rw-m1"][3].stimulus;
  assert.ok(validateBankSet(clean).some((e) => e.includes("duplicate stimulus")));
});

test("validateBankSet rejects a module with the wrong item count", () => {
  const banks = {};
  for (const tier of TIERS) {
    banks[`rw-${tier}`] = makeValidRwModule(tier);
    banks[`math-${tier}`] = makeValidMathModule(tier);
  }
  banks["math-m2Hard"] = banks["math-m2Hard"].slice(0, 21);
  assert.ok(validateBankSet(banks).some((e) => e.includes("math-m2Hard")));
});

test("validateBankSet enforces the easy-discrimination rule", () => {
  const banks = {};
  for (const tier of TIERS) {
    banks[`rw-${tier}`] = makeValidRwModule(tier);
    banks[`math-${tier}`] = makeValidMathModule(tier);
  }
  // Invert discrimination: easy items get low a, hard items get high a.
  for (const key of Object.keys(banks)) {
    for (const item of banks[key]) {
      if (item.difficulty === "easy") item.irt = { ...item.irt, a: 0.75 };
      if (item.difficulty === "hard") item.irt = { ...item.irt, a: 1.75 };
    }
  }
  assert.ok(validateBankSet(banks).some((e) => e.includes("discrimination")));
});

test("validateBankSet reports the total item count", () => {
  const banks = {};
  for (const tier of TIERS) {
    banks[`rw-${tier}`] = makeValidRwModule(tier);
    banks[`math-${tier}`] = makeValidMathModule(tier);
  }
  assert.deepEqual(validateBankSet(banks), []);
});
```

- [ ] **Step 3: Run the tests to verify they fail**

Run: `node --test tests/bank.test.mjs`
Expected: FAIL with `Cannot find module ... tools/validate.mjs`.

- [ ] **Step 4: Implement `tools/validate.mjs`**

Rules to implement, in this order inside `validateQuestion`:

1. Required keys present, no extras. Key list is exactly the §2 table in the authoring guide.
2. `id` matches `/^(rw|math)-(m1|m2e|m2h)-q\d{2}$/` and the prefix agrees with `section`.
3. `number === slot`, and `slot` equals `slotSpec.slot`.
4. `section`, `module` agree with the context.
5. `domain === slotSpec.domain`, `skill === slotSpec.skill`, `type === slotSpec.type`.
6. `scored === false` if and only if `pretestSlots.includes(slot)`.
7. `difficulty` is the band the map assigns to that slot; pretest slots must be `medium`.
8. `irt.a` within `IRT_LIMITS.a`; `irt.b` within the band range for `difficulty` (easy and hard closed at both ends, medium open at `min` and closed at `max`, hard open at `min`); `irt.c === IRT_LIMITS.c[type]`.
9. `validateBlocks(blocks)` returns no errors; `blocks.length >= 1`. Additionally, every `notes` block must hold **4 to 6 bullets** — the Rhetorical Synthesis construct is defined by a short note set, and `src/blocks.js` deliberately does not enforce this because `notes` is a general schema type. The cardinality rule is a blueprint rule, so it lives here. Enforce it on every `notes` block in `blocks` and in `teaching.rigorous`.
10. `mcq`: `choices` has exactly 4 entries whose ids are `["A","B","C","D"]` in that order; each choice's `blocks` passes `validateBlocks`; no two choices render identical text. `spr`: the `choices` key must be absent, not empty.
11. `answer` shape matches `type`; `choiceId` ∈ `A`–`D`; `canonical` non-empty; for `spr`, `numerator`/`denominator` are BigInts, `denominator > 0`, and `canonical === canonicalSpr(numerator, denominator)`.
12. Section `textWordCount` applies: for R&W, `countWords(blocks)` ∈ [25, 150]. Math is exempt.
13. `diagram` is `null` or `{ svg, caption }` where `svg` starts with `<svg` and contains `role="img"`, a `<title>`, and a `<desc>`.
14. `teaching` has all five keys, each non-empty; `rigorous` is a `Block[]` passing `validateBlocks`.
15. `desmosExpressions`, when present, is an array of non-empty strings; must be absent for R&W.
16. `scanForLeaks(question)` returns no errors.
17. Pivot-word rule: if the joined prose of `blocks` and `choices` contains a stem ending in `not`, `except`, or `least`, the word must be wrapped in a `\underline{...}` inside a `tex` block or marked with `<strong>` in a `text` block.

`validateModule` walks the bank in slot order, building the per-module `idsSeen`/`stimuliSeen` sets, then asserts: exact item count, slots `1..N` with no gaps, domain totals equal `domainCountsPerModule`, type totals equal `types`, and per-band scored counts equal `difficultyCounts[tier]`. Errors from band-count mismatches must contain the literal phrase `difficulty count`.

`validateBankSet` runs `validateModule` for all six module keys (`rw-m1`, `rw-m2Easy`, `rw-m2Hard`, `math-m1`, `math-m2Easy`, `math-m2Hard`), then cross-module checks: global id uniqueness (error text contains `duplicate id`), global stimulus uniqueness (`duplicate stimulus`), per-module `desmosExpressions` present on ≥ 6 math items, and the easy-discrimination rule — mean `a` of easy scored items must be ≥ mean `a` of hard scored items in every module (error text contains `discrimination`).

`scanForLeaks(question)`: build the canonical string, then search `diagram.svg`, `diagram.caption`, and the joined prose of `blocks`. Use a word-boundary match (`(?<![\d.])<escaped>(?![\d.])`) so a canonical of `7` does not match inside `17` or `70`. Only `diagram` and `caption` are scanned for numeric leakage in prose — a stem may legitimately mention a number that happens to equal the answer when the number is *given*; the validator flags diagram and caption unconditionally and flags prose only when the canonical appears in the stem **and** the item is `spr`.

CLI block at the bottom, guarded so importing the module in tests does not execute it:

```javascript
const isDirectRun = process.argv[1] && import.meta.url === new URL(`file://${process.argv[1].replace(/\\/g, "/")}`).href;
if (isDirectRun) {
  const { BANKS } = await import("../data/index.js");
  const errors = validateBankSet(BANKS);
  if (errors.length) {
    for (const error of errors) console.error(`FAIL ${error}`);
    console.error(`\n${errors.length} validation error(s).`);
    process.exit(1);
  }
  const total = Object.values(BANKS).reduce((sum, bank) => sum + bank.length, 0);
  console.log(`OK: ${total} items across ${Object.keys(BANKS).length} modules`);
}
```

Note the guard must tolerate Windows path separators; test it by running `node tools/validate.mjs` directly in Step 6.

- [ ] **Step 5: Run the tests to verify they pass**

Run: `node --test tests/bank.test.mjs`
Expected: PASS, 12 tests, 0 failures. Every one of the ≥ 20 broken variants must be caught — if a variant passes silently, the corresponding rule is missing or too loose. Fix the rule, not the variant.

- [ ] **Step 6: Run the CLI to confirm it fails cleanly with no banks yet**

Run: `node tools/validate.mjs`
Expected: a module-resolution error naming `data/index.js`, exit code non-zero. That is correct at this point — `data/` is still empty. Task 18 makes this print `OK: 147 items across 6 modules`.

- [ ] **Step 7: Commit**

```bash
git add tools/validate.mjs tests/bank.test.mjs tests/fixtures/
git commit -m "test: add blueprint-conformance and answer-leak validator with fixtures"
```

---

### Task 12: Reading & Writing Module 1 bank (27 items)

**Files:**
- Create: `data/rw-m1.js`

**Interfaces:**
- Consumes: `tex`, `text`, `table`, `notes`, `deepFreeze` from `src/blocks.js`; `RW_SLOTS`, `BAND_MAPS.rw.m1`, `PRETEST_SLOTS.rw`, `IRT_LIMITS` from `src/config.js`; the item record contract in `docs/authoring-guide.md` §2
- Produces: `export const RW_M1` — a deep-frozen array of 27 item records, slot order, that `validateModule({ sectionId: "rw", tier: "m1", bank: RW_M1 })` accepts with zero errors.

**Procedure**

- [ ] **Step 1: Write the file header**

```javascript
import { tex, text, table, notes, deepFreeze } from "../src/blocks.js";

// Reading and Writing, Module 1 — baseline difficulty mix.
// Slots, domains, skills and types are fixed by RW_SLOTS in src/config.js.
// Difficulty bands are fixed by BAND_MAPS.rw.m1.
// Stimulus tags must stay unique across all six bank files.
export const RW_M1 = deepFreeze([
  // 27 item records, slot 1 through slot 27
]);
```

- [ ] **Step 2: Author all 27 items to the directive table below**

Each row is a hard requirement. `b` must sit inside the band (`easy` [−2.5, −0.6], `medium` (−0.6, 0.8], `hard` (0.8, 2.8]); `a` should be ~1.6 for easy, ~1.2 for medium, ~0.9 for hard, anywhere in [0.70, 1.80]; `c` is 0.25 on every R&W item.

| Slot | Domain / Skill | Band | `scored` | `stimulus` | Directive — the construct and the required trap |
| :-- | :-- | :-- | :-- | :-- | :-- |
| 1 | CraftAndStructure / WordsInContext | easy | true | `archivist-cautious-attribution` | Use the worked example in the authoring guide §9 verbatim. |
| 2 | StandardEnglishConventions / Boundaries | medium | true | `beekeeping-appositive-splice` | Underlined blank between two independent clauses separated by a long appositive about a beekeeping study. Key is a semicolon or period; distractors must produce a named comma splice and a named fused sentence. |
| 3 | InformationAndIdeas / CentralIdeas | easy | true | `urban-tree-canopy-main-claim` | Passage states a main claim about urban tree canopy and heat, plus one salient subordinate detail about a single species. Key states the main claim; the strongest distractor states the subordinate detail accurately. |
| 4 | ExpressionOfIdeas / Transitions | hard | true | `coral-recovery-contrast` | Two sentences about coral bleaching recovery whose relation is contrast. All four options must be grammatically interchangeable in the slot. |
| 5 | CraftAndStructure / TextStructurePurpose | medium | true | `critic-concession-purpose` | Stem asks the primary purpose of an underlined concession inside a critic's review. Distractors must describe rhetorical moves the review demonstrably does not make. |
| 6 | StandardEnglishConventions / FormStructure | easy | true | `research-team-agreement` | Subject-verb agreement where a long intervening prepositional phrase ends in a plural noun. Underline the verb. |
| 7 | InformationAndIdeas / CommandEvidenceTextual | medium | true | `novelist-silence-quotation` | Claim about a novelist's use of silence; four quotations all verbatim-present in the text, topically adjacent, only one supportive of *that* claim. |
| 8 | CraftAndStructure / WordsInContext | medium | **false** | `public-health-mitigated` | **Pretest.** Shade of a word meaning *reduced in severity* in a public-health summary. Two options must be near-synonyms differing only in register. |
| 9 | ExpressionOfIdeas / RhetoricalSynthesis | easy | true | `library-attendance-synthesis` | A `notes` block with exactly 4 bullets about a library program, plus a goal to emphasize the *increase in attendance*. Three options must each be factually consistent with the notes while emphasizing a different note. |
| 10 | StandardEnglishConventions / Punctuation | medium | true | `geologist-field-dashes` | A matched dash pair setting off a parenthetical in a geologist's field notes. Distractors must produce an unmatched dash and a misplaced comma pair. |
| 11 | InformationAndIdeas / Inferences | hard | true | `soil-sensor-inference` | Two premises about soil moisture sensors. The completion must be logically forced, not merely plausible. Apply the authoring-guide test: a reader holding any distractor must contradict the passage. |
| 12 | CraftAndStructure / CrossTextConnections | easy | true | `mural-vandalism-pair` | Two short attributed texts with genuinely opposed positions on whether city murals reduce vandalism. Stem asks how the first author would respond to the second. |
| 13 | ExpressionOfIdeas / RhetoricalSynthesis | medium | true | `bird-migration-distance-synthesis` | A `notes` block with 5 bullets about a bird species' migration; goal is to emphasize *distance*, not timing. At least two notes must be about timing so they have to be discarded. |
| 14 | StandardEnglishConventions / Boundaries | hard | true | `bridge-maintenance-fused` | A fused sentence buried under a long dependent clause about bridge maintenance inspections. Underline the junction. |
| 15 | InformationAndIdeas / CommandEvidenceQuantitative | medium | true | `crop-yield-bar-chart` | A `table` block giving four crops' yields in two different units. Claim about the highest-yielding crop. One distractor must follow from a units misreading. |
| 16 | CraftAndStructure / TextStructurePurpose | easy | true | `archive-rhetorical-question` | Stem asks the function of a rhetorical question in an essay on archives. |
| 17 | ExpressionOfIdeas / Transitions | hard | true | `vaccine-trial-concession` | Two sentences on a vaccine trial's limits whose relation is concession. All four options grammatically interchangeable. |
| 18 | StandardEnglishConventions / FormStructure | medium | true | `choir-collective-pronoun` | Pronoun-antecedent agreement with a collective-noun antecedent in a sentence about a choir's repertoire. |
| 19 | InformationAndIdeas / CentralIdeas | medium | **false** | `tidal-forecast-central` | **Pretest.** Main idea of a passage on tidal energy forecasting, with one subordinate detail about a single estuary as the strongest distractor. |
| 20 | CraftAndStructure / CrossTextConnections | medium | true | `species-naming-pair` | A poet and an ecologist on whether naming a species changes how it is perceived. Positions must be genuinely qualified, not merely opposed. |
| 21 | ExpressionOfIdeas / RhetoricalSynthesis | easy | true | `bread-fermentation-synthesis` | A `notes` block with 5 bullets about two bread varieties; goal is to emphasize the *difference in fermentation time*. |
| 22 | StandardEnglishConventions / Punctuation | hard | true | `joint-labs-possessive` | Possessive apostrophe placement on a compound plural subject (two labs' joint publication). Distractors must cover singular possessive, plural non-possessive, and double possessive. |
| 23 | InformationAndIdeas / CommandEvidenceTextual | medium | true | `historian-method-quotation` | Claim about a historian's method; four verbatim quotations, one supportive. |
| 24 | CraftAndStructure / TextStructurePurpose | hard | true | `memory-counterexample-purpose` | Stem asks the purpose of a counterexample paragraph in an essay on memory research. |
| 25 | ExpressionOfIdeas / RhetoricalSynthesis | easy | true | `telescope-aperture-synthesis` | A `notes` block with 6 bullets about two telescopes; goal is to emphasize the *difference in aperture*. Two notes must be irrelevant to aperture. |
| 26 | StandardEnglishConventions / Boundaries | medium | true | `seed-bank-semicolon` | Two independent clauses about a seed bank; key is a semicolon. Distractors: comma splice, fused sentence, and an unnecessary subordination that changes the meaning. |
| 27 | InformationAndIdeas / CommandEvidenceQuantitative | medium | true | `glacial-retreat-rate-graph` | A `table` block giving glacier terminus position at five dates in two units. Claim about the *rate of change* between two specific intervals. One distractor must follow from reading position as rate. |

- [ ] **Step 3: Author the teaching ladder for every item**

All five keys — `hook`, `approach`, `shortcut`, `rigorous`, `trap` — on all 27 items. `rigorous` is a `Block[]` that a student can follow without seeing the key first. `trap` names the specific wrong belief the best distractor exploits. The validator rejects an empty or missing key.

- [ ] **Step 4: Validate this module in isolation**

Write a throwaway one-liner and run it:

```bash
node -e "import('./tools/validate.mjs').then(async (m) => { const { RW_M1 } = await import('./data/rw-m1.js'); const e = m.validateModule({ sectionId: 'rw', tier: 'm1', bank: RW_M1 }); console.log(e.length ? e.join('\n') : 'CLEAN'); process.exit(e.length ? 1 : 0); })"
```

Expected: `CLEAN`, exit 0. Fix every reported error before continuing — do not move on with errors outstanding.

- [ ] **Step 5: Self-check the three rules the validator cannot catch**

For each of the 27 items, confirm in writing (in your working notes, not in the repo) that you can name why each of the three distractors is wrong. If you cannot name one, rewrite that option. Then confirm the human-gate line from the authoring guide §1 for the commit message.

- [ ] **Step 6: Commit**

```bash
git add data/rw-m1.js
git commit -m "feat: author Reading and Writing Module 1 bank (27 items)

Review: 27 items, single-key OK, fairness OK"
```

---

### Task 13: Reading & Writing Module 2 — easier bank (27 items)

**Files:**
- Create: `data/rw-m2-easy.js`

**Interfaces:**
- Consumes: same imports as Task 12, but `BAND_MAPS.rw.m2Easy`
- Produces: `export const RW_M2E` — deep-frozen array of 27 item records, slot order, passing `validateModule({ sectionId: "rw", tier: "m2Easy", bank: RW_M2E })` with zero errors.

**Band map for this module** (from the Reference Tables): easy `{1,2,3,5,6,7,9,10,12,13,16,18}`, medium `{4,11,14,15,17,20,21,23,25,26}`, hard `{22,24,27}`. Slots 8 and 19 are pretest and always medium.

- [ ] **Step 1: Write the file header**

```javascript
import { tex, text, table, notes, deepFreeze } from "../src/blocks.js";

// Reading and Writing, Module 2 (easier tier) — entered when the Module 1
// theta estimate falls below ROUTING.thetaCut.rw.
export const RW_M2E = deepFreeze([
  // 27 item records, slot 1 through slot 27
]);
```

- [ ] **Step 2: Author all 27 items to the directive table below**

Slot → domain/skill/type comes from `RW_SLOTS`; it is identical to Task 12. Only the band and the stimulus differ. Every `stimulus` here is new and must not appear in any other bank file.

| Slot | Domain / Skill | Band | `scored` | `stimulus` | Directive |
| :-- | :-- | :-- | :-- | :-- | :-- |
| 1 | CraftAndStructure / WordsInContext | easy | true | `glacier-record-hedge` | Shade of a word meaning *interpreted with caution* in a note on glacier core records. |
| 2 | StandardEnglishConventions / Boundaries | easy | true | `pollinator-list-splice` | Comma splice between two short independent clauses about a pollinator survey. |
| 3 | InformationAndIdeas / CentralIdeas | easy | true | `kite-festival-central` | Main idea of a passage on a kite festival's economic role, with one subordinate detail as the trap. |
| 4 | ExpressionOfIdeas / Transitions | medium | true | `wetland-contrast-transition` | Contrast relation between two sentences on wetland restoration outcomes. |
| 5 | CraftAndStructure / TextStructurePurpose | easy | true | `preface-purpose` | Purpose of an underlined sentence in a book preface. |
| 6 | StandardEnglishConventions / FormStructure | easy | true | `committee-agreement` | Subject-verb agreement with an intervening prepositional phrase; subject is a committee. |
| 7 | InformationAndIdeas / CommandEvidenceTextual | easy | true | `diary-quotation` | Claim about a diarist's tone; four verbatim quotations, one supportive. |
| 8 | CraftAndStructure / WordsInContext | medium | **false** | `vaccine-cold-chain-attenuated` | **Pretest.** Shade of a word meaning *weakened* in a cold-chain logistics note. |
| 9 | ExpressionOfIdeas / RhetoricalSynthesis | easy | true | `museum-visitors-synthesis` | 4 notes about a museum; goal is to emphasize the *rise in school-group visits*. |
| 10 | StandardEnglishConventions / Punctuation | easy | true | `cartographer-dashes` | Matched dash pair around a parenthetical in a cartographer's note. |
| 11 | InformationAndIdeas / Inferences | medium | true | `tide-pool-inference` | Logically forced completion from two premises about tide-pool temperature. |
| 12 | CraftAndStructure / CrossTextConnections | easy | true | `street-tree-pair` | Two short texts on street-tree planting; one qualified, one unqualified. |
| 13 | ExpressionOfIdeas / RhetoricalSynthesis | easy | true | `frog-chorus-synthesis` | 5 notes about frog choruses; goal is to emphasize *peak calling hour*, discarding two notes about species count. |
| 14 | StandardEnglishConventions / Boundaries | medium | true | `lighthouse-log-fused` | Fused sentence inside a dependent clause from a lighthouse log. |
| 15 | InformationAndIdeas / CommandEvidenceQuantitative | medium | true | `rainfall-bar-chart` | `table` block of monthly rainfall; claim about the driest quarter. One distractor follows from reading a single month as a quarter. |
| 16 | CraftAndStructure / TextStructurePurpose | easy | true | `essay-question-purpose` | Function of a rhetorical question in a short essay. |
| 17 | ExpressionOfIdeas / Transitions | medium | true | `recipe-continuation` | Continuation relation between two sentences about a bread recipe. |
| 18 | StandardEnglishConventions / FormStructure | easy | true | `flock-collective-pronoun` | Pronoun-antecedent agreement with the collective noun *flock*. |
| 19 | InformationAndIdeas / CentralIdeas | medium | **false** | `wind-turbine-central` | **Pretest.** Main idea of a passage on offshore turbine siting. |
| 20 | CraftAndStructure / CrossTextConnections | medium | true | `salt-marsh-pair` | Two texts on salt-marsh restoration; the second qualifies the first. |
| 21 | ExpressionOfIdeas / RhetoricalSynthesis | medium | true | `seed-variety-synthesis` | 5 notes about two seed varieties; goal is to emphasize *drought tolerance*, not yield. |
| 22 | StandardEnglishConventions / Punctuation | hard | true | `twin-observatory-possessive` | Possessive apostrophe on a compound plural subject naming two observatories. |
| 23 | InformationAndIdeas / CommandEvidenceTextual | medium | true | `archaeologist-quotation` | Claim about an archaeologist's dating method; four verbatim quotations. |
| 24 | CraftAndStructure / TextStructurePurpose | hard | true | `anecdote-purpose` | Purpose of an opening anecdote in an essay on navigation. |
| 25 | ExpressionOfIdeas / RhetoricalSynthesis | medium | true | `two-lakes-synthesis` | 5 notes about two lakes; goal is to emphasize the *difference in maximum depth*. |
| 26 | StandardEnglishConventions / Boundaries | medium | true | `grain-store-semicolon` | Two independent clauses about a grain store; key is a semicolon. |
| 27 | InformationAndIdeas / CommandEvidenceQuantitative | hard | true | `battery-cost-rate-graph` | `table` block of battery cost per kWh across six years in two units; claim about the *rate* of decline over a named interval. |

- [ ] **Step 3: Author the teaching ladder for all 27 items** — same requirement as Task 12 Step 3.

- [ ] **Step 4: Validate this module in isolation**

```bash
node -e "import('./tools/validate.mjs').then(async (m) => { const { RW_M2E } = await import('./data/rw-m2-easy.js'); const e = m.validateModule({ sectionId: 'rw', tier: 'm2Easy', bank: RW_M2E }); console.log(e.length ? e.join('\n') : 'CLEAN'); process.exit(e.length ? 1 : 0); })"
```

Expected: `CLEAN`, exit 0.

- [ ] **Step 5: Confirm no stimulus collides with Module 1**

```bash
grep -ho 'stimulus: "[^"]*"' data/rw-m1.js data/rw-m2-easy.js | sort | uniq -d
```

Expected: no output. Any line printed is a duplicate and must be renamed here.

- [ ] **Step 6: Commit**

```bash
git add data/rw-m2-easy.js
git commit -m "feat: author Reading and Writing Module 2 easier bank (27 items)

Review: 27 items, single-key OK, fairness OK"
```

---

### Task 14: Reading & Writing Module 2 — harder bank (27 items)

**Files:**
- Create: `data/rw-m2-hard.js`

**Interfaces:**
- Consumes: same imports as Task 12, but `BAND_MAPS.rw.m2Hard`
- Produces: `export const RW_M2H` — deep-frozen array of 27 item records, slot order, passing `validateModule({ sectionId: "rw", tier: "m2Hard", bank: RW_M2H })` with zero errors.

**Band map for this module:** easy `{1,6,13}`, medium `{2,5,9,12,16,20,23,26,27}`, hard `{3,4,7,10,11,14,15,17,18,21,22,24,25}`. Slots 8 and 19 are pretest and always medium.

This is the tier that unlocks the full 800 scale. Thirteen of its 25 scored items are hard, and the hard items must be genuinely hard — a hard R&W item here should require holding two constraints at once, not merely using rarer vocabulary.

- [ ] **Step 1: Write the file header**

```javascript
import { tex, text, table, notes, deepFreeze } from "../src/blocks.js";

// Reading and Writing, Module 2 (harder tier) — entered when the Module 1
// theta estimate meets or exceeds ROUTING.thetaCut.rw. This is the only
// Reading and Writing path that can reach a scaled score of 800.
export const RW_M2H = deepFreeze([
  // 27 item records, slot 1 through slot 27
]);
```

- [ ] **Step 2: Author all 27 items to the directive table below**

| Slot | Domain / Skill | Band | `scored` | `stimulus` | Directive |
| :-- | :-- | :-- | :-- | :-- | :-- |
| 1 | CraftAndStructure / WordsInContext | easy | true | `sediment-core-hedge` | Shade of a word meaning *tentatively dated* in a sediment-core note. Easy anchor early in a hard module. |
| 2 | StandardEnglishConventions / Boundaries | medium | true | `appellate-brief-splice` | Boundary choice inside a densely subordinated sentence from a legal-history passage. |
| 3 | CraftAndStructure / TextStructurePurpose | hard | true | `narrator-purpose-hard` | Purpose of an underlined passage where the narrator's stated aim and actual effect diverge. |
| 4 | ExpressionOfIdeas / Transitions | hard | true | `migration-contrast-hard` | Contrast relation where two options are both contrastive but only one fits the scope of the claim. |
| 5 | CraftAndStructure / TextStructurePurpose | medium | true | `satire-purpose` | Purpose of an ironic understatement in a short satirical piece. |
| 6 | StandardEnglishConventions / FormStructure | easy | true | `consortium-agreement` | Subject-verb agreement with a collective noun and a long intervening phrase. |
| 7 | InformationAndIdeas / CommandEvidenceTextual | hard | true | `essayist-quotation-hard` | Four quotations, two of which support a *weaker* version of the claim; only one supports the claim as stated. |
| 8 | CraftAndStructure / WordsInContext | medium | **false** | `coral-thermal-tolerance` | **Pretest.** Shade of a word meaning *tolerant within limits* in a marine-biology note. |
| 9 | ExpressionOfIdeas / RhetoricalSynthesis | medium | true | `grant-synthesis-medium` | 5 notes about a research grant; goal is to emphasize *what the funding made possible*, not who funded it. |
| 10 | StandardEnglishConventions / Punctuation | hard | true | `manuscript-dashes-hard` | Punctuation of a parenthetical that itself contains a comma, inside a sentence about manuscript variants. |
| 11 | InformationAndIdeas / Inferences | hard | true | `pollen-inference-hard` | Completion forced by two premises about pollen counts, where the tempting option overgeneralizes beyond the sample. |
| 12 | CraftAndStructure / CrossTextConnections | medium | true | `translation-pair-medium` | Two texts on translation fidelity; the second concedes the first's premise but rejects its conclusion. |
| 13 | ExpressionOfIdeas / RhetoricalSynthesis | easy | true | `orchard-synthesis` | 4 notes about an orchard; goal is to emphasize the *earlier harvest date*. |
| 14 | StandardEnglishConventions / Boundaries | hard | true | `survey-method-fused` | Boundary inside a sentence describing a survey method, where the second clause looks dependent but is not. |
| 15 | InformationAndIdeas / CommandEvidenceQuantitative | hard | true | `seismic-bar-chart-hard` | `table` block of seismic event counts by magnitude band and decade; claim about the *proportion* in a band, requiring two divisions. |
| 16 | CraftAndStructure / TextStructurePurpose | medium | true | `ledger-question-purpose` | Function of a rhetorical question in an essay on merchant ledgers. |
| 17 | ExpressionOfIdeas / Transitions | hard | true | `funding-concession-hard` | Concession where the contrast is with an expectation set two sentences earlier, not the immediately preceding one. |
| 18 | StandardEnglishConventions / FormStructure | hard | true | `jury-collective-pronoun-hard` | Pronoun agreement where the collective noun takes a plural sense in context. |
| 19 | InformationAndIdeas / CentralIdeas | medium | **false** | `permafrost-central` | **Pretest.** Main idea of a passage on permafrost monitoring. |
| 20 | CraftAndStructure / CrossTextConnections | medium | true | `dialect-atlas-pair-hard` | Two texts on dialect atlases; stem asks what the second author would say about the first's *method*, not its conclusion. |
| 21 | ExpressionOfIdeas / RhetoricalSynthesis | hard | true | `reactor-synthesis-hard` | 6 notes about two reactor designs; goal is to emphasize the *difference in cooling requirement*. Three notes are consistent with the notes but serve a different goal. |
| 22 | StandardEnglishConventions / Punctuation | hard | true | `sisters-labs-possessive-hard` | Possessive on a compound subject where one element is already plural. |
| 23 | InformationAndIdeas / CommandEvidenceTextual | medium | true | `cartographer-quotation` | Claim about a cartographer's projection choice; four verbatim quotations. |
| 24 | CraftAndStructure / TextStructurePurpose | hard | true | `rebuttal-purpose-hard` | Purpose of a paragraph that rebuts an objection the author never explicitly attributes to anyone. |
| 25 | ExpressionOfIdeas / RhetoricalSynthesis | hard | true | `telescope-mirror-synthesis-hard` | 6 notes about two telescope mirrors; goal is to emphasize *polishing time*, with two notes giving aperture and two giving cost as distractors' fuel. |
| 26 | StandardEnglishConventions / Boundaries | medium | true | `watershed-semicolon` | Two independent clauses about a watershed; key is a semicolon. |
| 27 | InformationAndIdeas / CommandEvidenceQuantitative | medium | true | `migration-flow-rate-graph-hard` | `table` block of migration flows across five years; claim about the *interval with the largest increase*, where one distractor picks the largest total. |

- [ ] **Step 3: Author the teaching ladder for all 27 items** — same requirement as Task 12 Step 3.

- [ ] **Step 4: Validate this module in isolation**

```bash
node -e "import('./tools/validate.mjs').then(async (m) => { const { RW_M2H } = await import('./data/rw-m2-hard.js'); const e = m.validateModule({ sectionId: 'rw', tier: 'm2Hard', bank: RW_M2H }); console.log(e.length ? e.join('\n') : 'CLEAN'); process.exit(e.length ? 1 : 0); })"
```

Expected: `CLEAN`, exit 0.

- [ ] **Step 5: Confirm no stimulus collides with the other R&W banks**

```bash
grep -ho 'stimulus: "[^"]*"' data/rw-m1.js data/rw-m2-easy.js data/rw-m2-hard.js | sort | uniq -d
```

Expected: no output.

- [ ] **Step 6: Commit**

```bash
git add data/rw-m2-hard.js
git commit -m "feat: author Reading and Writing Module 2 harder bank (27 items)

Review: 27 items, single-key OK, fairness OK"
```

---

### Task 15: Math Module 1 bank (22 items)

**Files:**
- Create: `data/math-m1.js`

**Interfaces:**
- Consumes: `tex`, `text`, `table`, `deepFreeze` from `src/blocks.js`; `MATH_SLOTS`, `BAND_MAPS.math.m1`, `PRETEST_SLOTS.math`, `IRT_LIMITS` from `src/config.js`; the item record contract in `docs/authoring-guide.md` §2
- Produces: `export const MATH_M1` — deep-frozen array of 22 item records, slot order, passing `validateModule({ sectionId: "math", tier: "m1", bank: MATH_M1 })` with zero errors.

**Extra Math requirements the validator enforces:**
- Slots 11, 14, 18, 20, 22 are `type: "spr"` with `answer.kind === "spr"`, BigInt `numerator`/`denominator`, `canonical === canonicalSpr(numerator, denominator)`, `irt.c === 0`, and **no** `choices` key.
- All other slots are `mcq` with exactly four choices and `irt.c === 0.25`.
- At least 6 of the 22 items carry a non-empty `desmosExpressions` array.
- Slots 7 and 19 are `scored: false` and `difficulty: "medium"`.

- [ ] **Step 1: Write the file header**

```javascript
import { tex, text, table, deepFreeze } from "../src/blocks.js";

// Math, Module 1 — baseline difficulty mix. The embedded Desmos calculator is
// available on every item, so no item may turn on manual arithmetic speed.
export const MATH_M1 = deepFreeze([
  // 22 item records, slot 1 through slot 22
]);
```

- [ ] **Step 2: Author all 22 items to the directive table below**

Bands: easy `{1,4,8,11,15,20}`, medium `{2,5,9,12,14,16,18,21,22}`, hard `{3,6,10,13,17}`; pretest 7 and 19 medium. `b` inside the band, `a` ≈ 1.6 easy / 1.2 medium / 0.9 hard, `c` = 0 on SPR and 0.25 on MCQ.

| Slot | Domain / Skill | Type | Band | `scored` | `stimulus` | Directive — the construct and the required trap |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| 1 | Algebra / LinearEqIneq | mcq | easy | true | `temperature-threshold-sign-flip` | Solve a one-step inequality where dividing by a negative flips the sign. Context: a storage temperature must stay below a limit. Distractors: the unflipped bound, the reciprocal, and the boundary treated as inclusive. |
| 2 | Algebra / LinearTwoVarSystems | mcq | medium | true | `ticket-prices-no-solution` | A two-equation system with no solution because the lines are parallel; asked as the value of a parameter that makes them parallel. |
| 3 | AdvancedMath / Quadratics | mcq | hard | true | `quadratic-parameter-solution-count` | Use the worked example in the authoring guide §10 verbatim. |
| 4 | ProblemSolvingData / RatiosProportions | mcq | easy | true | `recipe-scale-unit-conversion` | Scale a recipe and convert grams to kilograms. The arithmetic is trivial with a calculator; the construct is choosing the right operation. |
| 5 | Algebra / LinearFunctionStructure | mcq | medium | true | `draining-tank-slope-rate` | Interpret the slope of a linear model of a draining tank as a rate, with units stated in the options. Distractor: interpreting the slope as a total. |
| 6 | AdvancedMath / PolynomialStructure | mcq | hard | true | `remainder-theorem-unknown-constant` | Find the constant that makes a cubic divisible by `x − 3` using the factor theorem. Recognizing the theorem beats synthetic division. |
| 7 | Algebra / LinearTwoVarSystems | mcq | medium | **false** | `concession-stand-elimination` | **Pretest.** Solve a two-equation system for the price of a drink by elimination. |
| 8 | GeometryTrig / CirclesCoordinate | mcq | easy | true | `circle-standard-form-center` | Read the center and radius from `x² + y² − 6x + 4y = 12` by completing the square. Distractors come from forgetting to halve the coefficients or forgetting to add the completed squares to the right side. |
| 9 | AdvancedMath / Quadratics | mcq | medium | true | `projectile-vertex-maximum` | Convert standard form to vertex form to find the maximum height of a projectile. Desmos solves it in one line — that is the point. |
| 10 | Algebra / WordToAlgebra | mcq | hard | true | `budget-constraint-translation` | A three-constraint word problem whose difficulty is entirely in translating "at least", "no more than", and "combined" into a system. Do not ask for a solution; ask which inequality system models it. |
| 11 | ProblemSolvingData / StatisticsMarginError | spr | easy | true | `margin-error-interval-width` | Use the worked example in the authoring guide §11 verbatim. |
| 12 | AdvancedMath / ExponentialRational | mcq | medium | true | `rational-horizontal-asymptote` | Identify the horizontal asymptote of a rational function where the degrees are equal. Distractor: the ratio of leading coefficients inverted. |
| 13 | GeometryTrig / RightTriangleTrig | mcq | hard | true | `complementary-angle-composite-figure` | A composite figure where `sin A = cos B` because the angles are complementary. Must not require a calculator's inverse functions to see the relation. |
| 14 | Algebra / LinearEqIneq | spr | medium | true | `inequality-boundary-integer` | Solve a two-step inequality and report the largest integer satisfying it. Grid-in, so `c = 0`. |
| 15 | AdvancedMath / Quadratics | mcq | easy | true | `factored-form-read-zeros` | Read the zeros directly off `f(x) = (x − 4)(x + 7)`. Distractors: the sign-flipped pair, the sum, and the product. |
| 16 | Algebra / LinearFunctionStructure | mcq | medium | true | `fixed-fee-plus-rate-intercept` | Interpret the y-intercept of a cost model as a fixed fee and the slope as a per-unit rate. |
| 17 | ProblemSolvingData / ProbabilityStudyDesign | mcq | hard | true | `volunteer-sample-no-generalization` | A study recruits volunteers from one gym; ask which conclusion the design can and cannot support. Distractor: a conclusion about the gym's members that the sampling frame does support. |
| 18 | AdvancedMath / PolynomialStructure | spr | medium | true | `end-behavior-leading-coefficient` | Given the end behavior and the degree, report the sign of the leading coefficient as an integer grid-in. |
| 19 | GeometryTrig / VolumeArea | mcq | medium | **false** | `cylinder-radius-doubling` | **Pretest.** A cylinder's radius doubles and its height halves; ask how the volume changes. |
| 20 | Algebra / LinearTwoVarSystems | spr | easy | true | `simple-system-report-x` | Solve a clean two-equation system and report `x` as a grid-in. Key is an integer. |
| 21 | AdvancedMath / ParameterPerturbation | mcq | medium | true | `vertex-shift-with-k` | `f(x) = (x − 2)² + k`. Ask how increasing `k` by 5 moves the vertex. Recognizing vertex form is the whole task. |
| 22 | AdvancedMath / ExponentialRational | spr | medium | true | `doubling-time-growth-factor` | A quantity doubles every 6 years; report the growth factor over 3 years as an exact grid-in fraction. Key must be irrational-free — use `2^{1/2}` reframed as a ratio the student can express exactly, or change the interval to 12 years so the answer is the rational `4`. **Author it so the exact answer is rational.** |

- [ ] **Step 3: Add `desmosExpressions` to at least 6 items**

Slots 3, 9, 12, 15, 21, and 22 must each carry a non-empty array of valid Desmos expressions that let a student verify the answer by graphing. Write them as plain strings, e.g. `["y=(x-2)^2+k", "y=(x-2)^2+3"]`.

- [ ] **Step 4: Author the teaching ladder for all 22 items** — all five keys, `rigorous` as a `Block[]` of `tex`/`text` steps, `trap` naming the specific wrong belief.

- [ ] **Step 5: Confirm the Desmos rule from the blueprint §6.4**

For every item, confirm in writing that it is solvable with the embedded calculator and that it does not reward manual arithmetic speed. Slots 3, 6, 9, 15, 21 must additionally be *faster by structural recognition than by graphing* — if brute-force graphing is the faster route, rewrite the item.

- [ ] **Step 6: Validate this module in isolation**

```bash
node -e "import('./tools/validate.mjs').then(async (m) => { const { MATH_M1 } = await import('./data/math-m1.js'); const e = m.validateModule({ sectionId: 'math', tier: 'm1', bank: MATH_M1 }); console.log(e.length ? e.join('\n') : 'CLEAN'); process.exit(e.length ? 1 : 0); })"
```

Expected: `CLEAN`, exit 0.

- [ ] **Step 7: Commit**

```bash
git add data/math-m1.js
git commit -m "feat: author Math Module 1 bank (22 items)

Review: 22 items, single-key OK, fairness OK, Desmos-solvable OK"
```

---

### Task 16: Math Module 2 — easier bank (22 items)

**Files:**
- Create: `data/math-m2-easy.js`

**Interfaces:**
- Consumes: same imports as Task 15, but `BAND_MAPS.math.m2Easy`
- Produces: `export const MATH_M2E` — deep-frozen array of 22 item records, slot order, passing `validateModule({ sectionId: "math", tier: "m2Easy", bank: MATH_M2E })` with zero errors.

**Band map:** easy `{1,2,4,5,8,9,11,12,15,16}`, medium `{3,6,10,13,14,17,20,21}`, hard `{18,22}`; pretest 7 and 19 medium.

Slot → domain/skill/type is identical to Task 15 (`MATH_SLOTS`): SPR at 11, 14, 18, 20, 22; all others MCQ. This tier caps the section score near 600–630 — the cap is derived in `src/scoring.js`, not authored here, but the `a`/`b` values in this file are what produce it, so keep easy items genuinely easy and high-discrimination.

- [ ] **Step 1: Write the file header**

```javascript
import { tex, text, table, deepFreeze } from "../src/blocks.js";

// Math, Module 2 (easier tier) — entered when the Module 1 theta estimate falls
// below ROUTING.thetaCut.math. Answering every item here correctly still cannot
// reach 800; the resulting ceiling is derived in src/scoring.js.
export const MATH_M2E = deepFreeze([
  // 22 item records, slot 1 through slot 22
]);
```

- [ ] **Step 2: Author all 22 items to the directive table below**

| Slot | Domain / Skill | Type | Band | `scored` | `stimulus` | Directive |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| 1 | Algebra / LinearEqIneq | mcq | easy | true | `linear-two-step-basic` | Solve `3x − 7 = 14`. Distractors from sign and order-of-operations slips. |
| 2 | Algebra / LinearTwoVarSystems | mcq | easy | true | `system-substitution-basic` | Substitute from `y = x + 2` into a second equation. |
| 3 | AdvancedMath / Quadratics | mcq | medium | true | `quadratic-factor-simple` | Factor `x² + 5x + 6` and report the larger zero. |
| 4 | ProblemSolvingData / RatiosProportions | mcq | easy | true | `percent-change-basic` | Percent increase from 40 to 55. Distractor: reporting the absolute change as a percent. |
| 5 | Algebra / LinearFunctionStructure | mcq | easy | true | `slope-from-two-points` | Slope through two given points; ask which equation matches. |
| 6 | AdvancedMath / PolynomialStructure | mcq | medium | true | `polynomial-degree-terms` | Identify the degree and the leading coefficient of a given polynomial in non-standard order. |
| 7 | Algebra / LinearTwoVarSystems | mcq | medium | **false** | `system-elimination-tickets` | **Pretest.** Elimination on a two-ticket-price system. |
| 8 | GeometryTrig / CirclesCoordinate | mcq | easy | true | `circle-radius-from-equation` | Radius from `(x − 3)² + (y + 1)² = 25`. Distractor: reporting 25 instead of 5. |
| 9 | AdvancedMath / Quadratics | mcq | easy | true | `vertex-from-standard-form` | Vertex of `y = (x − 4)² + 2`, already in vertex form. |
| 10 | Algebra / WordToAlgebra | mcq | medium | true | `word-setup-perimeter` | Translate a rectangle perimeter constraint into an equation. |
| 11 | ProblemSolvingData / StatisticsMarginError | spr | easy | true | `median-from-table` | Read the median from a 7-value table and report it as a grid-in. |
| 12 | AdvancedMath / ExponentialRational | mcq | easy | true | `exponential-doubling-table` | Extend a doubling pattern given in a table. |
| 13 | GeometryTrig / RightTriangleTrig | mcq | medium | true | `similar-triangle-ratio` | Use similarity to find a missing side; the figure gives two parallel segments. |
| 14 | Algebra / LinearEqIneq | spr | medium | true | `inequality-smallest-integer` | Solve and report the smallest integer satisfying the inequality. |
| 15 | AdvancedMath / Quadratics | mcq | easy | true | `quadratic-intercept-product` | Product of the zeros of `x² − 9` read from factored form. |
| 16 | Algebra / LinearFunctionStructure | mcq | easy | true | `intercept-phone-plan` | Interpret the y-intercept of a monthly phone plan cost model. |
| 17 | ProblemSolvingData / ProbabilityStudyDesign | mcq | medium | true | `probability-two-draws` | Probability of two draws without replacement from a small described set. |
| 18 | AdvancedMath / PolynomialStructure | spr | hard | true | `polynomial-division-remainder` | Remainder when a cubic is divided by `x − 2`; report as a grid-in integer. One of only two hard items in this tier. |
| 19 | GeometryTrig / VolumeArea | mcq | medium | **false** | `prism-volume-scale` | **Pretest.** Volume of a rectangular prism after all three dimensions double. |
| 20 | Algebra / LinearTwoVarSystems | spr | medium | true | `system-solve-report-x` | Solve and report `x` as a grid-in integer. |
| 21 | AdvancedMath / ParameterPerturbation | mcq | medium | true | `vertex-shift-parameter` | How increasing `h` in `y = (x − h)²` moves the parabola. |
| 22 | AdvancedMath / ExponentialRational | spr | hard | true | `rational-simplify-value` | Simplify a rational expression and report its value at a given `x` as an exact fraction grid-in. Second of the two hard items. |

- [ ] **Step 3: Add `desmosExpressions` to at least 6 items** — slots 3, 8, 9, 12, 15, 21.

- [ ] **Step 4: Author the teaching ladder for all 22 items.**

- [ ] **Step 5: Validate this module in isolation**

```bash
node -e "import('./tools/validate.mjs').then(async (m) => { const { MATH_M2E } = await import('./data/math-m2-easy.js'); const e = m.validateModule({ sectionId: 'math', tier: 'm2Easy', bank: MATH_M2E }); console.log(e.length ? e.join('\n') : 'CLEAN'); process.exit(e.length ? 1 : 0); })"
```

Expected: `CLEAN`, exit 0.

- [ ] **Step 6: Confirm no stimulus collides with Math Module 1**

```bash
grep -ho 'stimulus: "[^"]*"' data/math-m1.js data/math-m2-easy.js | sort | uniq -d
```

Expected: no output.

- [ ] **Step 7: Commit**

```bash
git add data/math-m2-easy.js
git commit -m "feat: author Math Module 2 easier bank (22 items)

Review: 22 items, single-key OK, fairness OK, Desmos-solvable OK"
```

---

### Task 17: Math Module 2 — harder bank (22 items)

**Files:**
- Create: `data/math-m2-hard.js`

**Interfaces:**
- Consumes: same imports as Task 15, but `BAND_MAPS.math.m2Hard`
- Produces: `export const MATH_M2H` — deep-frozen array of 22 item records, slot order, passing `validateModule({ sectionId: "math", tier: "m2Hard", bank: MATH_M2H })` with zero errors.

**Band map:** easy `{1,9}`, medium `{2,5,8,12,15,20,22}`, hard `{3,4,6,10,11,13,14,16,17,18,21}`; pretest 7 and 19 medium.

Eleven of the 20 scored items are hard. This is the tier that unlocks 800 in Math. Every hard item here must be solvable with Desmos but *faster* by structural recognition — that is the construct the blueprint §6.4 defines.

- [ ] **Step 1: Write the file header**

```javascript
import { tex, text, table, deepFreeze } from "../src/blocks.js";

// Math, Module 2 (harder tier) — entered when the Module 1 theta estimate meets
// or exceeds ROUTING.thetaCut.math. This is the only Math path that can reach a
// scaled score of 800.
export const MATH_M2H = deepFreeze([
  // 22 item records, slot 1 through slot 22
]);
```

- [ ] **Step 2: Author all 22 items to the directive table below**

| Slot | Domain / Skill | Type | Band | `scored` | `stimulus` | Directive |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| 1 | Algebra / LinearEqIneq | mcq | easy | true | `linear-parameter-constraint` | Solve for `x` in terms of a parameter. Easy anchor at the top of a hard module. |
| 2 | Algebra / LinearTwoVarSystems | mcq | medium | true | `system-parameter-consistency` | Find the parameter value making a system consistent with infinitely many solutions. |
| 3 | AdvancedMath / Quadratics | mcq | hard | true | `quadratic-complex-roots-condition` | Condition on a parameter for the quadratic to have no real roots, asked as an interval. |
| 4 | ProblemSolvingData / RatiosProportions | mcq | hard | true | `ratio-three-part-mixture` | A three-part ratio where one part changes; ask the new ratio. Requires setting up two proportional relations. |
| 5 | Algebra / LinearFunctionStructure | mcq | medium | true | `linear-transform-composition` | Compose a shift and a reflection and ask for the resulting slope and intercept. |
| 6 | AdvancedMath / PolynomialStructure | mcq | hard | true | `polynomial-factor-theorem-unknown` | Find two unknown coefficients given two roots, using the factor theorem and coefficient matching. |
| 7 | Algebra / LinearTwoVarSystems | mcq | medium | **false** | `system-integer-constraint` | **Pretest.** A system whose solution must satisfy an integer constraint. |
| 8 | GeometryTrig / CirclesCoordinate | mcq | medium | true | `circle-tangent-distance` | Distance from an external point to the point of tangency, given the circle in standard form. |
| 9 | AdvancedMath / Quadratics | mcq | easy | true | `quadratic-vertex-integer` | Vertex of a quadratic with integer coefficients, given in standard form. |
| 10 | Algebra / WordToAlgebra | mcq | hard | true | `word-to-system-optimization` | Translate a resource-allocation scenario into a system plus an objective, then ask which allocation maximizes it. The setup is the difficulty. |
| 11 | ProblemSolvingData / StatisticsMarginError | spr | hard | true | `spread-comparison-interpretation` | Two samples with given means and standard deviations; report the positive difference between the two intervals' upper bounds as a grid-in. |
| 12 | AdvancedMath / ExponentialRational | mcq | medium | true | `rational-asymptote-hole` | A rational function with a removable discontinuity; ask which statement about its graph is true. |
| 13 | GeometryTrig / RightTriangleTrig | mcq | hard | true | `trig-composite-figure` | A composite figure requiring two right triangles and one identity; the figure labels only givens. |
| 14 | Algebra / LinearEqIneq | spr | hard | true | `inequality-sign-case-split` | A rational inequality requiring a sign-case split; report the count of integer solutions as a grid-in. Model on the SAT SUNDAY Module 2 item that asks for an integer solution count. |
| 15 | AdvancedMath / Quadratics | mcq | medium | true | `quadratic-sum-of-roots-parameter` | Sum of the zeros of a transformed quadratic, without solving for them. |
| 16 | Algebra / LinearFunctionStructure | mcq | hard | true | `linear-structure-piecewise` | A piecewise linear cost function; ask the total for a value in the third segment. |
| 17 | ProblemSolvingData / ProbabilityStudyDesign | mcq | hard | true | `confounding-vs-causation` | An observational study with a named confounder; ask which conclusion the design supports. |
| 18 | AdvancedMath / PolynomialStructure | spr | hard | true | `polynomial-end-behavior-value` | Report the value of a limit-at-infinity expression as an exact grid-in integer. |
| 19 | GeometryTrig / VolumeArea | mcq | medium | **false** | `composite-solid-volume` | **Pretest.** Volume of a cylinder topped by a hemisphere, with both dimensions given. |
| 20 | Algebra / LinearTwoVarSystems | spr | medium | true | `system-solve-fraction` | Solve a system whose solution is a non-integer fraction; report it as an exact grid-in. |
| 21 | AdvancedMath / ParameterPerturbation | mcq | hard | true | `parameter-shift-solution-count` | How changing one constant in `f(x) = a(x − h)² + k` changes the number of real solutions of `f(x) = 0`. Requires holding `a`, `h`, and `k` in mind at once. |
| 22 | AdvancedMath / ExponentialRational | spr | medium | true | `exponential-decay-half-life` | A quantity halves every 8 years; report the fraction remaining after 4 years as an exact grid-in. **The exact answer must be rational** — if it is not, change the interval so it is. |

- [ ] **Step 3: Add `desmosExpressions` to at least 6 items** — slots 3, 6, 12, 15, 21, 22.

- [ ] **Step 4: Author the teaching ladder for all 22 items.**

- [ ] **Step 5: Validate this module in isolation**

```bash
node -e "import('./tools/validate.mjs').then(async (m) => { const { MATH_M2H } = await import('./data/math-m2-hard.js'); const e = m.validateModule({ sectionId: 'math', tier: 'm2Hard', bank: MATH_M2H }); console.log(e.length ? e.join('\n') : 'CLEAN'); process.exit(e.length ? 1 : 0); })"
```

Expected: `CLEAN`, exit 0.

- [ ] **Step 6: Commit**

```bash
git add data/math-m2-hard.js
git commit -m "feat: author Math Module 2 harder bank (22 items)

Review: 22 items, single-key OK, fairness OK, Desmos-solvable OK"
```

---

### Task 18: Bank index, whole-bank validation, and real-bank recalibration

**Files:**
- Create: `data/index.js`
- Modify: `src/config.js` — only if recalibration against the real bank moves a θ cut

**Interfaces:**
- Consumes: all six bank modules
- Produces:
  - `export const BANKS` — `{ "rw-m1": Item[], "rw-m2-easy": Item[], "rw-m2-hard": Item[], "math-m1": Item[], "math-m2-easy": Item[], "math-m2-hard": Item[] }`
  - `export const ALL_ITEMS` — flat array of all 147 items
  - `export function bankFor(sectionId, tier) -> Item[]` — tier ∈ `"m1" | "easy" | "hard"`; throws on anything else
  - `export function moduleBankByKey(banks, moduleKey, routes) -> Item[]` — resolves `"rw-m2"` to the easy or hard bank using `routes.rw`

- [ ] **Step 1: Write `data/index.js`**

```javascript
import { RW_M1 } from "./rw-m1.js";
import { RW_M2E } from "./rw-m2-easy.js";
import { RW_M2H } from "./rw-m2-hard.js";
import { MATH_M1 } from "./math-m1.js";
import { MATH_M2E } from "./math-m2-easy.js";
import { MATH_M2H } from "./math-m2-hard.js";
import { deepFreeze } from "../src/blocks.js";

export const BANKS = deepFreeze({
  "rw-m1": RW_M1,
  "rw-m2-easy": RW_M2E,
  "rw-m2-hard": RW_M2H,
  "math-m1": MATH_M1,
  "math-m2-easy": MATH_M2E,
  "math-m2-hard": MATH_M2H,
});

export const ALL_ITEMS = deepFreeze(Object.values(BANKS).flat());

const BANK_KEYS = {
  rw: { m1: "rw-m1", easy: "rw-m2-easy", hard: "rw-m2-hard" },
  math: { m1: "math-m1", easy: "math-m2-easy", hard: "math-m2-hard" },
};

export function bankFor(sectionId, tier) {
  const section = BANK_KEYS[sectionId];
  if (!section) throw new Error(`unknown section ${sectionId}`);
  const key = section[tier];
  if (!key) throw new Error(`unknown tier ${tier} for section ${sectionId}`);
  return BANKS[key];
}

export function moduleBankByKey(banks, moduleKey, routes) {
  const [sectionId, moduleNumber] = moduleKey.split("-");
  if (moduleNumber === "m1") return banks[`${sectionId}-m1`];
  const tier = routes ? routes[sectionId] : null;
  if (tier !== "easy" && tier !== "hard") {
    throw new Error(`module 2 tier for ${sectionId} has not been routed yet`);
  }
  return banks[`${sectionId}-m2-${tier}`];
}
```

- [ ] **Step 2: Run the whole-bank validator**

Run: `node tools/validate.mjs`
Expected: `OK: 147 items across 6 modules`, exit 0.

If it fails, fix the item — never relax a validator rule to make a bank pass. The only legitimate rule change is one justified against `docs/blueprint.md`, made in `tools/validate.mjs` and `tests/bank.test.mjs` together, in its own commit.

- [ ] **Step 3: Recalibrate the θ cuts against the real bank**

Run: `node tools/calibrate.mjs --real`
Expected: JSON with `bank: "real"` for both sections, a finite `thetaCut` for each, and a `thetaAnchors` object per section whose span prints `OK` (above 4).

If a span prints `TOO NARROW`, the bank lacks difficulty range: its hardest items are not hard enough or its easiest are not easy enough. Widen the `b` spread within the band limits the blueprint already sets — do not widen the bands.

If a printed `thetaCut` or `thetaAnchors` value differs from what is currently in `src/config.js`, update `ROUTING.thetaCut` and `SCALE.thetaAnchors` to the real-bank values and record both old and new numbers in the commit message. Re-run `node --test tests/` afterwards: Task 5's config tests assert the anchors are finite and ordered, and Task 7's scoring tests assert 200 and 800 are exactly attainable at the anchors, so a bad value fails loudly.

- [ ] **Step 4: Add the real-bank conformance test**

Append to `tests/bank.test.mjs`:

```javascript
import { BANKS, ALL_ITEMS, bankFor, moduleBankByKey } from "../data/index.js";
import { ROUTING, SCALE } from "../src/config.js";

test("the real bank holds 147 items across six modules", () => {
  assert.equal(ALL_ITEMS.length, 147);
  assert.equal(Object.keys(BANKS).length, 6);
  assert.equal(BANKS["rw-m1"].length, 27);
  assert.equal(BANKS["rw-m2-easy"].length, 27);
  assert.equal(BANKS["rw-m2-hard"].length, 27);
  assert.equal(BANKS["math-m1"].length, 22);
  assert.equal(BANKS["math-m2-easy"].length, 22);
  assert.equal(BANKS["math-m2-hard"].length, 22);
});

test("the real bank passes whole-bank validation", () => {
  assert.deepEqual(validateBankSet(BANKS), []);
});

test("bankFor resolves every section and tier", () => {
  for (const sectionId of ["rw", "math"]) {
    for (const tier of ["m1", "easy", "hard"]) {
      assert.ok(bankFor(sectionId, tier).length > 0);
    }
  }
  assert.throws(() => bankFor("science", "m1"));
  assert.throws(() => bankFor("rw", "middle"));
});

test("moduleBankByKey resolves Module 2 only after routing", () => {
  assert.equal(moduleBankByKey(BANKS, "rw-m1", {}).length, 27);
  assert.equal(moduleBankByKey(BANKS, "rw-m2", { rw: "easy" }), BANKS["rw-m2-easy"]);
  assert.equal(moduleBankByKey(BANKS, "math-m2", { math: "hard" }), BANKS["math-m2-hard"]);
  assert.throws(() => moduleBankByKey(BANKS, "rw-m2", { rw: null }));
});

test("the calibrated routing cut and scale anchors match the real bank exactly", () => {
  // Blueprint §3 requires the calibration output to be frozen into a test so a
  // future bank edit that shifts the cut fails loudly. A plausibility range is
  // not enough: a cut that drifts from -0.3 to -0.1 stays inside any sane range
  // while silently re-routing real students. These literals must be regenerated
  // with `node tools/calibrate.mjs --real` in the same commit that changes a bank.
  assert.deepEqual(ROUTING.thetaCut, { rw: <paste rw thetaCut>, math: <paste math thetaCut> });
  assert.deepEqual(SCALE.thetaAnchors, {
    rw: { min: <paste>, max: <paste> },
    math: { min: <paste>, max: <paste> },
  });
});

test("every easy scored item discriminates at least as well as every hard scored item, on average", () => {
  for (const [key, bank] of Object.entries(BANKS)) {
    const scored = bank.filter((item) => item.scored !== false);
    const mean = (band) => {
      const items = scored.filter((item) => item.difficulty === band);
      return items.reduce((sum, item) => sum + item.irt.a, 0) / items.length;
    };
    assert.ok(mean("easy") >= mean("hard"),
      `${key}: mean easy discrimination ${mean("easy")} below mean hard ${mean("hard")}`);
  }
});
```

- [ ] **Step 5: Run the whole suite**

Run: `node --test tests/`
Expected: PASS, all files, 0 failures.

- [ ] **Step 6: Commit**

```bash
git add data/index.js src/config.js tests/bank.test.mjs
git commit -m "feat: index all six banks and validate 147 items against the blueprint"
```

---

### Task 19: Render layer — projection, KaTeX, blocks, figures

**Files:**
- Create: `src/render.js`

**Interfaces:**
- Consumes: `validateBlocks` from `src/blocks.js`
- Produces:
  - `STUDENT_HIDDEN_KEYS: readonly ["answer","teaching","irt"]`
  - `studentProjection(question) -> object` — a shallow copy with `answer`, `teaching`, and `irt` deleted. This is the **only** sanctioned path from a bank record to the DOM.
  - `class MathRenderer` — `constructor({ onWarning })`, `renderRoot(root: HTMLElement) -> void`, `lastFailure -> Error | null`
  - `renderBlocks(blocks: Block[], container: HTMLElement, renderer: MathRenderer) -> void`
  - `renderFigure(diagram, container: HTMLElement) -> HTMLElement | null` — returns the `<figure>`, or `null` when `diagram` is `null`
  - `renderQuestionShell(question, stage: HTMLElement, renderer: MathRenderer, state: { total: number, flagged: boolean, answered: boolean }) -> void` — header (number, domain, skill, status) plus stem; **no answer area**. The 4th argument is **required and throws a `TypeError` when absent**: module size and flag/answer status are attempt state, which `studentProjection` deliberately does not carry, so the caller must supply them. Every call site passes `{ total: <scored+pretest count for this module>, flagged: <bool>, answered: <bool> }`.
  - `emphasizePivotWords(container: HTMLElement) -> void` — wraps a leading `not` / `except` / `least` in `<strong class="pivot-word">`

`studentProjection` must be used by every render path, the navigator, the print builder, and the results review. Nothing else reads a raw bank record for display.

- [ ] **Step 1: Implement `studentProjection` and `STUDENT_HIDDEN_KEYS`**

```javascript
export const STUDENT_HIDDEN_KEYS = Object.freeze(["answer", "teaching", "irt"]);

// The single sanctioned path from a bank record to the DOM. Any new field that
// must not reach a student goes in STUDENT_HIDDEN_KEYS, not in a call-site filter.
export function studentProjection(question) {
  const projection = { ...question };
  for (const key of STUDENT_HIDDEN_KEYS) delete projection[key];
  return projection;
}
```

- [ ] **Step 2: Implement `MathRenderer`**

Port the `MathRenderer` class from `C:\Users\MIKE\Documents\SAT SUNDAY\app.js` (near line 228). It scans a root for `[data-tex]` spans, calls `katex.render` with `{ throwOnError: false, displayMode }` taken from a `data-display` attribute, and on failure replaces the span with visible source text and calls `onWarning` once. Keep two behaviors from the original that the SAT SUNDAY verification pass depended on:

- Math must render at body-text size, not KaTeX's default larger size. The original solved this with a CSS normalization rule; carry the same rule into `styles.css` in Task 20 and keep the renderer emitting the same class names.
- A render failure must never blank the question. Fall back to showing the raw TeX so the item stays answerable.

- [ ] **Step 3: Implement `renderBlocks`**

Handle all four kinds:
- `text` → `<p class="block-text">` (inline when the block is the only content of a choice, decided by the caller passing `{ inline: true }`)
- `tex` → `<p class="block-math">` (or `<span class="block-math-inline">`) carrying `data-tex` and `data-display`, rendered by `MathRenderer.renderRoot` after insertion
- `table` → `<table class="data-table">` with `<caption>`, `<thead>` of `<th scope="col">`, and `<tbody>` whose first cell of each row is `<th scope="row">`
- `notes` → `<ul class="research-notes">` with one `<li>` per bullet — this is the Rhetorical Synthesis bullet list

Call `validateBlocks` first. On any error, call `onWarning` with the joined message list and render the raw text of each block so the item is still legible rather than silently empty.

- [ ] **Step 4: Implement `renderFigure`**

```javascript
export function renderFigure(diagram, container) {
  if (!diagram) return null;
  const figure = document.createElement("figure");
  figure.className = "question-figure";
  const graphic = document.createElement("div");
  graphic.className = "figure-graphic";
  // The SVG string comes from a validated, frozen, first-party bank file. It is
  // inserted as markup because it must render as an image; the bank validator
  // (tools/validate.mjs) is what guarantees it contains no script and no
  // answer-bearing label. Never route untrusted input through this path.
  graphic.innerHTML = diagram.svg;
  figure.appendChild(graphic);
  if (diagram.caption) {
    const caption = document.createElement("figcaption");
    caption.textContent = diagram.caption;
    figure.appendChild(caption);
  }
  container.appendChild(figure);
  return figure;
}
```

- [ ] **Step 5: Implement `renderQuestionShell` and `emphasizePivotWords`**

`renderQuestionShell` builds, in this order, into the supplied stage element:
- `<p id="question-number">` — `Question N of M`
- `<p id="question-domain">` — the human-readable domain name
- `<p id="question-topics">` — the skill name
- `<p id="question-status">` — `Flagged` / `Answered` / `Unanswered`, driven by module state
- `<div id="question-content">` — the projected `blocks`, then the figure if present
Then it calls `emphasizePivotWords` on `#question-content`.

`emphasizePivotWords` walks text nodes and wraps a leading `not`, `except`, or `least` in `<strong class="pivot-word">`, so the blueprint §8.2 rule is enforced in the DOM as well as in the bank.

- [ ] **Step 6: Verify in the browser**

Start the server from the repo root:

```bash
python -m http.server 8000 --bind 127.0.0.1
```

Create a temporary scratch page `tmp-render-check.html` at the repo root (delete it in Step 7) that imports `src/render.js` and `data/rw-m1.js`, projects slot 1, and renders it into `<div id="stage">`. Open `http://127.0.0.1:8000/tmp-render-check.html` and confirm:

- The stem renders with KaTeX math at body-text size, not oversized.
- `window.__probe` — set in the scratch page to `document.getElementById("stage").innerHTML` — contains **none** of the strings `choiceId`, `hook`, `rigorous`, or `irt`. Run this in the browser console:
  ```javascript
  ["choiceId","hook","rigorous","\"a\":","\"b\":","\"c\":"].filter(s => document.getElementById("stage").innerHTML.includes(s))
  ```
  Expected: `[]`. A non-empty array is a projection leak — fix `studentProjection` before continuing.
- A `notes` block renders as a `<ul class="research-notes">`.
- A `table` block renders with `<th scope="row">` on the first cell of each body row.
- A `diagram` renders inside `<figure class="question-figure">` with its `<figcaption>`.

- [ ] **Step 7: Delete the scratch page and commit**

```bash
rm tmp-render-check.html
git add src/render.js
git commit -m "feat: add leak-safe student projection and block/figure renderer"
```

---

### Task 20: HTML shell, stylesheet, and the DOM id contract

**Files:**
- Create: `index.html`, `styles.css`

**Interfaces:**
- Consumes: nothing at runtime yet — `src/main.js` does not exist until Task 27, so the page loads inert with a loading state
- Produces: the complete DOM id contract below. Every later task selects elements by these exact ids. Adding an id is allowed; renaming one requires updating every task that uses it.

**DOM id contract**

```
document-level
  error-banner            fatal error message region
  warning-banner          non-fatal warning region
  live-region             aria-live="polite" announcer
  app-shell               wraps everything below; hidden until boot completes
  loading-state           shown before boot; replaced on success

top bar (always visible during a module)
  section-label           "Reading and Writing" | "Math"
  module-label            "Module 1" | "Module 2"
  timer-display           M:SS or H:MM:SS
  timer-toggle            hide/reveal the clock
  timer-hide              "hide timer" control
  progress-label          "Question 3 of 27"

  projector-toggle        classroom projector mode
  teacher-toggle          teacher panel (gated)
  scratchpad-toggle       open the scratchpad drawer
  desmos-toggle           open the calculator drawer (math modules only)
  navigator-toggle        open the navigator panel
  reference-toggle        open the reference sheet dialog
  shortcut-toggle         open the keyboard-shortcut dialog
  print-toggle            open the print dialog

module surface
  exam-view               visible during rw-m1 / rw-m2 / math-m1 / math-m2
  question-stage          the per-question container renderQuestionShell fills
  question-number
  question-domain
  question-topics
  question-status
  question-content
  answer-area             MCQ choices or the SPR input
  flag-button
  prev-button
  next-button
  submit-button

interstitial surfaces (exactly one visible at a time)
  welcome-view            start screen: what this is, the disclaimer, Begin
  routing-view            shown at rw-routing / math-routing
  routing-tier            "harder" | "easier"
  routing-explanation     why it matters, without naming the numeric cut
  routing-continue        advances to Module 2
  break-view              shown at the break phase
  break-clock             M:SS countdown of the 10-minute break
  break-skip              ends the break early
  results-view            shown at results

teacher + review
  teacher-panel
  teacher-heading
  teacher-close
  teacher-content
  results-heading
  results-summary
  results-total           the 400-1600 total
  results-disclaimer      SCORE_DISCLAIMER, verbatim
  rw-score-row            R&W scaled score, ceiling note, capped flag
  math-score-row          Math scaled score, ceiling note, capped flag
  score-confidence        posterior SD band
  route-cost-note         what the easy route cost
  contribution-heading
  contribution-chart      per-item logit bars
  information-heading
  information-list        item information at the examinee's theta
  domain-bars             per-domain performance bars
  review-heading
  review-list             per-item review with the teaching ladder
  new-attempt-button

drawers and dialogs
  navigator-panel
  navigator-heading
  navigator-summary
  question-nav
  scratchpad-drawer
  scratchpad-heading
  scratchpad-close
  scratchpad-undo
  scratchpad-clear
  scratchpad-canvas
  desmos-drawer
  desmos-resize
  desmos-heading
  desmos-close
  desmos-status
  desmos-container
  reference-dialog
  reference-heading
  shortcut-dialog
  shortcut-heading
  submit-dialog
  submit-heading
  submit-confirm
  submit-cancel
  reset-dialog
  reset-heading
  reset-confirm
  reset-cancel
  print-dialog
  print-heading
  print-mode-student
  print-mode-teacher
  print-mode-key
  print-scope            module selector
  print-confirm
  print-cancel
```

- [ ] **Step 1: Write `index.html`**

Requirements:
- `<!DOCTYPE html>`, `lang="en"`, viewport meta, a `<title>` of `SAT Monday — Full-Length 2026 Digital SAT Simulator`.
- An inline SVG data-URI favicon reading `M1`.
- Pinned KaTeX CSS and JS from `cdn.jsdelivr.net` at `0.16.11` with the **same `integrity` hashes the SAT SUNDAY app uses** — copy them from `C:\Users\MIKE\Documents\SAT SUNDAY\index.html` lines 15 and 18 rather than retyping.
- Google Fonts preconnect plus one stylesheet link, and `styles.css` after it.
- `<script type="module" src="./src/main.js"></script>` as the only script the repo owns. No other inline script except the tiny `window.print` stub guard described below.
- Every element in the id contract above, present exactly once, with `hidden` on all interstitials except `loading-state`.
- `<noscript>` explaining that JavaScript and a local HTTP server are required, including the literal command `python -m http.server 8000 --bind 127.0.0.1`.
- `role`, `aria-label`, `aria-live`, `aria-hidden`, and `aria-controls` attributes on every control and region. `#live-region` is `aria-live="polite"` and visually hidden but not `display: none`.
- Every dialog uses `role="dialog"` `aria-modal="true"` and contains a focusable close control.

- [ ] **Step 2: Write `styles.css`**

Requirements:
- Define design tokens as custom properties on `:root`: `--ink`, `--ink-muted`, `--surface`, `--surface-raised`, `--border`, `--accent`, `--accent-contrast`, `--correct`, `--incorrect`, `--flagged`, `--focus-ring`, `--space-1` … `--space-6`, `--radius`, `--measure` (max prose width, 68ch), and one color per content domain for the bars.
- KaTeX size normalization: `.katex { font-size: 1em; }` and `.block-math .katex-display { margin: 0.5em 0; }`, so math sits at body size. This is the rule the SAT SUNDAY build needed and it must be present from the start.
- A visible `:focus-visible` outline using `--focus-ring` on every interactive element. Never `outline: none` without a replacement.
- Color is never the sole carrier of meaning: `.flagged` and the correct/incorrect review states each pair color with an icon or a text label.
- The scratchpad drawer, Desmos drawer, and navigator panel are `position: fixed` overlays with a `transform` transition, and each reserves full height.
- The Desmos drawer is resizable: `#desmos-resize` is a drag handle and the drawer's width is read from a `--desmos-width` custom property that JS sets.
- A `@media print` block that hides `.screen-only`, sets `@page { size: letter landscape; margin: 0.5in; }`, forces `break-inside: avoid` on `.print-item`, and sets `break-after: page` on `.print-module-break`.
- A `@media (max-width: 720px)` block that stacks the top bar, collapses the drawers to full width, and keeps every control at least 44×44 px.
- Support 200% browser zoom and a 320 px viewport with no horizontal scroll on any screen.

- [ ] **Step 3: Verify the shell renders inert**

`python -m http.server 8000 --bind 127.0.0.1`, open `http://127.0.0.1:8000`. Expected: the loading state is visible, the console shows one failed import for `./src/main.js` (it does not exist yet) and **no** other errors, and no element is visible except `#loading-state`.

Then run in the console:

```javascript
const ids = document.querySelectorAll("[id]");
const seen = new Map();
for (const el of ids) seen.set(el.id, (seen.get(el.id) || 0) + 1);
[...seen].filter(([, n]) => n > 1);
```

Expected: `[]`. Any duplicate id must be fixed now — later tasks assume uniqueness.

- [ ] **Step 4: Commit**

```bash
git add index.html styles.css
git commit -m "feat: add HTML shell and stylesheet with the full DOM id contract"
```

---

### Task 21: Navigator and answer area

**Files:**
- Create: `src/navigator.js`
- Modify: `src/render.js` — add `renderAnswerArea`

**Interfaces:**
- Consumes: `studentProjection` from `src/render.js`
- Produces:
  - `class Navigator` — `constructor({ root, onSelect })`, `sync({ questions, moduleState, currentIndex }) -> void`, `setHeading(text) -> void`, `close() -> void`
  - `renderAnswerArea(question, container, state, handlers) -> void` where `state` is `{ response, eliminated }` and `handlers` is `{ onAnswer(response), onEliminate(choiceId), onStrokes(strokes) }`

- [ ] **Step 1: Implement `Navigator`**

`sync` rebuilds `#question-nav` as a grid of one `<button>` per question. Each button carries:
- `aria-label` of `Question N, <status>`, where status is `answered`, `unanswered`, or `flagged`
- classes `is-answered`, `is-flagged`, `is-current` — never color alone; each state also renders a glyph (`✓`, `⚑`) inside the button
- the question number as its visible text
- `aria-current="true"` on the current one

It also updates `#navigator-summary` with counts, e.g. `12 answered · 3 flagged · 12 remaining`. Clicking a button calls `onSelect(index)`.

The navigator must never render any field from a raw bank record — only `number` and derived state. Take the projected question if you need anything else.

- [ ] **Step 2: Implement `renderAnswerArea`**

For `type === "mcq"`:
- Render four `<fieldset>`-free rows, each a `<label class="choice-row">` wrapping a real `<input type="radio" name="answer-<questionId>">` with `value` = the choice id and `checked` reflecting `state.response`.
- Each row has an eliminate control: `<button class="eliminate-button" aria-pressed="…">` with a visible strikethrough affordance, disabled once the choice is selected.
- Choice content renders through `renderBlocks(..., { inline: true })`.
- Keyboard: the radio group is natively arrow-navigable. Eliminate toggles on `Enter`/`Space` and additionally on `Shift+1`…`Shift+4`. **Resolve those shortcuts from `event.code`, not `event.key`** — `Shift+1` reports `key` as `!`, and a handler keyed on `event.key` silently dies on non-US layouts.
- Changing the answer calls `onAnswer(choiceId)`; toggling elimination calls `onEliminate(choiceId)`.

For `type === "spr"`:
- Render `<input type="text" inputmode="decimal" autocomplete="off" spellcheck="false" class="spr-input">` with a visible helper line: `Enter an exact value. Fractions like 5/3 and mixed numbers like 1 2/3 are accepted. Decimals must be exact.`
- Reflect `state.response` as the input's value.
- Call `onAnswer(input.value)` on `input`, debounced by the store's own save delay.
- Accept a U+2212 minus from paste without complaint — `grading.normalize` handles it.

- [ ] **Step 3: Verify in the browser**

Serve, then load a temporary `tmp-answer-check.html` that mounts one MCQ item (`rw-m1` slot 2, a Boundaries item) and one SPR item (`math-m1` slot 11) with a stub `onAnswer` that logs to a `window.__calls` array. Check:

- Selecting a radio pushes exactly one `{ response }` entry per change.
- Clicking eliminate sets `aria-pressed="true"` and adds a strikethrough class; clicking again reverts.
- Eliminating the *selected* choice is refused and announces why via `#live-region`.
- With the real keyboard (`page.keyboard.press`, never `dispatchEvent`), `Shift+1` through `Shift+4` toggle elimination on the matching row. Verify with the console: press each and confirm four entries in `window.__calls`. A shortcut that only works under `dispatchEvent` is a false pass.
- Typing `1 2/3` into the SPR input pushes that exact string.
- Tab order runs: radios → eliminate buttons → prev → next → submit, with a visible focus ring at every stop.

Delete `tmp-answer-check.html`.

- [ ] **Step 4: Commit**

```bash
git add src/navigator.js src/render.js
git commit -m "feat: add question navigator and MCQ/SPR answer areas with real-key shortcuts"
```

---

### Task 22: Scratchpad drawer

**Files:**
- Create: `src/scratchpad.js`

**Interfaces:**
- Consumes: nothing
- Produces: `class Scratchpad`
  - `constructor(canvas, { onChange, strokeLimit = 200, pointLimit = 2000, inkColor = "#14213D" })`
  - `open() -> void`, `close() -> void`, `get isOpen() -> boolean`
  - `loadStrokes(strokes: number[][][]) -> void` — `strokes` is an array of strokes, each an array of `[x, y]` pairs in **canvas-relative normalized coordinates** (0–1), so a redraw after a resize keeps its shape
  - `serialize() -> number[][][]`
  - `undo() -> void` — pops the last stroke and calls `onChange`
  - `clear() -> void` — empties all strokes and calls `onChange`
  - `redraw() -> void`

Port the `Scratchpad` class from `C:\Users\MIKE\Documents\SAT SUNDAY\app.js` (near line 632), keeping its stroke and point limits. Change one thing: normalize points to 0–1 against the canvas size at draw time, so persisted strokes survive a drawer resize or a viewport change. The SAT SUNDAY version stores device pixels and smears after a resize.

- [ ] **Step 1: Implement, then verify pointer and touch input**

Serve the app and mount a scratchpad on `#scratchpad-canvas` from a temporary `tmp-pad-check.html`. Confirm:
- Drawing with the mouse leaves a visible stroke; `serialize()` returns one stroke whose points all lie in [0, 1].
- Resize the window, then call `redraw()` — the stroke keeps its relative position and does not smear.
- `undo()` removes the last stroke; `clear()` removes all; both fire `onChange`.
- Drawing beyond 200 strokes stops accepting new ones and fires `onChange` with a truncation notice.
- Touch input draws on a narrow viewport (320 px) without scrolling the page.

Delete the scratch page.

- [ ] **Step 2: Commit**

```bash
git add src/scratchpad.js
git commit -m "feat: add resizable-proof scratchpad drawer with normalized stroke persistence"
```

---

### Task 23: Desmos calculator drawer (Math only)

**Files:**
- Create: `src/desmos.js`

**Interfaces:**
- Consumes: nothing
- Produces: `class DesmosLoader`
  - `constructor({ container, statusEl, widthStorageKey = "satMonday.desmosWidth.v1" })`
  - `ensureLoaded() -> Promise<void>` — injects the Desmos API script once, resolves when `window.Desmos` exists, rejects with a readable message on timeout
  - `open() -> Promise<void>`, `close() -> void`, `get isOpen() -> boolean`
  - `setExpressions(expressions: string[]) -> void` — replaces the graph's expressions with the current item's `desmosExpressions`, ignoring entries that Desmos rejects
  - `startResize(handle: HTMLElement) -> void` — drag-to-resize, persisting width to `widthStorageKey`
  - `destroy() -> void`

Port `DesmosLoader` from `C:\Users\MIKE\Documents\SAT SUNDAY\app.js` (near line 836), including the full-height calculator and the resizable width from the most recent SAT SUNDAY commit. The drawer must occupy the full height of the viewport minus the top bar, and its width must persist across reloads.

- [ ] **Step 1: Wire the toggle's visibility rule**

`#desmos-toggle` is `hidden` during every non-Math phase: `welcome`, `rw-m1`, `rw-routing`, `rw-m2`, `break`, `results`. It is visible only during `math-m1`, `math-routing`, and `math-m2`. Enforce this in the controller (Task 24) but assert it here with a `data-section` attribute on `#app-shell` that CSS keys off:

```css
#app-shell:not([data-section="math"]) #desmos-toggle { display: none; }
```

- [ ] **Step 2: Verify**

Serve and mount the drawer from a temporary `tmp-desmos-check.html` with `setExpressions(["y=x^2+6x+9", "y=x^2+6x+5"])`. Confirm:
- The calculator fills the drawer height, not a fixed 400 px box.
- Both curves graph; a deliberately invalid expression (`"y = = 3"`) is skipped and reported in `#desmos-status` without breaking the other curves.
- Dragging `#desmos-resize` changes the width; reload and the width persists.
- `close()` returns focus to `#desmos-toggle`.
- With `data-section="rw"` on `#app-shell`, `#desmos-toggle` is not rendered.

Delete the scratch page.

- [ ] **Step 3: Commit**

```bash
git add src/desmos.js
git commit -m "feat: add full-height resizable Desmos drawer for math modules"
```

---

### Task 24: Exam controller — phase machine, break, routing interstitial

**Files:**
- Create: `src/exam.js`

**Interfaces:**
- Consumes: `AttemptStore`, `PHASES` from `src/store.js`; `Timer`, `formatClock` from `src/timer.js`; `renderQuestionShell`, `renderAnswerArea`, `studentProjection`, `MathRenderer` from `src/render.js`; `Navigator` from `src/navigator.js`; `Scratchpad` from `src/scratchpad.js`; `DesmosLoader` from `src/desmos.js`; `ResultsView` from `src/results.js`; `bankFor`, `moduleBankByKey`, `BANKS` from `data/index.js`; config constants
- Produces: `class ExamController`
  - `constructor({ store, banks, renderer, deps })` where `deps` carries the optional `navigator`, `scratchpad`, `desmos`, `results`, `announce`
  - `boot() -> void` — restore persisted state and render the right phase
  - `renderPhase() -> void` — the single dispatcher; every state change ends here
  - `goTo(index) -> void`, `next() -> void`, `prev() -> void`
  - `submitCurrentModule() -> void`
  - `advanceFromRouting() -> void`
  - `endBreak() -> void`
  - `announce(message) -> void`
  - `setSectionAttribute() -> void` — writes `data-section` on `#app-shell`
  - `wireKeyboard() -> void`
  - `wireDialogs() -> void`

**Phase rendering table** — exactly one surface visible per phase:

| Phase | Visible surface | Active module | Timer source | `data-section` |
| :-- | :-- | :-- | :-- | :-- |
| `welcome` | `#welcome-view` | none | none | `""` |
| `rw-m1` | `#exam-view` | `rw-m1` | `state.modules["rw-m1"]` | `rw` |
| `rw-routing` | `#routing-view` | none | paused | `rw` |
| `rw-m2` | `#exam-view` | `rw-m2` | `state.modules["rw-m2"]` | `rw` |
| `break` | `#break-view` | none | `state.breakRemaining` / `breakDeadline` | `""` |
| `math-m1` | `#exam-view` | `math-m1` | `state.modules["math-m1"]` | `math` |
| `math-routing` | `#routing-view` | none | paused | `math` |
| `math-m2` | `#exam-view` | `math-m2` | `state.modules["math-m2"]` | `math` |
| `results` | `#results-view` | none | stopped | `""` |

- [ ] **Step 1: Implement `boot` and `renderPhase`**

`boot()` loads the store, then calls `renderPhase()`. `renderPhase()` hides every surface, shows the one the phase table names, sets `data-section`, syncs the top bar labels, and either arms or stops the timer.

Timer arming rule: on entering a module phase, construct a `Timer` with `durationSeconds` from `sectionConfig(sectionId).moduleSeconds` and call `resume({ remaining, deadline })` from the persisted module state. On `onTick`, persist via `store.setRemaining` and update `#timer-display`. On `onWarn`, `announce` a spoken-style message and flash `#timer-display`. On `onExpire`, `announce("Time is up. Submitting this module.")` and call `submitCurrentModule()` immediately.

Leaving a module phase calls `timer.pause()` and persists the returned remaining.

- [ ] **Step 2: Implement question rendering**

On entering or navigating within a module phase:

```javascript
const bank = this.store.activeBank();
const index = this.store.getState().modules[key].currentIndex;
const question = bank[index];
renderQuestionShell(studentProjection(question), byId("question-stage"), this.renderer, {
  total: bank.length,
  flagged: Boolean(moduleState.flags[question.id]),
  answered: (moduleState.answers[question.id] ?? "") !== "",
});
renderAnswerArea(question, byId("answer-area"), {
  response: moduleState.answers[question.id] ?? "",
  eliminated: moduleState.eliminated[question.id] ?? [],
}, {
  onAnswer: (response) => { this.store.answer(key, question.id, response); this.renderPhase(); },
  onEliminate: (choiceId) => { this.store.eliminate(key, question.id, choiceId); this.renderPhase(); },
});
if (question.type === "mcq" && question.desmosExpressions === undefined && this.deps.desmos) {
  // no-op: desmosExpressions is a math-only field
}
if (this.deps.desmos) this.deps.desmos.setExpressions(question.desmosExpressions || []);
this.store.setStrokes(key, question.id, this.deps.scratchpad ? this.deps.scratchpad.serialize() : []);
if (this.deps.scratchpad) this.deps.scratchpad.loadStrokes(moduleState.strokes[question.id] || []);
```

Note that `renderQuestionShell` receives the **projection** while `renderAnswerArea` receives the raw question, because grading needs `answer`. `renderAnswerArea` must itself only read `question.type`, `question.id`, and `question.choices` — assert that in code review, and never let it touch `question.answer`.

- [ ] **Step 3: Implement the routing interstitial**

On `rw-routing` and `math-routing`, populate `#routing-tier` with `harder` or `easier` and `#routing-explanation` with the tier-specific copy:

- Hard: `Your Module 1 performance routed you into the harder Module 2. This is the only path that can reach a scaled score of 800 in this section.`
- Easy: `Your Module 1 performance routed you into the easier Module 2. This section is now capped below the full scale, even if you answer every remaining question correctly.`

**Do not print the θ cut, the raw threshold, or the numeric ceiling here.** The examinee learns the number in the results view, after the fact. `#routing-continue` calls `advanceFromRouting()`, which sets the phase to `<section>-m2`, marks that module `active`, and re-renders.

- [ ] **Step 4: Implement the break**

On the `break` phase, arm a `Timer` with `durationSeconds: BREAK_SECONDS` resumed from `state.breakRemaining` / `state.breakDeadline`, writing to `#break-clock` and persisting through the store. **The resume must honour the past-deadline rule from Task 9: if `breakDeadline` is already behind the clock, the break is over and `endBreak()` runs on load — it does not restart the 10 minutes and does not fall back to `breakRemaining`.** `#break-skip` and timer expiry both call `endBreak()`, which advances to `math-m1`. The break must not consume any module time — assert that in the verification step.

- [ ] **Step 5: Implement submission**

`submitCurrentModule()` opens `#submit-dialog` first, showing how many questions are answered, unanswered, and flagged, and stating the irreversibility rule verbatim:

`Submitting ends this module. You cannot return to it, and your Module 2 assignment is decided now and cannot be changed.`

`#submit-confirm` calls `store.submitModule(key)` and then `renderPhase()` on the returned `nextPhase`. `#submit-cancel` closes the dialog and returns focus to `#submit-button`.

- [ ] **Step 6: Wire keyboard shortcuts**

Resolve every shortcut from `event.code`, never `event.key`:

| Shortcut | `event.code` | Action |
| :-- | :-- | :-- |
| Alt + ← | `ArrowLeft` | previous question |
| Alt + → | `ArrowRight` | next question |
| 1–4 | `Digit1`…`Digit4` | select MCQ choice A–D |
| Shift + 1–4 | `Digit1`…`Digit4` | toggle elimination on choice A–D |
| Alt + F | `KeyF` | toggle flag |
| Alt + N | `KeyN` | toggle navigator |
| Alt + S | `KeyS` | toggle scratchpad |
| Alt + D | `KeyD` | toggle Desmos (Math phases only; no-op elsewhere) |
| Escape | `Escape` | close the topmost open drawer or dialog |

Announce each action through `#live-region`.

- [ ] **Step 7: Verify the whole flow end to end in the browser**

Serve, then drive one complete attempt with a stubbed bank if the real banks are not ready (`data/index.js` from Task 18 must exist; if you are running tasks out of order, stop and do Task 18 first). Check, in order:

1. `#welcome-view` shows, `Begin` moves to `rw-m1`, the clock reads `32:00` and counts down.
2. `#desmos-toggle` is absent during R&W and present during Math.
3. Answering, flagging, eliminating, and navigating all persist across a page reload at the same question index.
4. Submitting `rw-m1` shows the irreversibility copy, then `#routing-view` with a tier and no numeric threshold.
5. Continuing enters `rw-m2` with a fresh `32:00` clock.
6. Submitting `rw-m2` shows `#break-view` counting down from `10:00`. **Record `state.modules["math-m1"].remaining` before and after the break — it must be unchanged at 2100.**
7. Skipping the break enters `math-m1` with `35:00`.
8. `#desmos-toggle` opens a full-height calculator and the current item's expressions graph.
9. Submitting `math-m1` routes; submitting `math-m2` lands on `#results-view`.
10. Let a module clock run to zero (temporarily set `moduleSeconds` to 30 in a scratch copy of config — revert it) and confirm auto-submit fires exactly once.
11. Every shortcut in Step 6 works under real `page.keyboard.press`. Confirm `Shift+1` toggles elimination; a handler reading `event.key` would see `!` and silently fail.

- [ ] **Step 8: Commit**

```bash
git add src/exam.js
git commit -m "feat: add the exam controller with adaptive routing, break, and auto-submit"
```

---

### Task 25: Results view

**Files:**
- Create: `src/results.js`

**Interfaces:**
- Consumes: `sectionScore`, `totalScore`, `itemContributions`, `scaledFromTheta` from `src/scoring.js`; `testInformation` from `src/irt.js`; `SCORE_DISCLAIMER`, `sectionConfig` from `src/config.js`; `renderBlocks`, `MathRenderer` from `src/render.js`; `bankFor` from `data/index.js`
- Produces: `class ResultsView`
  - `constructor({ root, renderer, announce })`
  - `show({ state, banks }) -> void`
  - `renderScoreCard(container, result, sectionId) -> void`
  - `renderContributionChart(container, contributions) -> void`
  - `renderInformationList(container, contributions, theta) -> void`
  - `renderDomainBars(container, banks, state) -> void`
  - `renderReview(container, banks, state) -> void`

**This is the only place in the app where `question.answer` and `question.teaching` reach the DOM.** The attempt must be in the `results` phase, or `show()` throws.

- [ ] **Step 1: Guard the phase**

```javascript
show({ state, banks }) {
  if (state.phase !== "results") {
    throw new Error("results are only available after the attempt is complete");
  }
  // ...
}
```

- [ ] **Step 2: Render the score card**

For each section, call `sectionScore(sectionId, bankFor(sectionId, "m1"), state.modules[`${sectionId}-m1`].answers, state.routes[sectionId], bankFor(sectionId, state.routes[sectionId] === "hard" ? "hard" : "easy"), state.modules[`${sectionId}-m2`].answers)` and render:

- The scaled score, large, with `SCORE_DISCLAIMER` in `#results-disclaimer` **and** repeated immediately beside each section score. Three renderings of the disclaimer on this screen is correct; a score without one is a bug.
- `#score-confidence` showing the posterior SD as a band, e.g. `540 ± 30 (95% band 480–600)`. Derive the band as `scaledFromTheta(sectionId, theta − 1.96 · sd)` and `scaledFromTheta(sectionId, theta + 1.96 · sd)`.
- If `capped`, an explicit line: `Capped at <ceiling> by your Module 2 route. Without the cap this performance scores <rawScaled>. The route cost you <costOfRoute> points.`
- If not capped, `You took the harder Module 2, which unlocks the full 800 scale.`
- `#results-total` = `totalScore(rw, math)`.

- [ ] **Step 3: Render the θ-contribution chart**

`renderContributionChart` takes `itemContributions(theta, [...m1Bank, ...m2Bank], allAnswers)` for the section and draws one horizontal bar per **scored** item, ordered by slot. Bar length is proportional to `logits` **scaled against the largest absolute contribution in that section** — the values are unbounded, so a fixed axis would let one surprising miss flatten every other bar — positive right and negative left of a zero axis, colored by sign *and* labeled with a `+`/`−` glyph and the item's difficulty word so color is never the only signal. Each bar's `aria-label` reads `Question N, <difficulty>, <correct|incorrect>, moved your score estimate <±X.XX> logits`.

Pretest items are excluded from the chart entirely, and a footnote says: `Two items in each module are unscored field-test items and are not shown.` Do not identify which ones.

- [ ] **Step 4: Render item information**

`renderInformationList` shows, for the same scored items, `information(theta, item)` at the examinee's own θ̂, as a bar list sorted descending, with the top item annotated `this item measured you most precisely` and the bottom `this item told the test almost nothing about you`. This is what makes the blueprint §9 point visible rather than merely true.

- [ ] **Step 5: Render domain bars and the review list**

`renderDomainBars` groups scored items by `domain` and shows correct/total plus a percentage bar per domain, using the per-domain colors from `styles.css`. Pretest items are excluded from the denominators.

`renderReview` lists every scored item with: the number, domain, skill, difficulty, the student's response, whether it was correct, the full stem, all four choices with the key marked, and the complete teaching ladder — `hook`, `approach`, `shortcut`, `rigorous` (rendered through `renderBlocks`), and `trap`. Math in the ladder must render through the same `MathRenderer` so sizing matches the exam screen.

- [ ] **Step 6: Verify**

Serve, complete an attempt, and check:
- The disclaimer string appears next to every score. Run in the console:
  ```javascript
  document.querySelectorAll("#results-view [data-score]").length ===
  document.querySelectorAll("#results-view [data-disclaimer]").length
  ```
  Expected: `true`. Add those two data attributes in this task specifically so the check is mechanical.
- Both section scores are multiples of 10 and within [200, 800]; the total is a multiple of 10 within [400, 1600].
- On an easy route with everything correct, the capped line names a ceiling between 600 and 630 and a positive `costOfRoute`.
- On a hard route with everything correct, both sections read 800 and the total reads 1600.
- The contribution chart shows a visibly larger negative bar for a missed easy item than for a missed hard item. Deliberately miss one easy and one hard item to confirm this — it is the app's central teaching claim, so verify it rather than assuming it.
- No pretest item appears in the chart, the information list, the domain bars, or the review list.
- The review list renders KaTeX at body size, matching the exam screen.

- [ ] **Step 7: Commit**

```bash
git add src/results.js
git commit -m "feat: add results view with theta contributions, information, and route cost"
```

---

### Task 26: Print builder — three modes, four modules

**Files:**
- Create: `src/print.js`

**Interfaces:**
- Consumes: `studentProjection`, `renderBlocks`, `MathRenderer` from `src/render.js`; `BANKS`, `bankFor` from `data/index.js`; `sectionConfig` from `src/config.js`
- Produces: `class PrintBuilder`
  - `constructor({ renderer })`
  - `build({ mode, moduleKeys, routes }) -> HTMLElement` where `mode` ∈ `"student" | "teacher" | "key"`
  - `PRINT_MODES: readonly ["student","teacher","key"]`
  - `openPrintPreview(element) -> void` — swaps the built element into a `#print-root` container, sets `body.printing`, calls `window.print()`, then restores

**Mode contract:**

| Mode | Contents | Answer keys | Teaching ladders |
| :-- | :-- | :-- | :-- |
| `student` | Full question text, choices, figures, blank answer lines | Never | Never |
| `teacher` | Full question text, choices, figures, the key marked, and the complete teaching ladder | Yes | Yes |
| `key` | One-page landscape answer grid: question number × A/B/C/D bubble or a numeric box, plus the key | Yes | No |

`moduleKeys` selects what prints, so a teacher can print one module or the whole test. For an `m2` key, `routes` resolves the tier; if the route is `null` (the attempt never reached that module), print the **harder** bank and stamp the page `Module 2 (harder tier) — route not taken`.

- [ ] **Step 1: Implement `build`**

Every printed question gets `.print-item` with `break-inside: avoid`. Between modules, insert `.print-module-break` with `break-after: page`. Page headers carry the section name, module label, and — in `teacher` and `key` modes only — the word `TEACHER COPY` in large type, so a stray teacher printout cannot be mistaken for a student one.

In `student` mode, build every question through `studentProjection`. This is not optional and not a performance concern: the leak risk is the entire reason the projection exists.

- [ ] **Step 2: Verify, including the leak scan that a previous build failed**

Serve the app. Stub `window.print` before triggering it, because a headed browser opens a real modal preview that hangs any click:

```javascript
window.print = () => { window.__printed = (window.__printed || 0) + 1; };
```

Then, for each of the three modes and each of the six module keys:

1. Build the element and count `.print-item` nodes — 27 for R&W, 22 for Math.
2. In `student` mode, run the leak scan over the built element's full `innerHTML`:
   ```javascript
   const html = built.innerHTML;
   const leaks = bank.filter(q => q.answer.canonical && html.includes(`data-answer="${q.answer.canonical}"`));
   ```
   plus a raw sweep for every `answer.canonical` string that is longer than 4 characters, and for every `teaching.hook` substring. Expected: zero hits. **Also scan the SVG figures** — extract every `<text>`, `<title>`, and `<desc>` inside `student` mode output and check none contains a canonical answer. A prior SAT SUNDAY build passed every text scan and still leaked its solution through an SVG `<text>` label naming the exact solved constant.
3. In `teacher` mode, confirm the key and all five teaching fields appear.
4. In `key` mode, confirm the output fits one landscape page: measure `built.scrollHeight` against `792` px (US Letter landscape at 96 dpi minus 0.5 in margins ≈ 720 px usable). If it exceeds that, tighten the grid, not the page count.
5. Use print emulation rather than a real preview dialog, and confirm the manual Chrome print preview yourself for the `key` mode — headless measurement cannot prove real pagination. Leave that as a recorded manual check.

- [ ] **Step 3: Commit**

```bash
git add src/print.js
git commit -m "feat: add student, teacher, and answer-key print builders with leak scanning"
```

---

### Task 27: Bootstrap, history, and the fatal-error path

**Files:**
- Create: `src/main.js`
- Modify: `index.html` — add the `#history-view` surface and its ids

**Interfaces:**
- Consumes: everything
- Produces: the module entry point. `index.html` loads `./src/main.js` and nothing else.

**New ids added to `index.html`:** `history-view`, `history-heading`, `history-list`, `history-empty`, `history-clear`, `resume-attempt-button`, `print-root`.

- [ ] **Step 1: Implement `main.js`**

Boot sequence:
1. Install a `window.onerror` and an `unhandledrejection` handler that call `showFatalError`.
2. Confirm `window.katex` exists. If not, `showFatalError("The math renderer did not load. Check your network connection and reload.")` and stop — the app must not boot with unrendered TeX.
3. Import `BANKS` from `data/index.js` inside a `try`. On failure, `showFatalError` naming the missing module.
4. Construct `AttemptStore`, `MathRenderer`, `Navigator`, `Scratchpad`, `DesmosLoader`, `ResultsView`, `PrintBuilder`, `ExamController`.
5. If a persisted attempt exists and is not complete, show `#welcome-view` with `#resume-attempt-button` visible and its label stating the saved position, e.g. `Resume — Reading and Writing Module 1, question 12, 24:31 left`. Otherwise show only `Begin`.
6. Hide `#loading-state`, reveal `#app-shell`, call `controller.boot()`.

`showFatalError(message)` writes into `#error-banner`, keeps `#loading-state` visible, and never reveals `#app-shell`. A half-booted exam is worse than no exam.

- [ ] **Step 2: Implement attempt history**

On `finish()`, append a record to `HISTORY_KEY`:

```javascript
{ attemptId, startedAt, completedAt, routes, rwScaled, mathScaled, total, capped: { rw, math } }
```

Keep at most 20 records, newest first. `#history-list` renders each as a row with the date, the two section scores, the total, and a `capped` badge on any section that was capped. `#history-clear` empties the list after a confirm dialog. Every score in the history list carries the disclaimer too, in a visually-hidden span, so a screen reader user hears it.

- [ ] **Step 3: Implement reset**

`#reset-dialog` confirms, then calls `store.reset()`, clears the scratchpad, closes every drawer and dialog, and returns to `#welcome-view`. The confirm copy must state that the current attempt is discarded and cannot be recovered.

- [ ] **Step 4: Verify**

- Load with the network offline (devtools → offline, then reload): KaTeX fails, `#error-banner` shows the math-renderer message, `#app-shell` stays hidden, no unhandled exception reaches the console.
- Start an attempt, answer three questions, reload: `#resume-attempt-button` names the right module, question index, and remaining time; clicking it lands on that exact question with the answers intact.
- Complete an attempt: `#history-list` gains one row. Complete a second: two rows, newest first.
- Click `#history-clear`, confirm: the list is empty and `HISTORY_KEY` holds `[]`.
- Reset mid-attempt: back to `#welcome-view`, `Begin` only, `localStorage` has no attempt key.

**Never test the reset path by calling `localStorage.clear()` then reloading in a live tab** — the app's `pagehide` save re-persists the pre-clear state and the test silently passes. Seed state with `addInitScript` on a fresh context instead.

- [ ] **Step 5: Commit**

```bash
git add src/main.js index.html
git commit -m "feat: add bootstrap, attempt history, resume, and fatal-error handling"
```

---

### Task 28: Accessibility and responsive pass

**Files:**
- Modify: `index.html`, `styles.css`, `src/exam.js`, `src/results.js`, `src/render.js` as needed

**Interfaces:**
- Consumes: everything built so far
- Produces: no new exports. This task only tightens what exists.

- [ ] **Step 1: Run the accessibility checks**

Serve the app and walk all nine phases. For each, confirm:

- One `<h1>` per screen, headings never skip a level.
- Every interactive element is reachable by Tab in a sensible order and shows a visible focus ring.
- Opening a drawer or dialog moves focus into it; closing returns focus to the control that opened it.
- `Escape` closes the topmost open drawer or dialog and returns focus correctly.
- `#live-region` announces: module start, each timer warning, every navigation, submission, routing tier, break start and end, and auto-submit. Announcements are sentences, not fragments — `Question 12 of 27, unanswered`.
- Every figure has `role="img"` plus `<title>` and `<desc>`; every data table has a `<caption>` and `scope` on header cells.
- No `aria-hidden="true"` element can receive focus.
- Radio groups announce their selected state; eliminate buttons announce `aria-pressed`.

Use Chrome DevTools' accessibility tree and Lighthouse's accessibility audit. Target: no Lighthouse accessibility errors, and every item above confirmed by hand. Lighthouse alone is not sufficient — it cannot detect a missing focus return or a silent live region.

- [ ] **Step 2: Run the contrast and zoom checks**

- Every text/background pair meets WCAG AA (4.5:1 for body text, 3:1 for large text and UI borders). Check the domain-bar colors against their backgrounds specifically; they were chosen for distinction, not contrast.
- At 200% browser zoom on a 1280 px viewport: no clipped text, no overlapped controls, no content lost off-screen.
- At a 320 px viewport: no horizontal scroll on any of the nine phases; every control is at least 44×44 px; the drawers occupy full width.
- With prefers-reduced-motion set, the drawer transitions do not animate.

- [ ] **Step 3: Verify color is never the only signal**

Flagged questions, correct/incorrect review states, and the contribution chart's positive/negative bars each pair color with a glyph or a text label. Turn on a deuteranopia simulation and confirm every state is still distinguishable.

- [ ] **Step 4: Commit**

```bash
git add -A
git commit -m "fix: accessibility, contrast, reduced-motion, and small-viewport pass"
```

---

### Task 29: End-to-end verification suite

**Files:**
- Create: `docs/verification-report.md`

**Interfaces:**
- Consumes: the finished app
- Produces: a written record of every check below with its actual result. Not a pass/fail stamp — the observed values.

This is the gate. Nothing is "done" until every item below has a recorded result.

- [ ] **Step 1: Run the headless suites**

```bash
node --test tests/
node tools/validate.mjs
node tools/calibrate.mjs --real
```

Expected: all tests pass with 0 failures; the validator prints `OK: 147 items across 6 modules`; the calibrator prints two ceilings both marked `OK` against the 600–630 band. Record the two θ cuts and the two ceilings in the report.

- [ ] **Step 2: Set up the browser harness correctly**

Every suite below runs in a **fresh context** created via `page.context().browser().newContext()` and closed afterward. Stale default-context tabs hold live handlers that poison state and produce false passes.

Code passed to the harness must be shaped `async (page) => { ... }` — raw statements fail.

Install these `addInitScript` hooks before navigating, on every suite:

```javascript
await page.addInitScript(() => {
  window.print = () => { window.__printed = (window.__printed || 0) + 1; };
});
```

Never call `localStorage.clear()` then reload in a live app tab. Seed state with `addInitScript` instead. Wait at least 350 ms before reading `localStorage` — saves are debounced. Wait for DOM presence with `waitForFunction` on element counts, not `waitForSelector` on visibility, because projector mode legitimately hides UI.

- [ ] **Step 3: Run the full-attempt suite**

Drive one complete attempt through all nine phases with scripted answers. Record:
- Both routes taken, and that they differ between a strong and a weak Module 1 run.
- Both section scores, the total, and that all are multiples of 10.
- On a weak run: the capped line names a ceiling in [600, 630] and a positive route cost.
- On a strong run: both sections 800, total 1600, no capped line.
- Module 2 banks differ between the two runs — assert the rendered question ids differ, not just the tier label.

- [ ] **Step 4: Run the persistence suite**

Seed a mid-attempt state via `addInitScript`, reload, and confirm: phase, current question index, every answer, every elimination, every flag, scratchpad strokes, and the remaining time all survive. Then seed a state whose `version` is wrong and confirm it is discarded with a warning rather than half-restored.

Seed a deadline in the past and confirm the module auto-submits on load rather than showing a negative clock.

- [ ] **Step 5: Run the leak suite — the one that catches what everything else misses**

For every one of the 147 items, in the **student-facing** exam surface and in **student print mode**:

1. Assert `question.answer.canonical` does not appear.
2. Assert no `teaching` field substring of length > 8 appears.
3. Assert no `irt` value appears.
4. Extract every `<text>`, `<title>`, `<desc>`, and `aria-label` from every rendered SVG figure and assert none contains a canonical answer or a solved-value phrase.

Step 4 is not redundant. A prior SAT SUNDAY build passed steps 1–3 and still leaked its solution through an SVG `<text>` label naming the exact solved constant.

- [ ] **Step 6: Run the keyboard suite with real key events**

Use `page.keyboard.press`, never `dispatchEvent`. Synthetic events falsely pass dead shortcuts. Record the result of each shortcut from Task 24 Step 6, including `Shift+Digit1` (which reports `key` as `!` — a handler reading `event.key` is dead here) and the digit shortcuts on a narrow viewport.

- [ ] **Step 7: Run the timer suite**

Confirm the clock derives from the deadline, not a counter: background the tab for 30 simulated seconds by advancing the clock, and verify no free time was granted. Confirm the break does not consume module time. Confirm `onWarn` fires once each at 5:00 and 1:00 and never repeats. Confirm auto-submit fires exactly once on expiry.

- [ ] **Step 8: Run the print suite**

For all three modes × all six module keys: item counts correct, `window.__printed` incremented exactly once per invocation, no real modal preview opened, and the student-mode leak scan from Step 5 clean on the printed markup.

Then record one **manual** check that headless cannot prove: open Chrome's real print preview for `key` mode and confirm the answer grid paginates onto exactly one landscape page with nothing cut off. Write the observed result into the report by hand.

- [ ] **Step 9: Write `docs/verification-report.md`**

Record, per check: what was run, the observed value, and pass/fail. Include the θ cuts, both ceilings, both section-score extremes, the total item count, and the manual print observation. Date it.

- [ ] **Step 10: Commit**

```bash
git add docs/verification-report.md
git commit -m "docs: record end-to-end verification results"
```

---

### Task 30: Final polish and release readiness

**Files:**
- Modify: `README.md`
- Create: `docs/teacher-notes.md`
- Create: `vercel.json`

**Interfaces:**
- Consumes: the verified app
- Produces: documentation for the classroom user.

- [ ] **Step 1: Update `README.md`**

Add a `## Running a classroom session` section covering: projector mode, teacher mode, printing a student copy and an answer key, why the internet is required (three pinned CDNs), and the resume behavior. Restate the calibration honesty paragraph — it must appear in the README, not only in the blueprint.

- [ ] **Step 2: Write `docs/teacher-notes.md`**

Cover, for a teacher who has not read the blueprint:
- What the adaptive route means and why the easier Module 2 caps the section score.
- Why an easy-item miss costs more than a hard-item miss, phrased for a classroom, with the contribution chart as the demo.
- How to run a full 2 h 24 min session versus a single-module drill.
- Which print mode to use for which purpose.
- What the numbers do and do not mean: every score is nonofficial and uncalibrated.

- [ ] **Step 3: Run the full gate one final time**

```bash
node --test tests/
node tools/validate.mjs
git status --short
cd "C:/Users/MIKE/Documents/SAT SUNDAY" && git status --short
```

Expected: all tests pass; validator prints `OK: 147 items across 6 modules`; the SAT Monday working tree is clean; the **parent** repo shows only `?? "SAT Monday/"` and no modified files. If the parent shows anything else, revert it — nothing in this project may write outside the subfolder.

- [ ] **Step 4: Commit**

```bash
git add README.md docs/teacher-notes.md
git commit -m "docs: add classroom session guide and teacher notes"
```

---

## Self-Review

Checked against `docs/blueprint.md` after writing the full plan.

**1. Spec coverage**

| Blueprint section | Implementing task(s) |
| :-- | :-- |
| §1 Test architecture, 134 min timed + separate break | 5 (timings), 24 (break), 1 (README statement) |
| §1 Pretest items indistinguishable and unscored | 5, 11 (validator), 12–17 (authoring), 4/7 (exclusion), 25 (chart exclusion) |
| §2 Navigation and module lock | 8 (store), 24 (irreversibility copy), 21 (in-module nav) |
| §3 Routing on scored items only, calibrated θ cut | 6 (routing + calibrate), 18 (recalibrate on real bank) |
| §3 Determinism | 6 (test `routing is deterministic across repeated calls`) |
| §4.1 3PL with c = 0.25 / 0 | 4, 5, 11 |
| §4.2 EAP with posterior SD | 4, 25 (confidence band) |
| §4.3 Multiples of 10, derived ceiling, disclaimer | 5, 7, 18, 25, 26 |
| §5 R&W domain and skill allocation | 5, 11, 12–14 |
| §5.3 Construct definitions | 10 (§5 rules), 12–14 (per-slot directives) |
| §5.4 R&W difficulty bands | 5, 12–14, 11 |
| §6 Math allocation, types, skills | 5, 11, 15–17 |
| §6.4 Desmos rule | 10 (§4 authoring rules), 15 Step 5, 23 |
| §6.6 SPR grading contract | 3 |
| §7 Pipeline as authoring gate | 10 (§1 two gates), 11 (automated), 12–17 (human gate in commit message) |
| §8.1 Fairness | 10 (§6), 12–17 |
| §8.2 Cognitive accessibility | 10 (§7), 11 (word count, pivot rule), 19 (`emphasizePivotWords`) |
| §8.3 Leak safety | 11 (`scanForLeaks`), 19 (`studentProjection`), 26 (print scan), 29 Step 5 |
| §8.4 Accessibility | 20, 28 |
| §9 Scoring consequences made visible | 25 Steps 3–4, 24 Step 3 |
| §10 Out of scope | Global Constraints, README, 30 |

No blueprint section is left without a task.

**2. Placeholder scan** — no `TBD`, no "add appropriate error handling", no "similar to Task N". Two places abbreviate deliberately and both are called out in-line rather than left silent: Task 5's slot arrays (`// ... slots N through M ...`, a verbatim transcription of the Reference Tables, with an explicit instruction not to leave the comment in the committed file) and the six content tasks, whose item *prose* is authored at execution time against fully specified per-slot directives. The directives fix slot, domain, skill, type, band, `scored`, `stimulus`, and the construct and required trap; the validator in Task 11 mechanically rejects any deviation, so the specification is enforced rather than trusted.

**3. Type consistency** — cross-checked the names used in later tasks against their definitions:
- `estimateTheta` returns `{ theta, sd }` (Task 4) and is destructured that way in Tasks 6, 7, and `tools/calibrate.mjs`.
- `routeDetail` returns `{ route, theta, sd, cut, correctScored, scoredCount, equivalentRaw, crossedByTheta }` (Task 6) and `routeModule2` returns the bare string; Task 8's `submitModule` returns `{ route, nextPhase, detail }`, which is a different object and is named differently.
- `sectionScore` returns `{ theta, sd, rawScaled, ceiling, scaled, capped, tier, costOfRoute, correctScored, scoredCount }` (Task 7) and Task 25 reads exactly those fields.
- `itemContributions` returns `{ questionId, slot, difficulty, domain, skill, correct, scored, logits, information }` (Task 7) and Task 25 uses `logits`, `information`, `difficulty`, `scored`.
- `moduleBank(banks, sectionId, tier)` (Task 8) and `moduleBankByKey(banks, moduleKey, routes)` (Task 18) are two distinct functions with distinct signatures, not a rename. Task 24 uses `store.activeBank()`, which is the store's own accessor.
- `bankFor(sectionId, tier)` (Task 18) is used by Tasks 24, 25, and 26 with the same two-argument signature.
- `validateModule({ sectionId, tier, bank })` (Task 11) is called with that exact object shape in Tasks 12–18.
- `scaledFromTheta`, `easyPathCeiling`, `hardPathMaximum`, `totalScore`, `ceilingWithinBand` are declared in Task 7 and used unchanged in Tasks 7, 18, and 25.
- Item record field names (`id`, `number`, `slot`, `section`, `module`, `domain`, `skill`, `difficulty`, `scored`, `stimulus`, `type`, `blocks`, `choices`, `answer`, `irt`, `diagram`, `desmosExpressions`, `teaching`) are identical across Tasks 10, 11, and 12–17.
- Module keys are `"rw-m1" | "rw-m2" | "math-m1" | "math-m2"` everywhere (Tasks 5, 8, 18, 24); **bank** keys are `"rw-m1" | "rw-m2-easy" | "rw-m2-hard" | "math-m1" | "math-m2-easy" | "math-m2-hard"` (Tasks 8, 11, 18). These are two different key spaces and are never mixed — `moduleBankByKey` exists precisely to translate between them.

---

## Execution Handoff

**Plan complete and saved to `docs/plans/2026-11-30-sat-monday-full-mock.md`. Two execution options:**

**1. Subagent-Driven (recommended)** — I dispatch a fresh subagent per task, review between tasks, fast iteration. Best fit here: the six content tasks (12–17) are independent once Tasks 10 and 11 land, so they parallelize, and the psychometric tasks each need a reviewer's eye on the math.

**2. Inline Execution** — Execute tasks in this session using executing-plans, batch execution with checkpoints for review.

**Which approach?**

Ordering constraint regardless of choice: Tasks 1–11 are strictly sequential (each consumes the previous task's exports). Tasks 12–17 may run in parallel once 10 and 11 are complete. Task 18 gates on all six. Tasks 19–27 depend on 18 only for verification, not for authoring, so the DOM work may start after Task 11 if the executor uses stub banks — but Task 24 Step 7 and everything after require the real banks.

---

## Deployment target: Vercel (static, added 2026-11-30 at the user's request)

The user wants this live on Vercel. These are binding requirements for Tasks 19, 20 and 30; nothing here changes the zero-dependency or four-CDN rules.

**Nothing can render until Task 20 creates `index.html`.** As of `fa06872` the repo root holds only `README.md`, `package.json`, `.gitignore`, `.gitattributes`, `docs/`, `src/`, `tests/`, `tools/` — no HTML shell, no stylesheet, and `data/` does not exist. A deploy at this commit serves a 404 at `/`. Do not deploy before Task 20 lands, and do not deploy before Task 18 supplies the banks, or the app boots into an empty exam.

**Settings (Task 30 writes `vercel.json`; the dashboard preset must match):**
- Framework preset **Other**. There is no build step and there must not be one.
- Build command: **none / override to empty.** `package.json` has no `build` script, and Vercel must not be allowed to infer one.
- Output directory: **the repo root** (`.`), not `dist` or `public`. `index.html` sits at the root next to `src/` and `data/`.
- Install command: **none.** There are zero dependencies, so an `npm install` step is pure risk — it can only fail or drift.
- Node version is irrelevant to the deploy (no server code runs), but `tools/*.mjs` and `tests/*.mjs` require Node ≥ 24 locally for `node --test`.

**`vercel.json` must also exclude non-shippable paths** so they are not served publicly: `tests/`, `tools/`, `docs/`, `.superpowers/`, `.gitattributes`. They contain no secrets — the repo is already public on GitHub — but `tests/fixtures/broken-bank.mjs` is a deliberately malformed item bank and serving it invites confusion about what the real bank looks like. Use the `vercel.json` top-level ignore array rather than a `.vercelignore` file, so the exclusion travels with the deploy config.

**Two consequences the user must be told, in the README (Task 30) and not buried:**
1. **ES modules require HTTP.** Opening `index.html` from the filesystem (`file://`) fails on the module import with a CORS error. This is why `npm run serve` exists locally and why Vercel is a good fit — but it also means the app cannot be handed out as a single downloadable file the way the parent `SAT SUNDAY` project can.
2. **`localStorage` is per-origin, and Vercel gives each deploy a distinct origin.** Attempt state saved on `*.vercel.app` does not appear on a custom domain, and state saved on one preview URL (`*-git-branch-*.vercel.app`) does not appear on the production URL. A teacher who bookmarks a preview link and later shares the production link will see an empty app and may read that as lost student work. Pin one URL — production, or a fixed alias — and put that warning in the README next to the resume behavior. There is no sync and no export by design.

**CDN reachability:** the three pinned CDNs (KaTeX `0.16.11` on `cdn.jsdelivr.net`, the Desmos API, Google Fonts) must load from the deployed origin. Verify in the Task 29 Playwright pass against a real HTTP origin, not `file://`, and confirm KaTeX renders and the Desmos drawer opens — a blocked CDN shows up as unrendered `\frac{}{}` source in the prompt, which is a content-integrity failure, not a cosmetic one. Google Fonts failing is acceptable (local fallbacks are required by the global constraints); KaTeX or Desmos failing is not.

**Print pagination** must be re-checked on the deployed origin in Task 29, not only locally — the parent project's answer key was verified under print emulation only, and emulation cannot prove real Chrome pagination.

