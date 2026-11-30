import test from "node:test";
import assert from "node:assert/strict";
import { text, notes, deepFreeze } from "../src/blocks.js";
import {
  STUDENT_HIDDEN_KEYS,
  studentProjection,
  MathRenderer,
} from "../src/render.js";

function sampleQuestion() {
  return deepFreeze({
    id: "rw-m1-q09",
    number: 9,
    slot: 9,
    section: "rw",
    module: "m1",
    domain: "ExpressionOfIdeas",
    skill: "RhetoricalSynthesis",
    difficulty: "easy",
    scored: true,
    stimulus: "corvid-cache-memory",
    type: "mcq",
    blocks: [
      notes(["MARKER_NOTE_1", "MARKER_NOTE_2", "MARKER_NOTE_3", "MARKER_NOTE_4"]),
      text("Which choice best states the main idea of the list?"),
    ],
    choices: [
      { id: "A", blocks: [text("alpha choice")] },
      { id: "B", blocks: [text("beta choice")] },
      { id: "C", blocks: [text("gamma choice")] },
      { id: "D", blocks: [text("delta choice")] },
    ],
    answer: { kind: "mcq", choiceId: "A", canonical: "MARKER_CANONICAL" },
    irt: { a: 1.55, b: -1.4, c: 0.25, MARKER_IRT: true },
    diagram: null,
    teaching: {
      hook: "MARKER_HOOK",
      approach: "MARKER_APPROACH",
      shortcut: "MARKER_SHORTCUT",
      rigorous: [text("MARKER_RIGOROUS")],
      trap: "MARKER_TRAP",
    },
    MARKER_TOP: true,
  });
}

function collectObjects(value, set = new Set()) {
  if (value && typeof value === "object" && !set.has(value)) {
    set.add(value);
    for (const child of Object.values(value)) collectObjects(child, set);
  }
  return set;
}

test("STUDENT_HIDDEN_KEYS is exactly the frozen leak-safety key list", () => {
  assert.deepEqual([...STUDENT_HIDDEN_KEYS], ["answer", "teaching", "irt"]);
  assert.ok(Object.isFrozen(STUDENT_HIDDEN_KEYS));
});

test("studentProjection removes every hidden key and keeps the rest", () => {
  const question = sampleQuestion();
  const projection = studentProjection(question);
  assert.notEqual(projection, question);
  for (const key of STUDENT_HIDDEN_KEYS) {
    assert.equal(key in projection, false, `${key} must be absent`);
  }
  assert.equal(projection.id, "rw-m1-q09");
  assert.equal(projection.MARKER_TOP, true);
  assert.deepEqual(projection.choices, question.choices);
  assert.deepEqual(projection.blocks, question.blocks);
});

test("studentProjection leaves the frozen bank record untouched", () => {
  const question = sampleQuestion();
  studentProjection(question);
  assert.equal(question.answer.canonical, "MARKER_CANONICAL");
  assert.equal(question.teaching.hook, "MARKER_HOOK");
  assert.ok("irt" in question);
});

test("studentProjection cannot reach hidden data by reference or serialization", () => {
  const question = sampleQuestion();
  const projection = studentProjection(question);
  const hidden = new Set();
  for (const key of STUDENT_HIDDEN_KEYS) collectObjects(question[key], hidden);
  for (const reachable of collectObjects(projection)) {
    assert.equal(hidden.has(reachable), false, "projection reaches a hidden object by reference");
  }
  const serialized = JSON.stringify(projection);
  for (const marker of [
    "MARKER_CANONICAL", "MARKER_HOOK", "MARKER_APPROACH", "MARKER_SHORTCUT",
    "MARKER_RIGOROUS", "MARKER_TRAP", "MARKER_IRT", "choiceId", "irt", "teaching",
  ]) {
    assert.equal(serialized.includes(marker), false, `serialized projection leaks ${marker}`);
  }
});

test("studentProjection throws on missing or non-object input", () => {
  assert.throws(() => studentProjection(undefined), TypeError);
  assert.throws(() => studentProjection(null), TypeError);
  assert.throws(() => studentProjection("rw-m1-q09"), TypeError);
});

