import test from "node:test";
import assert from "node:assert/strict";
import { text, notes, deepFreeze } from "../src/blocks.js";
import { RW_SLOTS, MATH_SLOTS, SECTIONS } from "../src/config.js";
import {
  STUDENT_HIDDEN_KEYS,
  studentProjection,
  MathRenderer,
  renderFigure,
  figureWarnings,
  isUnsafeFigureUrl,
  FIGURE_BLOCKED_ELEMENTS,
  DOMAIN_LABELS,
  SKILL_LABELS,
  domainLabel,
  skillLabel,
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

// renderFigure's parse-and-sanitize path needs a real DOMParser and document, so
// the payload regressions live in the browser harness (see task-19-report.md).
// These Node tests pin everything that is decidable without a DOM: the failure
// routing, the URL-scheme predicate, the blocked-element table, and the labels.
function fakeContainer() {
  const children = [];
  return { children, appendChild(node) { children.push(node); return node; } };
}

function captureFigureWarnings() {
  const warnings = [];
  figureWarnings.lastFailure = null;
  figureWarnings.onWarning = (message) => warnings.push(String(message));
  return warnings;
}

test("renderFigure returns null for a null diagram and appends nothing", () => {
  const container = fakeContainer();
  assert.equal(renderFigure(null, container), null);
  assert.equal(renderFigure(undefined, container), null);
  assert.deepEqual(container.children, []);
});

test("renderFigure fails loudly on a diagram with no SVG string and inserts nothing", () => {
  for (const diagram of [{ caption: "Given: two lines" }, { svg: 42, caption: "x" }, { svg: "", caption: "x" }, { svg: "   " }, "not a diagram"]) {
    const warnings = captureFigureWarnings();
    const container = fakeContainer();
    assert.equal(renderFigure(diagram, container), null, `${JSON.stringify(diagram)} must not render`);
    assert.deepEqual(container.children, [], `${JSON.stringify(diagram)} must not insert markup`);
    assert.equal(warnings.length, 1, `${JSON.stringify(diagram)} must warn exactly once`);
    assert.ok(figureWarnings.lastFailure instanceof Error);
    assert.match(figureWarnings.lastFailure.message, /svg/i);
  }
  figureWarnings.onWarning = null;
  figureWarnings.lastFailure = null;
});

test("renderFigure warns through the module sink even with no onWarning registered", () => {
  figureWarnings.onWarning = null;
  figureWarnings.lastFailure = null;
  const container = fakeContainer();
  assert.equal(renderFigure({ svg: null }, container), null);
  assert.ok(figureWarnings.lastFailure instanceof Error);
  assert.deepEqual(container.children, []);
  figureWarnings.lastFailure = null;
});

test("renderFigure requires a DOM container when there is a figure to render", () => {
  captureFigureWarnings();
  assert.throws(() => renderFigure({ svg: "<svg/>" }, undefined), TypeError);
  assert.throws(() => renderFigure({ svg: "<svg/>" }, {}), TypeError);
  figureWarnings.onWarning = null;
  figureWarnings.lastFailure = null;
});

test("isUnsafeFigureUrl rejects script schemes including browser-tolerated obfuscation", () => {
  for (const value of [
    "javascript:alert(1)",
    "JaVaScRiPt:alert(1)",
    "java\tscript:alert(1)",
    "java\nscript:alert(1)",
    " javascript:alert(1)",
    "javascript\t:alert(1)",
    "\u0001javascript:alert(1)",
    "\u0000java\u0000script:alert(1)",
    "\u007fjavascript:alert(1)",
    "data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==",
    "DATA:image/svg+xml,%3Csvg%3E",
    "vbscript:msgbox(1)",
    "file:///etc/passwd",
    "blob:http://evil/x",
  ]) {
    assert.equal(isUnsafeFigureUrl(value), true, `must reject ${JSON.stringify(value)}`);
  }
});

test("isUnsafeFigureUrl allows fragment, relative and http(s) references", () => {
  for (const value of [
    "#arrowhead",
    "/assets/triangle.svg",
    "sprite.svg#edge",
    "https://example.com/figure.png",
    "HTTP://EXAMPLE.COM/figure.png",
    "",
  ]) {
    assert.equal(isUnsafeFigureUrl(value), false, `must allow ${JSON.stringify(value)}`);
  }
  assert.equal(isUnsafeFigureUrl(null), false);
  assert.equal(isUnsafeFigureUrl(undefined), false);
});

test("FIGURE_BLOCKED_ELEMENTS names every behavior-carrying SVG element", () => {
  assert.ok(Object.isFrozen(FIGURE_BLOCKED_ELEMENTS));
  for (const name of [
    "script", "foreignobject", "style", "handler", "listener", "discard",
    "animate", "animatetransform", "animatemotion", "animatecolor", "set",
  ]) {
    assert.ok(FIGURE_BLOCKED_ELEMENTS.includes(name), `must block <${name}>`);
  }
  for (const name of FIGURE_BLOCKED_ELEMENTS) {
    assert.equal(name, name.toLowerCase(), `${name} must be stored lowercased for case-insensitive matching`);
  }
  for (const drawing of ["path", "line", "rect", "circle", "text", "g", "defs", "marker", "title", "desc"]) {
    assert.equal(FIGURE_BLOCKED_ELEMENTS.includes(drawing), false, `must not block <${drawing}>`);
  }
});

test("DOMAIN_LABELS covers all eight domains with the official College Board names", () => {
  assert.ok(Object.isFrozen(DOMAIN_LABELS));
  assert.deepEqual(Object.keys(DOMAIN_LABELS).sort(), [
    "AdvancedMath", "Algebra", "CraftAndStructure", "ExpressionOfIdeas",
    "GeometryTrig", "InformationAndIdeas", "ProblemSolvingData", "StandardEnglishConventions",
  ]);
  assert.equal(domainLabel("InformationAndIdeas"), "Information and Ideas");
  assert.equal(domainLabel("CraftAndStructure"), "Craft and Structure");
  assert.equal(domainLabel("ExpressionOfIdeas"), "Expression of Ideas");
  assert.equal(domainLabel("StandardEnglishConventions"), "Standard English Conventions");
  assert.equal(domainLabel("Algebra"), "Algebra");
  assert.equal(domainLabel("AdvancedMath"), "Advanced Math");
  assert.equal(domainLabel("ProblemSolvingData"), "Problem-Solving and Data Analysis");
  assert.equal(domainLabel("GeometryTrig"), "Geometry and Trigonometry");
});

test("every domain and skill in RW_SLOTS and MATH_SLOTS has a display label", () => {
  const slots = [...RW_SLOTS, ...MATH_SLOTS];
  const domains = new Set(slots.map((slot) => slot.domain));
  const skills = new Set(slots.map((slot) => slot.skill));
  for (const section of SECTIONS) {
    for (const domain of section.domains) assert.equal(domains.has(domain), true, `${domain} is declared in config but unused by a slot`);
  }
  assert.equal(skills.size, 26, `expected 26 distinct skills, saw ${skills.size}`);
  assert.equal(Object.keys(SKILL_LABELS).length, 26);
  assert.equal(Object.keys(DOMAIN_LABELS).length, 8);
  for (const domain of domains) {
    assert.ok(Object.hasOwn(DOMAIN_LABELS, domain), `no label for domain ${domain}`);
    assert.equal(typeof domainLabel(domain), "string");
    assert.ok(domainLabel(domain).length > 0, `empty label for domain ${domain}`);
  }
  for (const skill of skills) {
    assert.ok(Object.hasOwn(SKILL_LABELS, skill), `no label for skill ${skill}`);
    assert.equal(typeof skillLabel(skill), "string");
    assert.ok(skillLabel(skill).length > 0, `empty label for skill ${skill}`);
  }
});

test("skill labels read as the names a teacher uses, not camel-case splits", () => {
  assert.ok(Object.isFrozen(SKILL_LABELS));
  assert.equal(skillLabel("WordsInContext"), "Words in Context");
  assert.equal(skillLabel("RhetoricalSynthesis"), "Rhetorical Synthesis");
  assert.equal(skillLabel("TextStructurePurpose"), "Text Structure and Purpose");
  assert.equal(skillLabel("CrossTextConnections"), "Cross-Text Connections");
  assert.equal(skillLabel("CentralIdeas"), "Central Ideas and Details");
  assert.equal(skillLabel("CommandEvidenceTextual"), "Command of Evidence — Textual");
  assert.equal(skillLabel("CommandEvidenceQuantitative"), "Command of Evidence — Quantitative");
  assert.equal(skillLabel("FormStructure"), "Form and Structure");
  assert.equal(skillLabel("LinearEqIneq"), "Linear Equations and Inequalities");
  assert.equal(skillLabel("LinearTwoVarSystems"), "Two-Variable Linear Systems");
  assert.equal(skillLabel("WordToAlgebra"), "Word-to-Algebra Translation");
  assert.equal(skillLabel("ExponentialRational"), "Exponential and Rational Functions");
  assert.equal(skillLabel("ParameterPerturbation"), "Parameter Perturbation");
  assert.equal(skillLabel("RatiosProportions"), "Ratios, Proportions, and Percentages");
  assert.equal(skillLabel("StatisticsMarginError"), "Statistics and Margin of Error");
  assert.equal(skillLabel("ProbabilityStudyDesign"), "Probability and Study Design");
  assert.equal(skillLabel("CirclesCoordinate"), "Circles and Coordinate Geometry");
  assert.equal(skillLabel("RightTriangleTrig"), "Right-Triangle Trigonometry");
  assert.equal(skillLabel("VolumeArea"), "Volume, Area, and Cross-Sections");
  for (const label of Object.values(SKILL_LABELS)) {
    assert.equal(/[A-Z]{2}/.test(label), false, `${label} must not read as an identifier`);
    assert.equal(/[a-z][A-Z]/.test(label), false, `${label} must not contain camel case`);
  }
});

test("an unknown domain or skill label throws instead of falling back to camel-case splitting", () => {
  assert.throws(() => domainLabel("QuantumReasoning"), /QuantumReasoning/);
  assert.throws(() => skillLabel("QuantumReasoning"), /QuantumReasoning/);
  assert.throws(() => domainLabel("ProblemSolvingData "), Error);
  for (const key of ["constructor", "__proto__", "toString", "valueOf", "hasOwnProperty"]) {
    assert.throws(() => domainLabel(key), Error, `${key} must not resolve through the prototype`);
    assert.throws(() => skillLabel(key), Error, `${key} must not resolve through the prototype`);
  }
  for (const key of [undefined, null, 42, {}, ["Algebra"]]) {
    assert.throws(() => domainLabel(key), TypeError);
    assert.throws(() => skillLabel(key), TypeError);
  }
  assert.throws(() => domainLabel("GeometryAndTrigonometry"), /unknown domain label/);
});
