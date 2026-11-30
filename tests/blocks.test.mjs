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
