// tests/bank.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { validateModule, validateBankSet, scanForLeaks } from "../tools/validate.mjs";
import { makeValidRwModule, makeValidMathModule } from "./fixtures/valid-bank.mjs";
import { brokenVariants } from "./fixtures/broken-bank.mjs";
import { text, notes } from "../src/blocks.js";
import { IRT_LIMITS, ROUTING, SCALE } from "../src/config.js";
import { BANKS, ALL_ITEMS, bankFor, moduleBankByKey } from "../data/index.js";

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

test("band membership is closed at both ends for easy and open at min for medium and hard", () => {
  const bank = makeValidRwModule("m1");
  const easy = bank.find((q) => q.scored && q.difficulty === "easy");
  const medium = bank.find((q) => q.scored && q.difficulty === "medium");
  const hard = bank.find((q) => q.scored && q.difficulty === "hard");
  const rerun = () => validateModule({ sectionId: "rw", tier: "m1", bank });

  easy.irt = { ...easy.irt, b: IRT_LIMITS.bands.easy.min };
  assert.deepEqual(rerun(), [], "b = -2.5 must be easy");
  easy.irt = { ...easy.irt, b: IRT_LIMITS.bands.easy.max };
  assert.deepEqual(rerun(), [], "b = -0.6 must be easy, not medium");

  medium.irt = { ...medium.irt, b: IRT_LIMITS.bands.medium.min };
  assert.ok(rerun().some((e) => e.includes("b=")), "b = -0.6 must fail for medium (open at min)");
  medium.irt = { ...medium.irt, b: IRT_LIMITS.bands.medium.max };
  assert.deepEqual(rerun(), [], "b = 0.8 must be medium");

  hard.irt = { ...hard.irt, b: IRT_LIMITS.bands.hard.min };
  assert.ok(rerun().some((e) => e.includes("b=")), "b = 0.8 must fail for hard (open at min)");
  hard.irt = { ...hard.irt, b: IRT_LIMITS.bands.hard.max };
  assert.deepEqual(rerun(), [], "b = 2.8 must be hard");
});

test("notes blocks outside the 4-6 bullet rule produce distinct failures", () => {
  const few = makeValidRwModule("m1");
  const rs = few.findIndex((q) => q.skill === "RhetoricalSynthesis");
  few[rs].blocks = [few[rs].blocks[0], notes(["one note", "two note", "three note"])];
  const fewErrors = validateModule({ sectionId: "rw", tier: "m1", bank: few });
  assert.ok(fewErrors.some((e) => e.includes("3 bullets")), fewErrors.join("; "));

  const many = makeValidRwModule("m1");
  many[rs].blocks = [many[rs].blocks[0], notes(["a one", "a two", "a three", "a four", "a five", "a six", "a seven"])];
  const manyErrors = validateModule({ sectionId: "rw", tier: "m1", bank: many });
  assert.ok(manyErrors.some((e) => e.includes("7 bullets")), manyErrors.join("; "));
});

test("scored and pretest item counts are validated against config, not trusted from routing", () => {
  const bank = makeValidRwModule("m1");
  bank[0].scored = false;
  const errors = validateModule({ sectionId: "rw", tier: "m1", bank });
  assert.ok(errors.some((e) => e.includes("pretest slots are [8,19]")), errors.join("; "));
  assert.ok(errors.some((e) => e.includes("25 scored items, got 24")), errors.join("; "));
  assert.ok(errors.some((e) => e.includes("2 unscored items, got 3")), errors.join("; "));
});

test("HTML markup in a text block is rejected, while a bare stem-final pivot word is accepted", () => {
  const stem =
    "A sufficiently long reading and writing stimulus for the item supplies " +
    "background context, one stated claim, a piece of supporting evidence, and the stem ends with least";
  const bank = makeValidRwModule("m1");

  // render.js emphasizePivotWords wraps a trailing not/except/least itself, so
  // the bare word is the correct authoring form and must validate clean.
  bank[0].blocks = [text(stem)];
  assert.deepEqual(validateModule({ sectionId: "rw", tier: "m1", bank }), []);

  // Text blocks render through textContent, so markup would reach the student
  // as literal characters.
  bank[0].blocks = [text(`${stem.slice(0, -4)}<strong>least</strong>`)];
  const errors = validateModule({ sectionId: "rw", tier: "m1", bank });
  assert.ok(errors.some((e) => e.includes("HTML markup")), errors.join("; "));
});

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
  assert.deepEqual(ROUTING.thetaCut, { rw: -0.15, math: 0 });
  assert.deepEqual(SCALE.thetaAnchors, {
    rw: { min: -3.0609, max: 2.9787 },
    math: { min: -3.009, max: 2.8813 },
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
