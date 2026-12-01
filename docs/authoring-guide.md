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
validation; missing keys fail validation. Two keys are conditional and their
absence is required, not merely permitted: `choices` exists on `mcq` and is
forbidden on `spr`; `desmosExpressions` exists only on `math` items. A key-set
check must therefore be "all unconditional keys present, `choices` present iff
`type === "mcq"`, `desmosExpressions` present only if `section === "math"`" —
not bare set equality.

| Key | Type | Rule |
| :-- | :-- | :-- |
| `id` | string | `<section>-<moduleTag>-q<NN>`, e.g. `rw-m1-q08`, `math-m2h-q22`. `moduleTag` ∈ `m1`, `m2e`, `m2h`. `<NN>` is the item `number` zero-padded to two digits, so item 8 is `q08`, never `q8`. Unique across the whole bank. |
| `number` | integer | 1-based position in the module. |
| `slot` | integer | Must equal `number`. Blueprint slot tables are keyed by slot. |
| `section` | `"rw"` \| `"math"` | |
| `module` | `"m1"` \| `"m2Easy"` \| `"m2Hard"` | |
| `domain` | string | Must be a key of that section's `domainCountsPerModule`. |
| `skill` | string | Must be the skill the master slot table assigns to this slot. |
| `difficulty` | `"easy"` \| `"medium"` \| `"hard"` | Two disjoint rules. **Scored slots:** the slot must appear in `BAND_MAPS[section][module][difficulty]` for the difficulty you declare. **Pretest slots** (R&W 8 and 19, Math 7 and 19) **are absent from every band map** — they are not in any difficulty list, so a band-map lookup on them always fails. For a pretest slot, skip the lookup and require `difficulty === "medium"` with `b` inside the medium band. |
| `scored` | boolean | `false` only on pretest slots — R&W 8 and 19, Math 7 and 19. |
| `stimulus` | string | Short unique kebab-case topic tag, e.g. `corvid-cache-memory`. Unique across all 147 items. Drawn from the pool in §3. |
| `type` | `"mcq"` \| `"spr"` | Must match the slot table. R&W is always `mcq`. |
| `blocks` | `Block[]` | The stem, in reading order. Non-empty. |
| `choices` | `Array<{ id, blocks }>` | Exactly four, ids `A`–`D` in order. Required for `mcq`, forbidden for `spr`. |
| `answer` | object | `mcq`: `{ kind:"mcq", choiceId, canonical }`. `spr`: `{ kind:"spr", numerator: BigInt, denominator: BigInt, canonical }` where `canonical` omits `/1` for integers. |
| `irt` | `{ a, b, c }` | `a` ∈ [0.70, 1.80]. `b` inside the band for `difficulty`. `c` = 0.25 for `mcq`, 0 for `spr`. |
| `diagram` | `null` \| `{ svg, caption }` | `svg` must be a complete `<svg>` string with `role="img"`, `<title>`, and `<desc>`. **Math items only.** R&W quantitative-evidence items carry their data in a `table` block, never in `diagram` — see §3. |
| `desmosExpressions` | `string[]` \| `undefined` | Math only. Present on at least 6 items per math module. Each entry must be valid Desmos syntax. |
| `teaching` | `{ hook, approach, shortcut, rigorous, trap }` | `rigorous` is a `Block[]`. All five keys required and non-empty. |

`Block` is one of `tex`/`text`/`table`/`notes` from `src/blocks.js`. Use the
tagged-template `tex` helper for all math — never a hand-escaped string.

The two structured block shapes, exactly as `src/blocks.js` validates them:

- `table` — `value` is `{ head: string[], rows: string[][], caption?: string }`.
  Every row must have the same length as `head`; a ragged row fails validation
  with `table row <i> length <n> does not match head length <m>`.
