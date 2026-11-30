# SAT Monday — 2026 Digital SAT Blueprint (improved)

This is the specification the implementation plan argues from. It restates the source
outline where the outline is correct, and corrects or extends it where it is loose,
self-contradictory, or silent on something a simulator must decide.

Every correction is marked **[FIX]** (the outline is wrong or ambiguous) or
**[ADD]** (the outline is silent and a simulator must choose).

---

## 1. Test architecture

The 2026 SAT is delivered in the College Board Bluebook app as a multistage adaptive
test (MST). Two scored sections, four individually timed modules, one mandatory break.

| Section | Module | Items presented | Scored | Pretest | Time |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Reading & Writing | Module 1 (baseline) | 27 | 25 | 2 | 32 min |
| Reading & Writing | Module 2 (routed: easier **or** harder) | 27 | 25 | 2 | 32 min |
| — | Break | — | — | — | 10 min |
| Math | Module 1 (baseline) | 22 | 20 | 2 | 35 min |
| Math | Module 2 (routed: easier **or** harder) | 22 | 20 | 2 | 35 min |
| **Total** | | **98** | **90** | **8** | **134 min timed** |

**[FIX] The 2 h 14 min figure excludes the break.** 64 + 70 = 134 min = 2 h 14 min of
*timed* testing. The 10-minute break is additional, so wall-clock elapsed time is
≈ 2 h 24 min. The source outline's table implies 144 minutes fit inside 2 h 14 min;
they do not. SAT Monday treats the break as an untimed interstitial: it does not
consume module time, and the examinee may end it early.

**[ADD] Section order is fixed.** Bluebook always administers Reading & Writing first,
then Math. There is no option to reverse. SAT Monday does not offer one.

**[ADD] Pretest items are indistinguishable and unscored.** Each module embeds exactly
2 pretest items, marked `scored: false` in the data. They render identically to scored
items, are interleaved so they never form a visible cluster, and are excluded from
every ability estimate, routing decision, raw score, and scaled score. A pretest item
must never be labeled as such in any student-facing surface.

---

## 2. Navigation and module lock semantics

**[ADD]** These rules are load-bearing for the simulator and absent from the outline:

1. **Within a module**, the examinee may move freely forward and backward, flag items,
   eliminate MCQ choices, and change answers until the module timer expires or they
   submit.
2. **Across modules, movement is impossible and irreversible.** Submitting Module 1 ends
   it permanently. The examinee cannot return to Module 1 to check an answer, and the
   routing decision cannot be revisited. The UI must state this on the submission
   confirmation dialog, in those terms.
3. **Timer expiry auto-submits** the current module and, if a Module 2 remains in that
   section, routes immediately.
4. **Module 2 routing is computed at Module 1 submission**, before the Module 2 screen
   appears. A "routing" interstitial tells the examinee which tier they entered and why
   it matters, but does not reveal the numeric threshold.

---

## 3. Routing (the adaptive engine)

```
            MODULE 1 — fixed baseline difficulty mix
                          │
                 scored items only
                          │
              EAP θ estimate (3PL IRT)
                          │
              ┌───────────┴───────────┐
        θ ≥ cut                 θ < cut
              ▼                       ▼
   MODULE 2 — HARDER         MODULE 2 — EASIER
   unlocks full 800          section score capped
```

**[FIX] Route on scored items only.** The outline's published thresholds — "≥ 18 of 27
in R&W; ≥ 15 of 22 in Math" — use denominators that include pretest items. Pretest
items cannot count: their correctness is unknown to the scoring model by construction.
Converted to scored-item denominators, the equivalent thresholds are **16 of 25 (R&W)**
and **13 of 20 (Math)**.

