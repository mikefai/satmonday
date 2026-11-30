// tests/store.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { AttemptStore, PHASES, NEXT_PHASE, freshState, moduleBank } from "../src/store.js";
import { BREAK_SECONDS, sectionConfig } from "../src/config.js";

function fakeStorage() {
  const map = new Map();
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key),
    _map: map,
  };
}

function makeBank(sectionId, count) {
  return Array.from({ length: count }, (_, index) => ({
    id: `${sectionId}-q${index + 1}`,
    number: index + 1,
    slot: index + 1,
    section: sectionId,
    domain: sectionId === "rw" ? "CraftAndStructure" : "Algebra",
    skill: sectionId === "rw" ? "WordsInContext" : "LinearEqIneq",
    difficulty: "medium",
    scored: true,
    type: "mcq",
    answer: { kind: "mcq", choiceId: "A", canonical: "A" },
    irt: { a: 1.2, b: 0, c: 0.25 },
  }));
}

function makeBanks() {
  return {
    "rw-m1": makeBank("rw", 27),
    "rw-m2-easy": makeBank("rw", 27),
    "rw-m2-hard": makeBank("rw", 27),
    "math-m1": makeBank("math", 22),
    "math-m2-easy": makeBank("math", 22),
    "math-m2-hard": makeBank("math", 22),
  };
}

function newStore(storage = fakeStorage(), banks = makeBanks()) {
  const store = new AttemptStore(storage, banks, { onWarn: () => {}, saveDelay: 0 });
  store.load();
  return store;
}

test("PHASES is the exact nine-phase sequence", () => {
  assert.deepEqual(PHASES, [
    "welcome", "rw-m1", "rw-routing", "rw-m2", "break",
    "math-m1", "math-routing", "math-m2", "results",
  ]);
  for (let i = 0; i < PHASES.length - 1; i += 1) {
    assert.equal(NEXT_PHASE[PHASES[i]], PHASES[i + 1]);
  }
  assert.equal(NEXT_PHASE.results, undefined);
});

test("freshState starts at welcome with every module pending", () => {
  const state = freshState();
  assert.equal(state.version, 1);
  assert.equal(state.phase, "welcome");
  assert.equal(state.startedAt, null);
  assert.deepEqual(state.routes, { rw: null, math: null });
  assert.equal(state.breakRemaining, BREAK_SECONDS);
  for (const key of ["rw-m1", "rw-m2", "math-m1", "math-m2"]) {
    assert.equal(state.modules[key].status, "pending");
    assert.deepEqual(state.modules[key].answers, {});
    assert.equal(state.modules[key].currentIndex, 0);
  }
  assert.equal(state.modules["rw-m1"].remaining, sectionConfig("rw").moduleSeconds);
  assert.equal(state.modules["math-m1"].remaining, sectionConfig("math").moduleSeconds);
});

test("begin moves to rw-m1 and stamps startedAt", () => {
  const store = newStore();
  store.begin();
  assert.equal(store.getState().phase, "rw-m1");
  assert.equal(store.getState().modules["rw-m1"].status, "active");
  assert.ok(store.getState().startedAt > 0);
});

test("answer, eliminate, flag and index round-trip", () => {
  const store = newStore();
  store.begin();
  store.answer("rw-m1", "rw-q3", "B");
  store.eliminate("rw-m1", "rw-q3", "C");
  store.eliminate("rw-m1", "rw-q3", "D");
  assert.equal(store.toggleFlag("rw-m1", "rw-q3"), true);
  assert.equal(store.toggleFlag("rw-m1", "rw-q3"), false);
  store.setIndex("rw-m1", 12);
  const state = store.getState();
  assert.equal(state.modules["rw-m1"].answers["rw-q3"], "B");
  assert.deepEqual(state.modules["rw-m1"].eliminated["rw-q3"], ["C", "D"]);
  assert.equal(state.modules["rw-m1"].flags["rw-q3"], false);
  assert.equal(state.modules["rw-m1"].currentIndex, 12);
});

test("eliminating the same choice twice does not duplicate it", () => {
  const store = newStore();
  store.begin();
  store.eliminate("rw-m1", "rw-q1", "B");
  store.eliminate("rw-m1", "rw-q1", "B");
  assert.deepEqual(store.getState().modules["rw-m1"].eliminated["rw-q1"], ["B"]);
});

test("answering an unknown question id is ignored with a warning", () => {
  const warnings = [];
  const store = new AttemptStore(fakeStorage(), makeBanks(), { onWarn: (m) => warnings.push(m), saveDelay: 0 });
  store.load();
  store.begin();
  store.answer("rw-m1", "does-not-exist", "A");
  assert.equal(warnings.length, 1);
  assert.equal(store.getState().modules["rw-m1"].answers["does-not-exist"], undefined);
});

