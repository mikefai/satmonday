import {
  BREAK_SECONDS,
  EXAM_VERSION,
  HISTORY_KEY,
  SCORE_DISCLAIMER,
  STORAGE_KEY,
} from "./config.js";
import { formatClock } from "./timer.js";
import { sectionScore, totalScore } from "./scoring.js";
import { bankFor } from "./bank-resolve.js";
import { DEFAULT_MOCK_ID, MOCKS, mockById } from "./mocks.js";
import { AttemptStore } from "./store.js";
import { MathRenderer } from "./render.js";
import { Navigator } from "./navigator.js";
import { Scratchpad } from "./scratchpad.js";
import { DesmosLoader } from "./desmos.js";
import { ResultsView } from "./results.js";
import { PrintBuilder } from "./print.js";
import { ExamController } from "./exam.js";

const byId = (id) => document.getElementById(id);
const MODULE_KEYS = ["rw-m1", "rw-m2", "math-m1", "math-m2"];
const SECTION_NAMES = { rw: "Reading and Writing", math: "Math" };
const MOCK_PREF_KEY = "satMonday.mock.v1";

// Resolved once during boot from the selected mock. Declared at module scope so
// the helpers below (resume, history, score records) all read the same mock.
let activeBanks = null;
let activeAnchors = null;
let activeStorageKey = STORAGE_KEY;
let activeHistoryKey = HISTORY_KEY;

function announce(message) {
  const region = byId("live-region");
  if (!region) return;
  region.textContent = "";
  region.appendChild(document.createTextNode(String(message)));
}

function showFatalError(message) {
  const banner = byId("error-banner");
  if (banner) {
    banner.textContent = String(message);
    banner.hidden = false;
  }
  byId("loading-state")?.removeAttribute("hidden");
  byId("app-shell")?.setAttribute("hidden", "");
}

window.addEventListener("error", (event) => showFatalError(event.message || "An unexpected error stopped the exam."));
window.addEventListener("unhandledrejection", (event) =>
  showFatalError(`An unexpected error stopped the exam: ${event.reason?.message || event.reason}`));