**[FIX] The "65–70%" figure is folk wisdom, not College Board policy.** No published
routing rule exists. SAT Monday therefore does not hardcode a percentage. It hardcodes
a **θ cut per section**, and derives that cut empirically: a calibration simulation
(`tools/calibrate.mjs`) generates synthetic examinees across θ ∈ [−3.5, +3.5], draws
response vectors from the actual Module 1 item parameters, and reports the θ at which
the median simulated examinee reaches the equivalent raw threshold above. That θ becomes
`config.js` `routing.thetaCut.rw` / `routing.thetaCut.math`. The simulation output is
frozen into a test so a future bank edit that shifts the cut fails loudly.

**[ADD] Routing must be stable and reproducible.** Given the same response vector and
the same bank, the route is deterministic. No randomness, no time dependence.

---

## 4. IRT scoring

### 4.1 Model

Three-parameter logistic (3PL), per the outline:

```
P(correct | θ) = c + (1 − c) · 1 / (1 + exp(−a(θ − b)))
```

- **b** — difficulty, logits. Bank range [−2.5, +2.8].
- **a** — discrimination. Bank range [0.70, 1.80].
- **c** — pseudo-guessing. **[ADD]** `c = 0.25` for every four-option MCQ item and
  `c = 0` for every student-produced response (SPR) item. SPR has no option list to
  guess from, and assigning it 0.25 would systematically inflate low-ability estimates.
  R&W is 100% MCQ. Math is ~77% MCQ / ~23% SPR.

Every item carries explicit `irt: { a, b, c }` in its data record. No item inherits a
default silently — the bank validator rejects a missing or out-of-range parameter.

### 4.2 Ability estimation

**[ADD] EAP, not MLE.** Maximum-likelihood θ diverges on all-correct and all-wrong
response patterns, which are exactly the patterns a strong or weak examinee produces on
a short module. SAT Monday uses **expected a posteriori** estimation with a standard
normal prior over a fixed quadrature grid (θ from −4 to +4 in steps of 0.1, 81 nodes):

```
θ̂ = Σ_q θ_q · L(θ_q) · φ(θ_q) / Σ_q L(θ_q) · φ(θ_q)
```

where `L` is the 3PL likelihood of the observed scored responses and `φ` the prior.
The posterior SD is also computed and surfaced as a confidence band, because a
single-point score with no uncertainty is misleading on a 25-item module.

Pretest items are excluded from `L` unconditionally.

### 4.3 Scaled score

**[ADD] Section scores are multiples of 10, range 200–800.** College Board reports
section scores in 10-point increments; a simulator reporting 613 is visibly fake.

**[FIX] A fixed linear θ → score map does not reach 800.** Mapping θ ∈ [−3.5, +3.5]
linearly onto [200, 800] looks natural and is wrong in practice: EAP with a standard
normal prior shrinks toward 0, so a *perfect* performance on the harder path — 45
scored items, all correct — estimates at only θ̂ ≈ 3.05, which maps to 761. A student
who answers everything correctly must see 800, or the instrument reads as broken.

SAT Monday therefore anchors the scale **empirically per section**, using two θ values
computed from that section's own banks by `tools/calibrate.mjs`:

```
θmax(section) = EAP θ for every scored item correct on the HARDER path (M1 + M2-hard)
θmin(section) = EAP θ for every scored item wrong   on the EASIER path (M1 + M2-easy)

scaled = 200 + 600 · (θ̂ − θmin) / (θmax − θmin)
clamp to [200, 800]
scaled = 10 · round(scaled / 10)
```

This makes 800 exactly attainable (a perfect harder-path performance is the anchor) and
200 exactly attainable, and it is honest about what the scale is: an anchoring to *this*
bank's achievable range, not a reproduction of College Board's equating tables. The
anchors are calibrated constants in `src/config.js`, frozen into a test the same way the
routing cuts are, and recomputed whenever a bank changes.

Total score = R&W scaled + Math scaled, range 400–1600, also a multiple of 10.

