// tests/timer.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { Timer, formatClock, WARN_THRESHOLDS } from "../src/timer.js";

test("formatClock renders M:SS below an hour and H:MM:SS at or above", () => {
  assert.equal(formatClock(0), "0:00");
  assert.equal(formatClock(9), "0:09");
  assert.equal(formatClock(65), "1:05");
  assert.equal(formatClock(1920), "32:00");
  assert.equal(formatClock(3600), "1:00:00");
  assert.equal(formatClock(3725), "1:02:05");
  assert.equal(formatClock(-5), "0:00");
});

test("WARN_THRESHOLDS is five minutes then one minute", () => {
  assert.deepEqual(WARN_THRESHOLDS, [300, 60]);
});

test("remaining is derived from the deadline, not decremented", () => {
  let clock = 1_000_000;
  const timer = new Timer({ durationSeconds: 100, now: () => clock, intervalMs: 1000 });
  timer.start();
  assert.equal(timer.remaining, 100);
  clock += 30_000;
  assert.equal(timer.remaining, 70);
  clock += 100_000;
  assert.equal(timer.remaining, 0);
});

test("onTick reports remaining seconds and formatted text", () => {
  let clock = 0;
  const ticks = [];
  const timer = new Timer({
    durationSeconds: 60,
    now: () => clock,
    intervalMs: 1,
    onTick: (payload) => ticks.push(payload),
  });
  timer.start();
  clock = 10_000;
  timer._tickForTest();
  assert.equal(ticks.length, 1);
  assert.equal(ticks[0].remaining, 50);
  assert.equal(ticks[0].text, "0:50");
  timer.stop();
});

test("onExpire fires exactly once at zero", () => {
  let clock = 0;
  let expiries = 0;
  const timer = new Timer({
    durationSeconds: 10,
    now: () => clock,
    intervalMs: 1,
    onExpire: () => { expiries += 1; },
  });
  timer.start();
  clock = 20_000;
  timer._tickForTest();
  timer._tickForTest();
  timer._tickForTest();
  assert.equal(expiries, 1);
  assert.equal(timer.running, false);
});

test("onWarn fires once per threshold as time runs down", () => {
  let clock = 0;
  const warnings = [];
  const timer = new Timer({
    durationSeconds: 600,
    now: () => clock,
    intervalMs: 1,
    onWarn: (seconds) => warnings.push(seconds),
  });
  timer.start();
  clock = 250_000; timer._tickForTest();   // 350 remaining: no warning
  assert.deepEqual(warnings, []);
  clock = 310_000; timer._tickForTest();   // 290 remaining: crosses 300
  assert.deepEqual(warnings, [300]);
  clock = 310_500; timer._tickForTest();   // still under 300: no repeat
  assert.deepEqual(warnings, [300]);
  clock = 550_000; timer._tickForTest();   // 50 remaining: crosses 60
  assert.deepEqual(warnings, [300, 60]);
  clock = 560_000; timer._tickForTest();
  assert.deepEqual(warnings, [300, 60]);
});

test("pause stops ticking and returns remaining; start resumes from it", () => {
  let clock = 0;
  const timer = new Timer({ durationSeconds: 100, now: () => clock, intervalMs: 1 });
  timer.start();
  clock = 40_000;
  assert.equal(timer.pause(), 60);
  assert.equal(timer.running, false);
  clock = 1_000_000;
  assert.equal(timer.remaining, 60, "paused timers must not lose time");
  timer.start(60);
  clock = 1_010_000;
  assert.equal(timer.remaining, 50);
});

test("resume rebuilds from a persisted deadline", () => {
  const clock = 5_000_000;
  const timer = new Timer({ durationSeconds: 1920, now: () => clock, intervalMs: 1 });
  timer.resume({ remaining: null, deadline: clock + 500_000 });
  assert.equal(timer.remaining, 500);
  assert.equal(timer.deadline, clock + 500_000);
});

test("resume ignores an implausible deadline and falls back to remaining", () => {
  const clock = 5_000_000;
  const timer = new Timer({ durationSeconds: 1920, now: () => clock, intervalMs: 1 });
  timer.resume({ remaining: 900, deadline: clock + 999_999_999 });
  assert.equal(timer.remaining, 900);
});

test("resume with neither value starts the full duration", () => {
  const timer = new Timer({ durationSeconds: 1920, now: () => 0, intervalMs: 1 });
  timer.resume({ remaining: null, deadline: null });
  assert.equal(timer.remaining, 1920);
});

test("stop clears the interval and zeroes the deadline", () => {
  const timer = new Timer({ durationSeconds: 100, now: () => 0, intervalMs: 1 });
  timer.start();
  timer.stop();
  assert.equal(timer.running, false);
  assert.equal(timer.deadline, null);
});
