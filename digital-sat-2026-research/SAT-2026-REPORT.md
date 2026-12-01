# Digital SAT 2026: Structure, Strategy, and a Second Mock Exam

Research date: 2026-12-01
Scope: Digital SAT as administered through 2026
Companion data: `digital-sat-2026-research/results/*.json`

---

## 1. The short version

The Digital SAT is a two-section, four-module, section-adaptive test of 98 questions in 134 minutes. The single highest-leverage fact about it is that **Module 1 decides which Module 2 you see, and you cannot go back**. Everything else — the strategies, the traps, the pacing rules — is downstream of that one structural constraint.

The second most important fact is that **wrong answers cost nothing**. That makes guessing strictly correct, and it makes "I'll leave it blank and come back" a losing move, because you can't come back.

A third fact, less obvious and more useful: **most of what circulates online about adaptive thresholds and score caps is invented**. College Board publishes the structure and nothing else. The numbers people quote — "80% gets you the hard module", "the easy path caps at 590" — are third-party back-calculations from practice tests, and they contradict each other badly. This report separates what is known from what is estimated, and the simulator is built to say which is which.

---

## 2. Test architecture

| Component | Time | Questions | Notes |
|---|---|---|---|
| Reading & Writing Module 1 | 32 min | 27 | Broad easy/medium/hard mix. Scored, and routes Module 2. |
| Reading & Writing Module 2 | 32 min | 27 | Easier or harder version, by Module 1 performance. |
| — break — | 10 min | — | Between sections only. No break between modules. |
| Math Module 1 | 35 min | 22 | Scored, and routes Module 2. |
| Math Module 2 | 35 min | 22 | Easier or harder version. |
| **Total** | **134 min** | **98** | 2 h 14 min of testing, about 2 h 24 min on site. |

Per-item budget: **71 seconds** for Reading & Writing, **95 seconds** for Math. The R&W budget is the tighter of the two, and it is where most students lose time.

Each module contains about **2 unscored pretest questions**. They are unmarked and indistinguishable, which is why the correct policy is to answer every question as though it counts — because you cannot tell which ones do.

**Navigation rule.** Within a module you may jump around, flag questions, and change answers freely. Once you submit a module, it is locked. You cannot return to Module 1 from Module 2. The simulator enforces this, because the habit of "I'll check it later" is exactly what the real test punishes.

---

## 3. Reading & Writing

54 questions, two modules, four domains, eleven question types. Every item is multiple choice, and every item comes with its own short passage of 25–150 words — there are no long multi-question passages, and the old paired "best evidence" format is gone.

| Domain | Question types | Approx. items per test |
|---|---|---|
| Information and Ideas | Central Ideas and Details; Inferences; Command of Evidence (textual and quantitative) | ~15 |
| Craft and Structure | Words in Context; Text Structure and Purpose; Cross-Text Connections | ~14 |
| Expression of Ideas | Rhetorical Synthesis; Transitions | ~11 |
| Standard English Conventions | Boundaries; Form, Structure, and Sense | ~13 |

Counts are sample averages from six official practice tests, not fixed quotas. Two structural facts matter more than the counts:

**Questions are grouped by skill, and each group runs easy to hard.** So if you get stuck, the next question at that same skill is likely harder. Skipping out of the group is usually the right call.

**Words in Context is the single highest-frequency type**, at roughly one item in five. It is also, in practice, the most trainable — the wrong answers are almost always the word's most common meaning, which is not its meaning in that sentence.

---

## 4. Math

44 questions, two modules, four domains, two formats.

- **Multiple choice (four options):** about 75% of the section.
- **Student-produced response (SPR):** about 25%. No options; you type the answer.

Domain quotas run roughly **35% Algebra, 35% Advanced Math, 15% Problem Solving and Data Analysis, 15% Geometry and Trigonometry** — about 14/14/6/6 across the section.

SPR entry rules cause avoidable losses every administration:

- Fractions need not be reduced — `7/2` is accepted.
- **Mixed numbers are rejected.** Write `7/2`, not `3 1/2`.
- If an answer has multiple forms, any one correct value is accepted.
- Long decimals should fill the box: `.6666` or `.6667`, not `.6`.
- Answer the quantity asked. If the question wants `x`, do not enter `2x`.

A calculator is available for the entire section — the built-in Desmos graphing calculator, or your own approved device — along with an on-screen reference sheet. This has a design consequence that matters for a mock exam: **difficulty cannot legitimately come from tedious arithmetic**, because nobody has to do tedious arithmetic. Difficulty has to come from the modeling and the concept.

---

## 5. Difficulty and the adaptive routing