function readJSON(key, fallback) {
  try {
    const raw = globalThis.localStorage?.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function selectedMockId() {
  try {
    const stored = globalThis.localStorage?.getItem(MOCK_PREF_KEY);
    if (stored && MOCKS.some((mock) => mock.id === stored)) return stored;
  } catch { /* preference is best-effort */ }
  return DEFAULT_MOCK_ID;
}

function resumableAttempt() {
  const state = readJSON(activeStorageKey, null);
  if (!state || state.version !== EXAM_VERSION) return null;
  if (!MODULE_KEYS.includes(state.phase) && !["rw-routing", "math-routing", "break"].includes(state.phase)) {
    return null;
  }
  return state;
}

function resumeLabel(state) {
  if (MODULE_KEYS.includes(state.phase)) {
    const sectionId = state.phase.startsWith("rw") ? "rw" : "math";
    const module = state.phase.endsWith("m1") ? "1" : "2";
    const attempt = state.modules[state.phase];
    return `Resume — ${SECTION_NAMES[sectionId]} Module ${module}, question ${attempt.currentIndex + 1}, ${formatClock(attempt.remaining)} left`;
  }
  if (state.phase.endsWith("routing")) {
    const sectionId = state.phase.startsWith("rw") ? "rw" : "math";
    return `Resume — ${SECTION_NAMES[sectionId]} Module 2 route assignment`;
  }
  return `Resume — 10-minute break, ${formatClock(state.breakRemaining ?? BREAK_SECONDS)} left`;
}

function scoreRecord(state) {
  const results = {};
  for (const sectionId of ["rw", "math"]) {
    const tier = state.routes[sectionId];
    results[sectionId] = sectionScore(
      sectionId,
      bankFor(activeBanks, sectionId, "m1"),
      state.modules[`${sectionId}-m1`].answers,
      tier,
      bankFor(activeBanks, sectionId, tier === "hard" ? "hard" : "easy"),
      state.modules[`${sectionId}-m2`].answers,
      { anchors: activeAnchors },
    );
  }
  return {
    attemptId: state.attemptId,
    startedAt: state.startedAt,
    completedAt: state.completedAt,
    routes: { ...state.routes },
    rwScaled: results.rw.scaled,
    mathScaled: results.math.scaled,
    total: totalScore(results.rw, results.math),
    capped: { rw: results.rw.capped, math: results.math.capped },
  };
}

function readHistory() {
  const history = readJSON(activeHistoryKey, []);
  return Array.isArray(history) ? history.slice(0, 20) : [];
}

function writeHistory(records) {
  try {
    globalThis.localStorage?.setItem(activeHistoryKey, JSON.stringify(records.slice(0, 20)));
  } catch { /* history is best-effort local state */ }
  renderHistory();
}

function renderHistory() {
  const list = byId("history-list");
  const empty = byId("history-empty");
  if (!list) return;
  const records = readHistory();
  if (empty) empty.hidden = records.length > 0;
  const rows = records.map((record) => {
    const row = document.createElement("li");
    row.className = "history-row";
    const date = document.createElement("span");
    date.textContent = new Date(record.completedAt || Date.now()).toLocaleString();
    const scores = document.createElement("span");
    scores.textContent = `R&W ${record.rwScaled} · Math ${record.mathScaled} · Total ${record.total}`;
    row.append(date, scores);
    if (record.capped?.rw || record.capped?.math) {
      const badge = document.createElement("span");
      badge.className = "capped-badge";
      badge.textContent = "route capped";
      row.appendChild(badge);
    }
    const disclaimer = document.createElement("span");
    disclaimer.className = "visually-hidden";
    disclaimer.textContent = SCORE_DISCLAIMER;
    row.appendChild(disclaimer);
    return row;
  });
  list.replaceChildren(...rows);
}

async function loadBanks(mockId) {
  const mock = mockById(mockId);
  if (mock.dataDir === ".") {
    const module = await import("../data/index.js");
    return module.BANKS;
  }
  const module = await import(`../data/${mock.dataDir}/index.js`);
  return module.MOCK_BANKS;
}

function wireMockPicker(mockId) {
  const picker = byId("mock-picker");
  if (!picker) return;
  for (const input of picker.querySelectorAll('input[name="mock-choice"]')) {
    input.checked = input.value === mockId;
    input.addEventListener("change", () => {
      if (!input.checked) return;
      try {
        globalThis.localStorage?.setItem(MOCK_PREF_KEY, input.value);
      } catch { /* preference is best-effort */ }
      // Each mock keeps its own attempt and history, so the cleanest switch is a
      // reload: it rebuilds the controller against the other bank set.
      globalThis.location?.reload();
    });
  }
}

async function boot() {
  if (!globalThis.katex || typeof globalThis.katex.render !== "function") {
    showFatalError("The math renderer did not load. Check your network connection and reload.");
    return;
  }

  const mockId = selectedMockId();
  const mock = mockById(mockId);
  activeStorageKey = mock.storageKey;
  activeHistoryKey = mock.historyKey;
  activeAnchors = mock.anchors;

  let BANKS;
  try {
    BANKS = await loadBanks(mockId);
  } catch (error) {
    showFatalError(`The question bank could not be loaded: ${error?.message || error}`);
    return;
  }
  activeBanks = BANKS;

  wireMockPicker(mockId);

  const renderer = new MathRenderer({ onWarning: (message) => announce(message) });
  const store = new AttemptStore(globalThis.localStorage, BANKS, {
    onWarn: (message) => announce(message),
    storageKey: mock.storageKey,
  });

  let controller;
  const navigator = new Navigator({
    root: byId("navigator-panel"),
    onSelect: (index) => controller?.goTo(index),
  });

  const scratchpad = new Scratchpad(byId("scratchpad-canvas"), {
    onChange: (strokes, meta) => {
      const key = store.activeModuleKey();
      if (!key) return;
      const bank = store.activeBank();
      const index = store.getState().modules[key].currentIndex;
      if (bank[index]) store.setStrokes(key, bank[index].id, strokes);
      if (meta?.notice) announce(meta.notice);
    },
  });

  const desmos = new DesmosLoader({
    container: byId("desmos-container"),
    statusEl: byId("desmos-status"),
  });

  const results = new ResultsView({ root: byId("results-view"), renderer, announce });
  const printBuilder = new PrintBuilder({ renderer, banks: BANKS });

  controller = new ExamController({
    store,
    banks: BANKS,
    renderer,
    anchors: mock.anchors,
    deps: {
      navigator,
      scratchpad,
      desmos,
      results,
      announce,
      onFinish: (state) => writeHistory([scoreRecord(state), ...readHistory()]),
      onReset: () => {
        const resume = byId("resume-attempt-button");
        if (resume) resume.hidden = true;
      },
      onPrint: () => {
        const checked = document.querySelector('#print-dialog input[name="print-mode"]:checked');
        const mode = checked?.value || "student";
        const scope = byId("print-scope")?.value || "all";
        const moduleKeys = scope === "all" ? MODULE_KEYS : [scope];
        const sheet = printBuilder.build({ mode, moduleKeys, routes: store.getState().routes });
        printBuilder.openPrintPreview(sheet);
        announce(`${mode} print view opened.`);
      },
    },
  });

  const saved = resumableAttempt();
  const resumeButton = byId("resume-attempt-button");
  if (resumeButton) {
    resumeButton.hidden = !saved;
    if (saved) {
      resumeButton.textContent = resumeLabel(saved);
      resumeButton.addEventListener("click", () => {
        resumeButton.hidden = true;
        controller.renderPhase();
        announce("Saved attempt resumed.");
      });
    }
  }
  const welcomeDisclaimer = byId("welcome-disclaimer");
  if (welcomeDisclaimer) welcomeDisclaimer.textContent = SCORE_DISCLAIMER;
  const welcomeHeading = byId("welcome-heading");
  if (welcomeHeading) {
    welcomeHeading.textContent = `SAT Monday — ${mock.label} (2026 Digital SAT)`;
  }
  renderHistory();

  byId("history-open")?.addEventListener("click", () => {
    byId("welcome-view")?.setAttribute("hidden", "");
    byId("history-view")?.removeAttribute("hidden");
    byId("history-close")?.focus();
  });
  byId("history-close")?.addEventListener("click", () => {
    byId("history-view")?.setAttribute("hidden", "");
    byId("welcome-view")?.removeAttribute("hidden");
    byId("history-open")?.focus();
  });
  byId("history-clear")?.addEventListener("click", () => {
    if (globalThis.confirm("Clear all saved attempt history? This cannot be undone.")) writeHistory([]);
  });

  byId("loading-state")?.setAttribute("hidden", "");
  byId("app-shell")?.removeAttribute("hidden");
  controller.boot({ welcomeFirst: Boolean(saved) });
}

boot();