**[FIX] The easier-path ceiling is a configured policy constant, not a derived value.**
An earlier draft of this blueprint proposed computing the ceiling as the score produced
by a perfect response vector on the easier path, on the theory that it would land in the
600–630 band if the item parameters were sensible. It does not, and it cannot. Computed
against the blueprint's own band allocations, a perfect easier-path performance yields
θ̂ ≈ 2.62 and a score near 720 under any monotone θ → score map, because EAP saturates
toward the top of the grid whenever every item is correct — the difficulty of the items
barely moves the estimate once nothing is missed.

The reason is that the real 600–630 cap is **not an IRT emergent property at all**. It is
an administrative consequence of College Board's equating: the easier Module 2 simply
carries a raw-to-scaled conversion table that tops out lower. No amount of item-parameter
tuning reproduces it from θ alone.

SAT Monday therefore configures the ceiling directly:

```
EASY_PATH_CEILING = { rw: 620, math: 620 }
```

620 is the midpoint of the documented 600–630 band. The validator asserts each value lies
inside that band, and asserts the two invariants that actually matter and *are* emergent:
the ceiling is strictly below 800, and it is strictly below the harder path's anchored
maximum. What stays derived is the **cost of the route** — the gap between the examinee's
uncapped anchored score and the applied ceiling — which is computed per attempt from real
responses, not configured.


**[ADD] Every scaled score in the UI carries the disclaimer**
`nonofficial, uncalibrated heuristic — not a College Board score prediction`, verbatim,
adjacent to the number. No score may render without it.

---

## 5. Reading & Writing blueprint

54 items total, 27 per module. One question per short text. Texts run 25–150 words.
All items are four-option MCQ.

### 5.1 Content-domain allocation (per module → whole test)

| Domain | Per module | Test total | Share | Official range |
| :--- | :--- | :--- | :--- | :--- |
| Craft and Structure | 7 | 14 | 25.9% | 13–15 (≈28%) ✓ |
| Information and Ideas | 7 | 14 | 25.9% | 12–14 (≈26%) ✓ |
| Standard English Conventions | 7 | 14 | 25.9% | 11–15 (≈26%) ✓ |
| Expression of Ideas | 6 | 12 | 22.2% | 8–12 (≈20%) ✓ |
| **Total** | **27** | **54** | | |

Identical mix in Module 1 and both Module 2 tiers. Every total lands inside the
official range, which the validator enforces.

### 5.2 Skill allocation (per module)

| Domain | Skill | Count |
| :--- | :--- | :--- |
| Craft and Structure | Words in Context | 2 |
| Craft and Structure | Text Structure and Purpose | 3 |
| Craft and Structure | Cross-Text Connections | 2 |
| Information and Ideas | Central Ideas and Details | 2 |
| Information and Ideas | Command of Evidence — Textual | 2 |
| Information and Ideas | Command of Evidence — Quantitative | 2 |
| Information and Ideas | Inferences | 1 |
| Expression of Ideas | Rhetorical Synthesis | 4 |
| Expression of Ideas | Transitions | 2 |
| Standard English Conventions | Boundaries | 3 |
| Standard English Conventions | Form and Structure | 2 |
| Standard English Conventions | Punctuation | 2 |
| | **Total** | **27** |

### 5.3 What each construct actually measures

The outline is right that these are not vocabulary or stamina tests. Operationalized as
authoring requirements:

- **Words in Context** — the four options must all be real English words that could
  plausibly collocate with the surrounding syntax. The discriminator is *semantic shade
  within the argument's function*, not obscurity. At least two options must be
  near-synonyms of each other and of the key, differing only in connotation or register.
  Banned: archaisms, words whose only distinguishing feature is rarity.