// Minimal span/root doubles: renderRoot's contract only needs getAttribute,
// textContent, title, and classList.add, so these pin the fallback behavior
// without a DOM library (the project has zero dependencies).
function makeSpan(texSource, display) {
  const span = {
    textContent: "",
    title: "",
    classes: [],
    getAttribute(name) {
      const attrs = { "data-tex": texSource };
      if (display !== undefined) attrs["data-display"] = display;
      return Object.hasOwn(attrs, name) ? attrs[name] : null;
    },
  };
  span.classList = { add: (name) => span.classes.push(name) };
  return span;
}

function fakeRoot(spans) {
  return { querySelectorAll: (selector) => (selector === "[data-tex]" ? spans : []) };
}

test("MathRenderer rejects a non-function onWarning and a non-element root", () => {
  assert.throws(() => new MathRenderer({ onWarning: "loud" }), TypeError);
  const renderer = new MathRenderer();
  assert.throws(() => renderer.renderRoot(undefined), TypeError);
  assert.throws(() => renderer.renderRoot({}), TypeError);
  assert.equal(renderer.lastFailure, null);
});

test("renderRoot with no [data-tex] spans is a silent no-op", () => {
  const warnings = [];
  const renderer = new MathRenderer({ onWarning: (m) => warnings.push(m) });
  renderer.renderRoot(fakeRoot([]));
  assert.deepEqual(warnings, []);
  assert.equal(renderer.lastFailure, null);
});

test("missing KaTeX degrades visibly: raw TeX shown, one warning, lastFailure set", (t) => {
  t.after(() => { delete globalThis.katex; });
  delete globalThis.katex;
  const warnings = [];
  const renderer = new MathRenderer({ onWarning: (m) => warnings.push(m) });
  const spans = [makeSpan("\\frac{1}{2}", "true"), makeSpan("x^2")];
  renderer.renderRoot(fakeRoot(spans));
  assert.equal(spans[0].textContent, "\\frac{1}{2}");
  assert.equal(spans[1].textContent, "x^2");
  for (const span of spans) assert.deepEqual(span.classes, ["math-error"]);
  assert.equal(warnings.length, 1);
  assert.match(warnings[0], /KaTeX/);
  assert.ok(renderer.lastFailure instanceof Error);
});

test("a throwing katex.render falls back per span and warns exactly once", (t) => {
  const calls = [];
  t.after(() => { delete globalThis.katex; });
  globalThis.katex = {
    render(source, element, options) {
      calls.push({ source, element, options });
      if (source === "\\bad{") throw new Error("KaTeX parse error: boom");
      element.textContent = "rendered";
    },
  };
  const warnings = [];
  const renderer = new MathRenderer({ onWarning: (m) => warnings.push(m) });
  const ok1 = makeSpan("\\frac{1}{2}", "true");
  const bad = makeSpan("\\bad{", "false");
  const ok2 = makeSpan("x^2", "false");
  renderer.renderRoot(fakeRoot([ok1, bad, ok2]));
  assert.equal(warnings.length, 1);
  assert.match(warnings[0], /boom/);
  assert.equal(renderer.lastFailure.message, "KaTeX parse error: boom");
  assert.equal(bad.textContent, "\\bad{");
  assert.deepEqual(bad.classes, ["math-error"]);
  assert.equal(ok1.textContent, "rendered");
  assert.deepEqual(ok1.classes, []);
});

test("renderRoot passes throwOnError:false and reads displayMode from data-display", (t) => {
  const calls = [];
  t.after(() => { delete globalThis.katex; });
  globalThis.katex = { render: (source, element, options) => calls.push({ source, options }) };
  const renderer = new MathRenderer();
  renderer.renderRoot(fakeRoot([makeSpan("a", "true"), makeSpan("b", "false"), makeSpan("c")]));
  assert.deepEqual(calls.map((c) => c.options.displayMode), [true, false, false]);
  for (const call of calls) assert.equal(call.options.throwOnError, false);
});

test("warn() is inert without an onWarning callback", () => {
  const renderer = new MathRenderer();
  assert.doesNotThrow(() => renderer.warn("nobody listening"));
});
