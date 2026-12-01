// Versioned, resumable attempt state. Pure logic: storage is injected (any
// object with getItem/setItem/removeItem), so the suite runs headless.
// getState() intentionally returns the live internal object — UI layers
// (Tasks 24/27) rely on identity, and the module owns no DOM.
import { EXAM_VERSION, STORAGE_KEY, MODULE_KEYS, BREAK_SECONDS, sectionConfig } from "./config.js";
import { routeDetail } from "./routing.js";

export const PHASES = Object.freeze([
  "welcome", "rw-m1", "rw-routing", "rw-m2", "break",
  "math-m1", "math-routing", "math-m2", "results",
]);

// Legal forward transitions; "results" is terminal and deliberately absent.
export const NEXT_PHASE = Object.freeze(
  PHASES.slice(0, -1).reduce((map, phase, index) => {
    map[phase] = PHASES[index + 1];
    return map;
  }, {}),
);

const MODULE_PHASES = new Set(MODULE_KEYS);
const SECTION_OF_MODULE = Object.freeze({
  "rw-m1": "rw",
  "rw-m2": "rw",
  "math-m1": "math",
  "math-m2": "math",
});

const MAX_STROKES = 200;
const MAX_POINTS_PER_STROKE = 2000;
const DEFAULT_SAVE_DELAY = 140;

// Maps a module key + tier to a bank key. Module keys are rw-m1/rw-m2/...;
// bank keys add the -easy/-hard suffix for Module 2. (Task 18 will add the
// differently shaped bankFor/moduleBankByKey resolvers; this one stays as is.)
export function moduleBank(banks, sectionId, tier) {
  sectionConfig(sectionId); // throws on an unknown section
  if (tier === "m1") return banks[`${sectionId}-m1`];
  if (tier === "easy") return banks[`${sectionId}-m2-easy`];
  if (tier === "hard") return banks[`${sectionId}-m2-hard`];
  throw new Error(`unknown module tier ${tier}`);
}

function freshModuleState(moduleKey) {
  return {
    status: "pending",
    remaining: sectionConfig(SECTION_OF_MODULE[moduleKey]).moduleSeconds,
    deadline: null,
    submittedAt: null,
    currentIndex: 0,
    answers: {},
    eliminated: {},
    flags: {},
    strokes: {},
  };
}