Module 1 is a fixed broad mix for everyone. Module 2 comes in two versions, and Module 1 performance picks which one you get. The adaptation happens **once, between modules** — not per question. Answering one item correctly does not make the next one harder.

College Board's only published statement is qualitative: perform well on Module 1 and Module 2 will be harder; perform less well and it will be easier. There is **no published threshold**, no published difficulty distribution, and no published weighting formula.

Third parties have tried to reverse-engineer it, and their answers disagree:

| Source | Claim |
|---|---|
| 新东方 (2025-10) | ≥80% correct on Module 1 → hard; <60% → easy |
| 新东方 (2026-11) | Math needs 15–16/22, R&W needs 18–20/27 for hard |
| TD SAT (2025-04, Practice 7) | Math: miss ≤5 for hard; R&W: miss ≤4 |
| Magoosh (2026-06) | Easy-path section cap around 660–700 |

These are not compatible with each other. The simulator therefore routes on an **IRT ability estimate** rather than a raw count — a cut at θ = −0.15 for R&W and θ = 0 for Math, which lands near 16/25 and 13/20 on the reference bank. That is a modelling choice, not a claimed fact, and the results screen says so.

---

## 6. How scoring actually works

Section scores run 200–800 in steps of 10; the total runs 400–1600. Answers are scored by **item response theory**, which means the score depends on *which* questions you got right, not just how many. Two students with the same raw count can get different section scores, because one of them answered harder items.

Three consequences:

1. **There is no penalty for guessing.** A blank and a wrong answer score identically. Guessing is never worse than leaving a blank, and is usually better.
2. **Your Module 2 path is part of your score**, indirectly, because the items on that path have different difficulty characteristics. The official position is that both paths permit a range of scores. Unofficial claims of a hard cap (590, 600, or 660–700, depending on who is posting) are estimates extrapolated from single practice tests.
3. **Raw-to-scaled conversion is re-equated between administrations.** Any score calculator, including this simulator's, is an approximation rather than a prediction.

The simulator uses `EASY_PATH_CEILING = 620` with a labelled 600–630 uncertainty band. That is an administrative-assumption model, not a College Board number, and it is labelled as such on the results screen.

---

## 7. Strategies that actually pay

These are ordered by expected points gained, not by how clever they sound.

**Answer everything.** Strictly dominant, given no penalty. Before a module ends, sweep for blanks.

**Eliminate, then guess.** Four options; removing one lifts your hit rate from 25% to 33%. Across nine questions that is roughly three raw points you would otherwise forfeit.

**Use your own difficulty order, not the statistical one.** A question most students find hard may be one you find easy. You are scored on questions answered correctly, not questions completed. Slow down on what *you* find easy or medium; guess and move on from what you find hard.

**Never spend more than ~90 seconds (R&W) or ~120 seconds (Math) on one item.** The budget is an average, not a per-question entitlement. One stubborn question costs you two easy ones.

**On Rhetorical Synthesis, read the goal, not the passage.** Every option will be grammatically flawless — that is the design. The only discriminator is whether it achieves the stated goal while staying faithful to the notes. If the goal has two parts, an option satisfying one part is wrong.

**Guard Module 1.** It is the only module whose result you cannot recover from. Prioritise getting medium items right over cracking the hardest ones.

**For Math, decide before you graph.** Desmos earns its keep on systems (intersection points), inequalities (shaded regions), quadratics (vertices and roots), and statistics. It wastes time on simple linear equations, slope relationships, and algebraic simplification. Predict the answer first, then graph to check.

---

## 8. Traps worth naming

| Trap | Why it happens | Fix |
|---|---|---|
| Trying to revisit Module 1 | The navigation is gone once you submit | Finish checking Module 1 in the moment |
| Assuming per-question adaptation | It sounds more "adaptive" that way | Order is fixed within a module |
| Leaving items blank | Feels safer than guessing | It is strictly worse |
| Treating the easy path as the safe path | Fewer hard items feels comfortable | It compresses your score ceiling |
| Picking the common meaning in Words in Context | It's the meaning you know best | Re-read the sentence, substitute each option |
| Choosing a "reasonable" inference | Inference feels like opinion | Ask which sentence *guarantees* it |
| Misreading a chart in Command of Evidence | Four options, four different misreadings | Describe the chart in one sentence first |
| Judging conventions by "does it sound right" | Comma splices read smoothly | Locate the main clauses, then check the boundary |
| Writing `3 1/2` in an SPR | It's how people say it | Use `7/2` or `3.5` |
| Desmos parenthesisation errors | The graph looks plausible anyway | Predict, then verify; check degree/radian mode |

---

## 9. Building Mock 2