test("submitModule routes and advances to the routing phase", () => {
  const store = newStore();
  store.begin();
  const bank = store.activeBank();
  for (const question of bank) store.answer("rw-m1", question.id, "A");
  const result = store.submitModule("rw-m1");
  assert.equal(result.nextPhase, "rw-routing");
  assert.equal(result.route, "hard");
  assert.ok(result.detail.theta > 0);
  const state = store.getState();
  assert.equal(state.phase, "rw-routing");
  assert.equal(state.modules["rw-m1"].status, "submitted");
  assert.equal(state.routes.rw, "hard");
  assert.ok(state.modules["rw-m1"].submittedAt > 0);
});

test("submitting a weak Module 1 routes easy", () => {
  const store = newStore();
  store.begin();
  for (const question of store.activeBank()) store.answer("rw-m1", question.id, "D");
  const result = store.submitModule("rw-m1");
  assert.equal(result.route, "easy");
  assert.equal(store.getState().routes.rw, "easy");
});

test("moduleBank resolves Module 2 by tier", () => {
  const banks = makeBanks();
  assert.equal(moduleBank(banks, "rw", "m1")[0].id, "rw-q1");
  assert.equal(moduleBank(banks, "rw", "easy"), banks["rw-m2-easy"]);
  assert.equal(moduleBank(banks, "math", "hard"), banks["math-m2-hard"]);
  assert.throws(() => moduleBank(banks, "rw", "middle"));
});

test("activeBank follows the phase and the chosen tier", () => {
  const banks = makeBanks();
  const store = newStore(fakeStorage(), banks);
  store.begin();
  assert.equal(store.activeBank(), banks["rw-m1"]);
  for (const question of banks["rw-m1"]) store.answer("rw-m1", question.id, "D");
  store.submitModule("rw-m1");
  assert.equal(store.activeModuleKey(), null, "the routing interstitial has no active module");
  store.getState().phase = "rw-m2";
  assert.equal(store.activeBank(), banks["rw-m2-easy"]);
});

test("the phase order is rw-m1, rw-routing, rw-m2, break, math-m1, math-routing, math-m2, results", () => {
  const store = newStore();
  const seen = [];
  store.begin();
  seen.push(store.getState().phase);
  const banks = makeBanks();
  for (const question of banks["rw-m1"]) store.answer("rw-m1", question.id, "A");
  seen.push(store.submitModule("rw-m1").nextPhase);
  store.getState().phase = "rw-m2";
  store.getState().modules["rw-m2"].status = "active";
  seen.push("rw-m2");
  for (const question of banks["rw-m2-easy"]) store.answer("rw-m2", question.id, "A");
  seen.push(store.submitModule("rw-m2").nextPhase);
  assert.deepEqual(seen, ["rw-m1", "rw-routing", "rw-m2", "break"]);
  store.endBreak();
  assert.equal(store.getState().phase, "math-m1");
});

test("submitting the final math module finishes at results", () => {
  const store = newStore();
  const banks = makeBanks();
  store.begin();
  for (const q of banks["rw-m1"]) store.answer("rw-m1", q.id, "A");
  store.submitModule("rw-m1");
  store.getState().phase = "rw-m2";
  store.getState().modules["rw-m2"].status = "active";
  for (const q of banks["rw-m2-hard"]) store.answer("rw-m2", q.id, "A");
  store.submitModule("rw-m2");
  store.endBreak();
  for (const q of banks["math-m1"]) store.answer("math-m1", q.id, "A");
  store.submitModule("math-m1");
  store.getState().phase = "math-m2";
  store.getState().modules["math-m2"].status = "active";
  for (const q of banks["math-m2-hard"]) store.answer("math-m2", q.id, "A");
  const result = store.submitModule("math-m2");
  assert.equal(result.nextPhase, "results");
  assert.equal(result.route, null, "the last module does not route anywhere");
  assert.equal(store.getState().phase, "results");
  assert.ok(store.getState().completedAt > 0);
});

test("endBreak clears the break deadline and advances to math-m1", () => {
  const store = newStore();
  store.getState().phase = "break";
  store.getState().breakDeadline = Date.now() + 1000;
  store.endBreak();
  assert.equal(store.getState().phase, "math-m1");
  assert.equal(store.getState().modules["math-m1"].status, "active");
  assert.equal(store.getState().breakDeadline, null);
});

