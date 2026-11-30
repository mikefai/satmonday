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
