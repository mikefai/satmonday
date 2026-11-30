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