test("state persists and reloads intact", () => {
  const storage = fakeStorage();
  const banks = makeBanks();
  const first = new AttemptStore(storage, banks, { onWarn: () => {}, saveDelay: 0 });
  first.load();
  first.begin();
  first.answer("rw-m1", "rw-q5", "C");
  first.toggleFlag("rw-m1", "rw-q5");
  first.setIndex("rw-m1", 4);
  first.setRemaining("rw-m1", 1500, Date.now() + 1500000);
  first.setStrokes("rw-m1", "rw-q5", [[{ x: 1, y: 2 }]]);
  first.flush();

  const second = new AttemptStore(storage, banks, { onWarn: () => {}, saveDelay: 0 });
  const state = second.load();
  assert.equal(state.phase, "rw-m1");
  assert.equal(state.modules["rw-m1"].answers["rw-q5"], "C");
  assert.equal(state.modules["rw-m1"].flags["rw-q5"], true);
  assert.equal(state.modules["rw-m1"].currentIndex, 4);
  assert.equal(state.modules["rw-m1"].remaining, 1500);
  assert.deepEqual(state.modules["rw-m1"].strokes["rw-q5"], [[{ x: 1, y: 2 }]]);
});

test("a corrupted payload falls back to a fresh state with a warning", () => {
  const storage = fakeStorage();
  storage.setItem("satMonday.attempt.v1", "{not json");
  const warnings = [];
  const store = new AttemptStore(storage, makeBanks(), { onWarn: (m) => warnings.push(m), saveDelay: 0 });
  const state = store.load();
  assert.equal(state.phase, "welcome");
  assert.equal(warnings.length, 1);
});

test("a stale version is discarded rather than migrated blindly", () => {
  const storage = fakeStorage();
  const stale = freshState();
  stale.version = 999;
  storage.setItem("satMonday.attempt.v1", JSON.stringify(stale));
  const warnings = [];
  const store = new AttemptStore(storage, makeBanks(), { onWarn: (m) => warnings.push(m), saveDelay: 0 });
  assert.equal(store.load().version, 1);
  assert.equal(warnings.length, 1);
});

test("answers for questions that no longer exist are dropped on load", () => {
  const storage = fakeStorage();
  const banks = makeBanks();
  const seeded = new AttemptStore(storage, banks, { onWarn: () => {}, saveDelay: 0 });
  seeded.load();
  seeded.begin();
  seeded.answer("rw-m1", "rw-q1", "A");
  seeded.answer("rw-m1", "ghost-question", "B");
  seeded.flush();
  const reloaded = new AttemptStore(storage, banks, { onWarn: () => {}, saveDelay: 0 });
  const state = reloaded.load();
  assert.equal(state.modules["rw-m1"].answers["rw-q1"], "A");
  assert.equal(state.modules["rw-m1"].answers["ghost-question"], undefined);
});

test("reset clears storage and returns to welcome", () => {
  const storage = fakeStorage();
  const store = new AttemptStore(storage, makeBanks(), { onWarn: () => {}, saveDelay: 0 });
  store.load();
  store.begin();
  store.answer("rw-m1", "rw-q1", "A");
  store.flush();
  assert.ok(storage.getItem("satMonday.attempt.v1"));
  store.reset();
  assert.equal(store.getState().phase, "welcome");
  assert.equal(storage.getItem("satMonday.attempt.v1"), null);
});

test("remaining is clamped to the module duration and never negative", () => {
  const store = newStore();
  store.begin();
  store.setRemaining("rw-m1", 999999, Date.now());
  assert.equal(store.getState().modules["rw-m1"].remaining, sectionConfig("rw").moduleSeconds);
  store.setRemaining("rw-m1", -50, Date.now());
  assert.equal(store.getState().modules["rw-m1"].remaining, 0);
});

test("setStrokes enforces the stroke and point limits", () => {
  const warnings = [];
  const store = new AttemptStore(fakeStorage(), makeBanks(), { onWarn: (m) => warnings.push(m), saveDelay: 0 });
  store.load();
  store.begin();
  const tooMany = Array.from({ length: 250 }, (_, i) => [{ x: i, y: i }]);
  store.setStrokes("rw-m1", "rw-q1", tooMany);
  assert.ok(store.getState().modules["rw-m1"].strokes["rw-q1"].length <= 200);
  assert.ok(warnings.length >= 1);
});

test("submitModule is idempotent for an already-submitted module", () => {
  const store = newStore();
  store.begin();
  const first = store.submitModule("rw-m1");
  const second = store.submitModule("rw-m1");
  assert.deepEqual(second, first);
});

test("answer() refuses writes to a submitted module", () => {
  const store = newStore();
  store.begin();
  store.submitModule("rw-m1");
  store.answer("rw-m1", "rw-q1", "B");
  assert.equal(store.getState().modules["rw-m1"].answers["rw-q1"], undefined);
});