export function freshState() {
  const modules = {};
  for (const key of MODULE_KEYS) modules[key] = freshModuleState(key);
  return {
    version: EXAM_VERSION,
    attemptId: `a-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`,
    startedAt: null,
    completedAt: null,
    phase: "welcome",
    routes: { rw: null, math: null },
    routeDetails: { rw: null, math: null },
    modules,
    breakRemaining: BREAK_SECONDS,
    breakDeadline: null,
  };
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function finiteOrNull(value) {
  return Number.isFinite(value) ? value : null;
}

export class AttemptStore {
  #storage;
  #banks;
  #onWarn;
  #saveDelay;
  #storageKey;
  #state;
  #saveTimer = null;

  constructor(storage, banks, { onWarn = () => {}, saveDelay = DEFAULT_SAVE_DELAY, storageKey = STORAGE_KEY } = {}) {
    this.#storage = storage;
    this.#banks = banks;
    this.#onWarn = onWarn;
    this.#saveDelay = saveDelay;
    this.#storageKey = storageKey;
    this.#state = freshState();
  }

  #warn(message) {
    this.#onWarn(message);
  }

  // --- persistence -------------------------------------------------------

  #scheduleSave() {
    if (this.#saveTimer !== null) return;
    const handle = setTimeout(() => {
      this.#saveTimer = null;
      this.#write();
    }, this.#saveDelay);
    if (handle && typeof handle.unref === "function") handle.unref();
    this.#saveTimer = handle;
  }

  #write() {
    this.#storage.setItem(this.#storageKey, JSON.stringify(this.#state));
  }

  flush() {
    if (this.#saveTimer !== null) {
      clearTimeout(this.#saveTimer);
      this.#saveTimer = null;
    }
    this.#write();
  }

  // Ids considered valid for a module's response maps. Module 2 accepts the
  // union of both tier banks so a stale route cannot silently drop answers.
  #knownIds(moduleKey) {
    const sectionId = SECTION_OF_MODULE[moduleKey];
    const bankKeys = moduleKey.endsWith("-m1")
      ? [`${sectionId}-m1`]
      : [`${sectionId}-m2-easy`, `${sectionId}-m2-hard`];
    const ids = new Set();
    for (const bankKey of bankKeys) {
      const bank = this.#banks[bankKey];
      if (Array.isArray(bank)) for (const question of bank) ids.add(question.id);
    }
    return ids;
  }

  #filterByKnownIds(map, knownIds) {
    const cleaned = {};
    if (!map || typeof map !== "object") return cleaned;
    for (const [questionId, value] of Object.entries(map)) {
      if (knownIds.has(questionId)) cleaned[questionId] = value;
    }
    return cleaned;
  }

  #sanitizeModule(moduleKey, persisted, now) {
    const fresh = freshModuleState(moduleKey);
    if (!persisted || typeof persisted !== "object") return fresh;
    const config = sectionConfig(SECTION_OF_MODULE[moduleKey]);
    const knownIds = this.#knownIds(moduleKey);

    const status = ["pending", "active", "submitted"].includes(persisted.status)
      ? persisted.status
      : fresh.status;
    const deadline = finiteOrNull(persisted.deadline);
    let remaining = Number.isFinite(persisted.remaining)
      ? clamp(persisted.remaining, 0, config.moduleSeconds)
      : fresh.remaining;
    // Trust a future, plausible deadline over the stored counter so a
    // backgrounded tab cannot gain time across a reload.
    if (deadline !== null && deadline > now && deadline - now <= config.moduleSeconds * 1000) {
      remaining = clamp(Math.ceil((deadline - now) / 1000), 0, config.moduleSeconds);
    }

    return {
      status,
      remaining,
      deadline,
      submittedAt: finiteOrNull(persisted.submittedAt),
      currentIndex: Number.isFinite(persisted.currentIndex)
        ? Math.max(0, Math.floor(persisted.currentIndex))
        : fresh.currentIndex,
      answers: this.#filterByKnownIds(persisted.answers, knownIds),
      eliminated: this.#filterByKnownIds(persisted.eliminated, knownIds),
      flags: this.#filterByKnownIds(persisted.flags, knownIds),
      strokes: this.#filterByKnownIds(persisted.strokes, knownIds),
    };
  }

  load() {
    const fresh = freshState();
    let raw = null;
    try {
      raw = this.#storage.getItem(this.#storageKey);
    } catch (error) {
      this.#warn(`attempt storage unreadable (${error && error.message}); starting fresh`);
      this.#state = fresh;
      return this.#state;
    }
    if (raw === null || raw === undefined) {
      this.#state = fresh;
      return this.#state;
    }

    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch (error) {
      this.#warn(`saved attempt is corrupted (${error && error.message}); starting fresh`);
      this.#state = fresh;
      return this.#state;
    }

    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed) || parsed.version !== EXAM_VERSION
        || !PHASES.includes(parsed.phase)) {
      this.#warn(`saved attempt is stale or malformed (version ${parsed && parsed.version}); starting fresh`);
      this.#state = fresh;
      return this.#state;
    }

    const now = Date.now();
    const state = fresh;
    if (typeof parsed.attemptId === "string" && parsed.attemptId) state.attemptId = parsed.attemptId;
    state.startedAt = finiteOrNull(parsed.startedAt);
    state.completedAt = finiteOrNull(parsed.completedAt);
    state.phase = parsed.phase;

    if (parsed.routes && typeof parsed.routes === "object") {
      for (const sectionId of ["rw", "math"]) {
        const route = parsed.routes[sectionId];
        if (route === "easy" || route === "hard") state.routes[sectionId] = route;
      }
    }
    if (parsed.routeDetails && typeof parsed.routeDetails === "object") {
      for (const sectionId of ["rw", "math"]) {
        const detail = parsed.routeDetails[sectionId];
        if (detail && typeof detail === "object") state.routeDetails[sectionId] = detail;
      }
    }

    const persistedModules = parsed.modules && typeof parsed.modules === "object" ? parsed.modules : {};
    for (const moduleKey of MODULE_KEYS) {
      state.modules[moduleKey] = this.#sanitizeModule(moduleKey, persistedModules[moduleKey], now);
    }

    if (Number.isFinite(parsed.breakRemaining)) {
      state.breakRemaining = clamp(parsed.breakRemaining, 0, BREAK_SECONDS);
    }
    state.breakDeadline = finiteOrNull(parsed.breakDeadline);

    this.#state = state;
    return this.#state;
  }

  getState() {
    return this.#state;
  }

  // --- lifecycle ---------------------------------------------------------

  begin() {
    if (this.#state.phase !== "welcome") return this.#state;
    this.#state.startedAt = Date.now();
    this.#state.phase = "rw-m1";
    this.#state.modules["rw-m1"].status = "active";
    this.#scheduleSave();
    return this.#state;
  }

  endBreak() {
    if (this.#state.phase !== "break") {
      this.#warn(`endBreak refused in phase ${this.#state.phase}`);
      return;
    }
    this.#state.breakDeadline = null;
    this.#state.phase = NEXT_PHASE.break;
    this.#state.modules["math-m1"].status = "active";
    this.#scheduleSave();
  }

  // Called by the controller when the examinee leaves the routing
  // interstitial. The route itself was computed and frozen at Module 1
  // submission; this only activates the Module 2 attempt.
  advanceFromRouting(sectionId) {
    const from = `${sectionId}-routing`;
    if (this.#state.phase !== from) {
      this.#warn(`advanceFromRouting refused in phase ${this.#state.phase}`);
      return null;
    }
    const next = NEXT_PHASE[from];
    this.#state.phase = next;
    this.#state.modules[next].status = "active";
    this.#scheduleSave();
    return next;
  }

  // Break time is untimed with respect to modules but still persisted, so a
  // reload cannot restart a break that was already in progress.
  setBreakRemaining(seconds, deadlineMs) {
    if (this.#state.phase !== "break") {
      this.#warn(`setBreakRemaining refused in phase ${this.#state.phase}`);
      return;
    }
    this.#state.breakRemaining = Number.isFinite(seconds)
      ? clamp(seconds, 0, BREAK_SECONDS)
      : this.#state.breakRemaining;
    this.#state.breakDeadline = finiteOrNull(deadlineMs);
    this.#scheduleSave();
  }

  finish() {
    this.#state.phase = "results";
    this.#state.completedAt = Date.now();
    this.flush();
    return this.#state;
  }

  reset() {
    if (this.#saveTimer !== null) {
      clearTimeout(this.#saveTimer);
      this.#saveTimer = null;
    }
    this.#storage.removeItem(this.#storageKey);
    this.#state = freshState();
  }

  // --- module introspection ----------------------------------------------

  activeModuleKey() {
    return MODULE_PHASES.has(this.#state.phase) ? this.#state.phase : null;
  }

  activeBank() {
    const key = this.activeModuleKey();
    if (key === null) return [];
    const sectionId = SECTION_OF_MODULE[key];
    const tier = key.endsWith("-m1") ? "m1" : this.#state.routes[sectionId];
    if (tier !== "m1" && tier !== "easy" && tier !== "hard") return [];
    const bank = moduleBank(this.#banks, sectionId, tier);
    return Array.isArray(bank) ? bank : [];
  }

  // --- response mutators ---------------------------------------------------

  #activeModule(key, operation) {
    const module = this.#state.modules[key];
    if (!module || !MODULE_PHASES.has(key)) {
      this.#warn(`${operation} refused: unknown module ${key}`);
      return null;
    }
    if (module.status !== "active") {
      this.#warn(`${operation} refused: module ${key} is ${module.status}`);
      return null;
    }
    return module;
  }

  #isKnownId(key, questionId) {
    if (this.#knownIds(key).has(questionId)) return true;
    this.#warn(`question id ${questionId} is not in the bank for ${key}`);
    return false;
  }

  answer(key, questionId, response) {
    const module = this.#activeModule(key, "answer");
    if (!module || !this.#isKnownId(key, questionId)) return;
    module.answers[questionId] = response;
    this.#scheduleSave();
  }

  eliminate(key, questionId, choiceId) {
    const module = this.#activeModule(key, "eliminate");
    if (!module || !this.#isKnownId(key, questionId)) return;
    const existing = Array.isArray(module.eliminated[questionId]) ? module.eliminated[questionId] : [];
    module.eliminated[questionId] = [...new Set([...existing, choiceId])].sort();
    this.#scheduleSave();
  }

  // The answer area presents elimination as a toggle, so the store needs a
  // real toggle operation. `eliminate` stays additive for existing callers.
  toggleEliminate(key, questionId, choiceId) {
    const module = this.#activeModule(key, "toggleEliminate");
    if (!module || !this.#isKnownId(key, questionId)) return false;
    const existing = Array.isArray(module.eliminated[questionId]) ? module.eliminated[questionId] : [];
    const next = existing.includes(choiceId)
      ? existing.filter((id) => id !== choiceId)
      : [...existing, choiceId].sort();
    module.eliminated[questionId] = next;
    this.#scheduleSave();
    return next.includes(choiceId);
  }

  toggleFlag(key, questionId) {
    const module = this.#activeModule(key, "toggleFlag");
    if (!module || !this.#isKnownId(key, questionId)) return false;
    const next = !module.flags[questionId];
    module.flags[questionId] = next;
    this.#scheduleSave();
    return next;
  }

  setStrokes(key, questionId, strokes) {
    const module = this.#activeModule(key, "setStrokes");
    if (!module || !this.#isKnownId(key, questionId)) return;
    if (!Array.isArray(strokes)) {
      this.#warn(`setStrokes refused: strokes must be an array for ${questionId}`);
      return;
    }
    let truncated = strokes.length > MAX_STROKES;
    const limited = strokes.slice(0, MAX_STROKES).map((stroke) => {
      if (Array.isArray(stroke) && stroke.length > MAX_POINTS_PER_STROKE) {
        truncated = true;
        return stroke.slice(0, MAX_POINTS_PER_STROKE);
      }
      return stroke;
    });
    if (truncated) {
      this.#warn(`scratch strokes truncated for ${questionId} (max ${MAX_STROKES} strokes, ${MAX_POINTS_PER_STROKE} points each)`);
    }
    module.strokes[questionId] = limited;
    this.#scheduleSave();
  }

  setIndex(key, index) {
    const module = this.#activeModule(key, "setIndex");
    if (!module) return;
    if (!Number.isFinite(index)) {
      this.#warn(`setIndex refused: ${index} is not a number`);
      return;
    }
    module.currentIndex = Math.max(0, Math.floor(index));
    this.#scheduleSave();
  }

  setRemaining(key, remainingSeconds, deadlineMs) {
    const module = this.#activeModule(key, "setRemaining");
    if (!module) return;
    const maxSeconds = sectionConfig(SECTION_OF_MODULE[key]).moduleSeconds;
    module.remaining = Number.isFinite(remainingSeconds)
      ? clamp(remainingSeconds, 0, maxSeconds)
      : module.remaining;
    module.deadline = finiteOrNull(deadlineMs);
    this.#scheduleSave();
  }

  // --- submission ----------------------------------------------------------

  #submitResult(key) {
    const isModule1 = key.endsWith("-m1");
    const sectionId = SECTION_OF_MODULE[key];
    return {
      route: isModule1 ? this.#state.routes[sectionId] : null,
      nextPhase: NEXT_PHASE[key],
      detail: isModule1 ? this.#state.routeDetails[sectionId] : null,
    };
  }

  submitModule(key) {
    const module = this.#state.modules[key];
    if (!module || !MODULE_PHASES.has(key)) {
      this.#warn(`submitModule refused: unknown module ${key}`);
      return null;
    }
    if (module.status === "submitted") return this.#submitResult(key);
    if (module.status !== "active") {
      this.#warn(`submitModule refused: module ${key} is ${module.status}`);
      return null;
    }

    module.status = "submitted";
    module.submittedAt = Date.now();

    if (key.endsWith("-m1")) {
      const sectionId = SECTION_OF_MODULE[key];
      const detail = routeDetail(sectionId, moduleBank(this.#banks, sectionId, "m1"), module.answers);
      this.#state.routes[sectionId] = detail.route;
      this.#state.routeDetails[sectionId] = detail;
    }

    this.#state.phase = NEXT_PHASE[key];
    if (key === "rw-m2") {
      this.#state.breakDeadline = Date.now() + this.#state.breakRemaining * 1000;
    }
    if (key === "math-m2") {
      this.finish(); // stamps completedAt and flushes
    } else {
      this.#scheduleSave();
    }
    return this.#submitResult(key);
  }
}