- **Text Structure and Purpose** — the stem must ask about *function* ("the primary
  purpose of the underlined portion is to…"), not paraphrase. Distractors must describe
  rhetorical moves the text demonstrably does not make.
- **Cross-Text Connections** — two short attributed texts, Table 1 and Table 2, with
  genuinely opposed or qualified positions. The item asks how one author would respond
  to the other. Distractors must misattribute a position, not merely restate one.
- **Central Ideas and Details** — text must contain a stated main claim plus at least
  one salient but subordinate detail. The key states the main claim; the strongest
  distractor states the subordinate detail accurately. That is the trap.
- **Command of Evidence — Textual** — the stem supplies a claim and asks which quotation
  from the same text best supports it. Distractors must be verbatim-present in the text
  and topically adjacent, but not supportive of *that* claim.
- **Command of Evidence — Quantitative** — a real data table or bar/line chart. The item
  tests whether the examinee can read the axes and units before comparing magnitudes.
  At least one distractor must result from a units or axis-scale misreading.
- **Inferences** — the completion must be *logically forced*, not merely plausible.
  Authoring test: if a reasonable reader could hold the distractor without contradicting
  the passage, the distractor is wrong and must be rewritten.
- **Rhetorical Synthesis** — 4–6 bulleted research notes about an unfamiliar topic, plus
  a hyper-specific goal ("The student wants to emphasize the difference in lifespan
  between…"). Exactly one option satisfies the goal. The other three must each be
  *factually consistent with the notes* while failing the goal — typically by
  emphasizing a different note, or by satisfying a goal the prompt did not state.
- **Transitions** — the four options must be grammatically interchangeable in the slot.
  Only the logical relation differs. If an option can be eliminated on grammar, the item
  is defective.
- **Boundaries / Form and Structure / Punctuation** — the sentence must conceal the
  tested structure inside a long parenthetical or dependent clause, per the outline.
  Underline-and-choose format. Distractors must produce specific named errors: comma
  splice, fused sentence, illogical verb agreement across an intervening plural noun,
  ambiguous pronoun antecedent, misplaced apostrophe.

### 5.4 Difficulty bands (per module, scored items only)

| Module | Easy `b ∈ [−2.5, −0.6]` | Medium `b ∈ (−0.6, 0.8]` | Hard `b ∈ (0.8, 2.8]` |
| :--- | :--- | :--- | :--- |
| Module 1 (25 scored) | 8 | 11 | 6 |
| Module 2 — easier (25 scored) | 12 | 10 | 3 |
| Module 2 — harder (25 scored) | 3 | 9 | 13 |

Pretest items sit at medium difficulty (`b ∈ (−0.6, 0.8]`) so they neither flatter nor
punish the route and so they cannot be identified by difficulty.

---

## 6. Math blueprint

44 items total, 22 per module. The embedded Desmos graphing calculator is available on
**every** item.

### 6.1 Domain allocation

| Domain | Per module | Test total | Share | Official |
| :--- | :--- | :--- | :--- | :--- |
| Algebra | 8 | 16 | 36.4% | ≈35% ✓ |
| Advanced Math | 8 | 16 | 36.4% | ≈35% ✓ |
| Problem-Solving and Data Analysis | 3 | 6 | 13.6% | ≈15% ✓ |
| Geometry and Trigonometry | 3 | 6 | 13.6% | ≈15% ✓ |
| **Total** | **22** | **44** | | |

### 6.2 Type allocation (per module)

| Type | Count |
| :--- | :--- |
| Multiple choice | 17 |
| Student-produced response (grid-in) | 5 |
| **Total** | **22** |

Identical in Module 1 and both Module 2 tiers. Matches the ratio already shipped in the
SAT SUNDAY Math Module 2 lab, so the grading code ports without change.

### 6.3 Skill allocation (per module)

| Domain | Skill | Count |
| :--- | :--- | :--- |
| Algebra | Linear equations and inequalities in one variable | 2 |
| Algebra | Linear equations in two variables and systems | 3 |
| Algebra | Linear function structure and transformations | 2 |
| Algebra | Word-to-algebra translation | 1 |
| Advanced Math | Quadratics: factored, standard, vertex form | 3 |
| Advanced Math | Polynomial structure and division | 2 |
| Advanced Math | Exponential and rational functions, asymptotes | 2 |
| Advanced Math | Parameter perturbation (how changing k / a / c moves the graph) | 1 |
| Problem-Solving and Data Analysis | Ratios, proportions, percentages, unit conversion | 1 |
| Problem-Solving and Data Analysis | Statistics: mean/median/spread, and margin of error | 1 |
| Problem-Solving and Data Analysis | Probability and study design / sampling bias | 1 |
| Geometry and Trigonometry | Circles, arcs, and coordinate geometry | 1 |
| Geometry and Trigonometry | Right-triangle trigonometry and similar triangles | 1 |
| Geometry and Trigonometry | Volume, area, and solid cross-sections | 1 |
| | **Total** | **22** |

### 6.4 What the construct actually measures

**[ADD] The Desmos rule.** Because a full graphing calculator is embedded on every
item, an item that merely rewards fast arithmetic is measuring nothing the SAT measures.
Authoring requirements:

- Every item must be **solvable** with the embedded calculator.
- At least **6 items per module** must be *structurally* solvable — recognize the form,
  read the parameter, done — such that brute-force graphing is slower than insight.
- **Zero items** may require computation the calculator cannot do. No item may depend on
  manual long-division speed, memorized tables, or arithmetic stamina.
- Translation items must embed the algebraic relation in a multi-sentence real-world
  context where the difficulty is *setting up* the inequality or function, not solving it.
- Parameter-perturbation items must ask how changing one constant moves a vertex,
  asymptote, intercept, or solution count. Recognizing factored vs. vertex vs. standard
  form instantly is the rewarded skill.
- Data-analysis items must not ask for hand computation of a standard deviation. They
  ask what a margin of error *implies* about a population, or how a non-random sampling
  method *biases* a conclusion.

### 6.5 Difficulty bands (per module, scored items only)

| Module | Easy | Medium | Hard |
| :--- | :--- | :--- | :--- |
| Module 1 (20 scored) | 6 | 9 | 5 |
| Module 2 — easier (20 scored) | 10 | 8 | 2 |
| Module 2 — harder (20 scored) | 2 | 7 | 11 |

### 6.6 SPR grading contract

Numeric responses are graded as exact rationals. Internally `numerator` / `denominator`
are BigInts; an integral canonical omits `"/1"`. Accepted input forms for a key of `5/3`:
`5/3`, `1.666…` truncated to any decimal that equals the fraction exactly, `1 2/3`.
Rejected: `1.67` (rounding), `3/5` (inversion). Negative signs entered as U+2212 must
normalize to ASCII hyphen before comparison. This is the SAT SUNDAY `Grader` contract and
ports unchanged.

---

## 7. Item-development pipeline (mirrored as an authoring gate)

The outline describes College Board's four-stage pipeline. SAT Monday cannot run
national faculty surveys or cognitive think-aloud labs, but each stage maps to a
concrete gate the bank validator or a human reviewer enforces:

| College Board stage | SAT Monday equivalent | Enforcement |
| :--- | :--- | :--- |
| Curriculum alignment surveys | The domain/skill allocation tables in §5.2 and §6.3 | Automated — validator fails on any count mismatch |
| Item writing + fairness panels | The fairness checklist in §8 | Human review gate per authoring batch, recorded in the commit message |
| Cognitive think-aloud labs | The "single defensible key" and "no shortcut" rules in §8 | Automated where possible (word count, option count, uniqueness); human review otherwise |
| In-test pretesting | 2 `scored: false` items per module, excluded from all estimation | Automated — validator confirms pretest placement and exclusion |

**[ADD] Calibration honesty.** SAT Monday's `a`/`b`/`c` values are *authored estimates*,
not empirically calibrated parameters from hundreds of thousands of administrations.
This is stated in the UI next to every score and in the README. The app must never imply
its item parameters are College Board values.

---

## 8. Fairness, accessibility, and leak-safety authoring rules

Every item must pass all of these before it enters a bank file.

### 8.1 Fairness (construct-irrelevant variance)

- No regionally bounded knowledge: no item may require knowing a local place, a national
  sports team, a regional food, a currency other than a generic one, or a US-specific
  institution.
- No cultural assumptions about family structure, religion, holidays, or wealth.
- No dialect-marked or register-inconsistent narration.
- Topics must be neutral. If a passage touches a contested social issue, it must present
  it descriptively and the item must not require the examinee to endorse a position.
- Named characters use varied, non-stereotyped names and roles. Occupations must not
  pattern by gender or ethnicity across the bank.

### 8.2 Cognitive accessibility (EL, ADHD, dyslexia cohorts)

- R&W text: 25–150 words, enforced by the validator. Below 25 the item lacks context;
  above 150 it becomes the stamina test the digital SAT abolished.
- No double negatives anywhere in a stem or option.
- Every technical term a specialist would know but a 10th grader might not is defined
  inline in the passage.
- One syntactic subordination level maximum per sentence in an R&W stem. Sentences that
  need two levels of embedding get split.
- No item may turn on a single easily-missed word such as `not`, `except`, or `least`
  without that word being visually emphasized in the rendered stem.

### 8.3 Leak safety

**No student-facing surface may contain the answer, a paraphrase of the answer, or a
figure label stating a solved value.** A prior SAT SUNDAY build passed every print and
text scan and still leaked its solution through an SVG `<text>` label naming the exact
solved constant. Therefore:

- The validator scans every `diagram.svg` string, every `table` block, every
  `figcaption`, and every `aria-label` / `<title>` / `<desc>` for the item's canonical
  answer string and for solved-value phrasing.
- Figures must label *given* information only. Derived values are never drawn.
- Answer keys, `teaching` ladders, and IRT parameters live in the same data record but
  are stripped by a single `studentProjection(question)` function. Every render path
  must go through it. No render path may read `question.answer` directly.

### 8.4 Accessibility

- Every figure has `role="img"`, `<title>`, and `<desc>` describing what is *given*.
- All interactive elements are keyboard reachable and operable; visible focus ring.
- A polite ARIA live region announces timer warnings, navigation, and module transitions.
- Full app is usable at 200% browser zoom and at 320 px viewport width.
- Color is never the sole carrier of meaning (flagged state, correct/incorrect review).
- Three print modes — student (no keys), teacher (keys + teaching ladders), key (one-page
  landscape answer grid) — each paginating cleanly to US Letter.

---

## 9. Scoring consequences the app must teach

The outline's central insight — that missing an easy, high-discrimination item damages
θ̂ far more than missing a hard one — is the reason this simulator exists. It must be
*visible*, not merely true in the math:

1. The results view shows a **θ-contribution bar per item**: how many logits each
   response moved the estimate. Easy-item misses render as large negative bars.
2. The results view shows **item information** at the examinee's own θ̂, so they can see
   which items the test actually measured them with.
3. The routing interstitial states plainly: *you entered the harder Module 2, which
   unlocks the full 800 scale* / *you entered the easier Module 2, which caps this
   section at N*.
4. The results view states the **cost of the route**: the difference between the capped
   score and what the same Module 2 performance would have yielded on the harder path.

---

## 10. Explicitly out of scope

- Accounts, backend, sync, or any network dependency beyond pinned CDNs (KaTeX, Desmos,
  Google Fonts with local fallbacks). All state is `localStorage`.
- Bluebook's accommodation set (text-to-speech, screen magnifier overlays, braille).
  The accessibility floor in §8.4 is met, but full Bluebook parity is not attempted.
- Empirical item calibration from real administrations. Parameters are authored estimates
  and are labeled as such forever.
- Any claim of score prediction. Every score is nonofficial and uncalibrated.
- Cross-attempt analytics beyond a local attempt history list.
