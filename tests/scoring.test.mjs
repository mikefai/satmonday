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
