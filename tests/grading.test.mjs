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