- `notes` — `value` is a `string[]` of bullet texts, each non-empty after
  trimming. **`notes` is used only by RhetoricalSynthesis items and must carry
  exactly 4 to 6 bullets** (blueprint §5). `src/blocks.js` enforces only
  "non-empty", so the 4–6 cardinality is the bank validator's job — a 3-bullet
  or 7-bullet notes block must fail `npm run validate`, not slip through.
  Bullets are the research notes the student synthesizes; the stem states the
  goal (which note to emphasize), and the correct option must be the only one
  that both satisfies the goal and stays factually consistent with every bullet.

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
| CommandEvidenceQuantitative | 6 | 6 | ≥2 two-unit tables inviting a units misreading, ≥2 tables whose claim concerns a rate or a change across rows, ≥2 tables comparing groups |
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
- The bands are `easy` b ∈ [−2.5, −0.6], `medium` b ∈ (−0.6, 0.8], `hard`
  b ∈ (0.8, 2.8]. **`easy` is closed at both ends; `medium` and `hard` are open
  at the low end and closed at the high end.** So a `b` of exactly −0.6 is
  `easy`, a `b` of exactly 0.8 is `medium`, and a `b` of exactly 2.8 is `hard`.
  The validator implements this as `b >= min && b <= max` for `easy` and
  `b > min && b <= max` for `medium` and `hard`. `IRT_LIMITS.bands` in
  `src/config.js` stores only the raw endpoints and carries no inclusivity
  information, so this paragraph is the normative statement of the convention —
  an off-by-one here silently reclassifies boundary items and invalidates the
  θ-cut calibration.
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
- Named characters must have varied, non-stereotyped names and roles; do not
  default every doctor to one gender or every engineer to one ethnicity.
- Across the bank, occupations pattern by gender or ethnicity. Reviewers check
  this per batch, not per item.

## 7. Cognitive accessibility checklist

- R&W stem text is 25–150 words (`countWords` over `blocks`; `tex` counts as 0).
- No double negatives in any stem or option.
- Any technical term a specialist knows but a 10th grader may not is defined
  inline in the stimulus.
- At most one level of syntactic subordination per sentence in an R&W stem.
  Sentences needing two levels get split.
- If the stem turns on `not`, `except`, or `least`, **write the bare word and
  do nothing else.** `render.js` walks the rendered text nodes and wraps a
  leading or trailing `not` / `except` / `least` in `<strong class="pivot-word">`
  automatically. A pivot word buried mid-sentence is not caught mechanically —
  reword so the pivot lands at the start or the end, or catch it at the human
  review gate.
- **Never put HTML markup in a `text` block.** Text blocks are rendered with
  `textContent`, so `<strong>`, `<em>`, `<u>`, and `<br>` all reach the student
  as literal characters. The validator rejects any tag in a `text` block. For
  emphasis or underlining inside prose, use a separate `tex` block —
  `tex`\underline{\text{attributable}}`` — which is how §9 marks the
  WordsInContext blank. For math, always use `tex`.
- Every figure has `role="img"`, a `<title>`, and a `<desc>` that describe only
  what is *given*.

## 8. Leak safety

No student-facing surface may contain the answer or a paraphrase of it. The
validator scans, for every item: `blocks`, `diagram.svg`, `diagram.caption`,
and every `<title>`, `<desc>`, and `aria-label` inside the SVG, for the item's
`answer.canonical` string.

**`choices` is deliberately excluded from that scan.** On an MCQ the canonical
answer *is* the text of the keyed choice, so scanning the choices would reject
every multiple-choice item in the bank — including the worked example in §10.
The leak the scan exists to catch is the answer escaping into the *stem* or a
*figure*, where a student could read it off without doing the work; the keyed
choice containing the key is not a leak, it is the answer. For `spr` items there
are no choices, and `blocks` plus `diagram` are the whole student-facing surface.

The "numeric constant that is the solved value rather than a given" half of this
rule is **not** mechanically decidable — no validator can tell which constants in
a stimulus are givens. That check belongs to the human review gate in §1, not to
`npm run validate`.

`answer.canonical` is a display and print field only; grading never reads it
(`gradeMcq` compares the chosen letter, `gradeSpr` compares BigInt rationals).
Derive it as the minimal exact answer string — for MCQ the keyed choice's text,
for SPR the canonicalized rational with `/1` omitted on integers.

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
    { id: "D", blocks: [text("provisionally ascribable")] },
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

Word count of `blocks` here is 40 — inside 25–150 (the `tex` block contributes
0, so only the two `text` blocks count). Three distractors, each
wrong for a nameable reason: B overclaims (`definitively` contradicts the final
clause's "cannot establish"), C contradicts the stimulus (nothing suggests a
stylistic mismatch), and D is the required near-synonym trap — `ascribable`
carries attribution of *authorship*, which the final clause explicitly rules out,
while `assignable` carries the cataloguer's act of tentatively filing the letter
against a known hand. A and D differ only in that register, which is what the
WordsInContext construct in blueprint §5 demands; the contextual evidence, not
rarity, is what separates them.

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
