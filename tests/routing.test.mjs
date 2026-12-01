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

test("the calibrated cuts sit inside the plausible range", () => {
  // Task 5 placeholders were rw -0.3 / math 0.05. The real-bank calibration
  // legitimately lands math exactly on 0, so zero itself is not a sentinel.
  const placeholders = { rw: -0.3, math: 0.05 };
  for (const sectionId of ["rw", "math"]) {
    const cut = ROUTING.thetaCut[sectionId];
    assert.ok(cut > -1.0 && cut < 1.5, `${sectionId} cut ${cut} looks uncalibrated`);
    assert.notEqual(cut, placeholders[sectionId], `${sectionId} cut is still the placeholder`);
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