Eight of the research findings translate directly into build decisions:

**Keep the architecture identical.** Same four modules, same timing, same break. Mock 2 differs in content only — otherwise cross-mock score comparison becomes meaningless.

**Write 98 genuinely new items.** Reusing Mock 1's questions with changed numbers destroys the value of a second sitting, because recognition memory contaminates the result.

**Preserve difficulty distribution exactly.** R&W M1 at 8/11/6 easy/medium/hard; Math M1 at 6/9/5. Each item carries an IRT `b` parameter inside the band for its declared difficulty (easy −2.5 to −0.6, medium −0.6 to 0.8, hard 0.8 to 2.8). Get this wrong and both routing and scoring drift.

**Cover all eleven R&W skills and all four Math domains.** A skill gap shows up as a blank cell in the diagnostic report, which makes the exam useless for exactly the purpose it exists for.

**Rotate the stimulus pool.** Mock 1 draws on temperature thresholds, ticket pricing, and similar framings. Mock 2 should draw on an entirely different set — medical trials, urban drainage, archive restoration, migratory birds, and so on.

**Move the pretest slots.** Mock 1 uses slots 8 and 19 (R&W) and 7 and 19 (Math). Mock 2 should use different positions so students cannot learn the pattern across sittings.

**Re-run calibration.** The scale anchors in `src/config.js` were fitted to Mock 1's bank with `tools/calibrate.mjs`. A new bank needs new anchors or 800 stops being reachable — EAP shrinkage caps a perfect run near θ ≈ 3.05, and the anchors are what stretch that back to a full 800.

**Separate the storage.** Different attempt key, different history key, or Mock 2 overwrites Mock 1's saved progress.

**Add the comparison view.** One exam measures level. Two exams, taken under identical conditions, measure whether your pacing is stable — which is the more useful signal before test day.

---

## 10. What is known versus what is assumed

| Claim | Status |
|---|---|
| Two sections, four modules, 98 questions, 134 minutes | **Official** |
| Module 2 difficulty depends on Module 1 | **Official** |
| No penalty for wrong answers | **Official** |
| Module 1 cannot be revisited | **Official** |
| ~2 unscored pretest items per module | Third-party consensus, not officially confirmed per-module |
| Specific route thresholds (80%, ≤4 missed, etc.) | **Unofficial and mutually inconsistent** |
| Easy-path score cap in the 590–700 range | **Unofficial and mutually inconsistent** |
| Per-item scaled value of 10–30 points | Single-practice-test extrapolation |
| Domain item counts | Sample averages across six practice tests |

The simulator's choices — IRT routing, the 600–630 ceiling band, the pretest slot positions — are modelling decisions made in the absence of published rules. They are stated plainly on the results screen rather than presented as facts.

---

## Sources

Official:
- College Board — [How the SAT Is Structured](https://satsuite.collegeboard.org/sat/whats-on-the-test/structure)
- College Board — [The SAT Reading and Writing Section](https://satsuite.collegeboard.org/sat/whats-on-the-test/reading-writing)
- College Board — [How Scores Are Calculated](https://satsuite.collegeboard.org/scores/what-scores-mean/how-scores-calculated)
- College Board — [Understanding Scores](https://satsuite.collegeboard.org/sat/scores/understanding-scores)
- College Board — [Bluebook](https://about.collegeboard.org/bluebook)
- Khan Academy (official partner) — [Rhetorical Synthesis Tips](https://www.khanacademy.org/test-prep/sat-reading-and-writing/x0d47bcec73eb6c4b:advanced-expression-of-ideas-and-standard-english-conventions/x0d47bcec73eb6c4b:rhetorical-synthesis-3/a/rhetorical-synthesis-top-tips)

Test-prep and analysis:
- [Princeton Review — 3 Essential SAT Tips](https://www.princetonreview.com/college-advice/3-sat-tips)
- [Princeton Review — Is the Digital SAT Harder?](https://www.princetonreview.com/college-advice/is-the-dsat-harder)
- [Magoosh — SAT Score Calculator](https://magoosh.com/sat/sat-score-calculator/)
- [UWorld — SAT Test Format](https://collegeprep.uworld.com/sat/test-format-and-sections/)
- [PrepScholar — Digital SAT Format](https://blog.prepscholar.com/digital-sat-format)
- [EdisonOS — Desmos Graphing Calculator](https://www.edisonos.com/blog/desmos-online-graphing-calculator)
- 新东方在线 — [2025 SAT 机考 2.0 解码](https://m.koolearn.com/sat/20251009/807560.html)
- 澜大新橙 — [Bluebook Practice 11 汇总](https://www.landwave.cn/sat_news/5256)
