import { Timer, formatClock } from "./timer.js";
import { sectionConfig, BREAK_SECONDS } from "./config.js";
import {
  renderQuestionShell,
  renderAnswerArea,
  renderBlocks,
  studentProjection,
} from "./render.js";

const SURFACES = Object.freeze([
  "welcome-view", "exam-view", "routing-view", "break-view", "results-view",
]);
const MODULE_KEYS = Object.freeze(["rw-m1", "rw-m2", "math-m1", "math-m2"]);
const byId = (id) => document.getElementById(id);

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export class ExamController {
  #store;
  #banks;
  #anchors;
  #renderer;
  #deps;
  #timer = null;
  #breakTimer = null;
  #phase = null;
  #moduleKey = null;
  #wired = false;
  #dialogOpener = null;
  #flashHandle = null;

  constructor({ store, banks, renderer, anchors = null, deps = {} } = {}) {
    if (!store || typeof store.getState !== "function") {
      throw new TypeError("ExamController requires an AttemptStore");
    }
    if (!banks || typeof banks !== "object") {
      throw new TypeError("ExamController requires banks");
    }
    if (!renderer || typeof renderer.renderRoot !== "function") {
      throw new TypeError("ExamController requires a MathRenderer");
    }
    this.#store = store;
    this.#banks = banks;
    this.#anchors = anchors;
    this.#renderer = renderer;
    this.#deps = deps;
  }

  boot({ welcomeFirst = false } = {}) {
    // The store starts from a fresh in-memory state; loading here is what
    // makes the resume button and the deadline reconstruction real.
    this.#store.load();
    if (this.#wired) {
      if (welcomeFirst) this.#showWelcomeSurface();
      else this.renderPhase();
      return;
    }
    this.#wired = true;
    this.#wireTools();
    this.wireDialogs();
    this.wireKeyboard();
    if (welcomeFirst) this.#showWelcomeSurface();
    else this.renderPhase();
  }

  #showWelcomeSurface() {
    for (const id of SURFACES) byId(id)?.setAttribute("hidden", "");
    byId("welcome-view")?.removeAttribute("hidden");
    this.setSectionAttribute();
    this.#syncTopBar("welcome");
  }

  announce(message) {
    if (typeof this.#deps.announce === "function") {
      this.#deps.announce(message);
      return;
    }
    const region = byId("live-region");
    if (!region) return;
    region.textContent = "";
    region.appendChild(document.createTextNode(String(message)));
  }

  setSectionAttribute() {
    const phase = this.#store.getState().phase;
    const section = phase.startsWith("rw-") ? "rw" : phase.startsWith("math-") ? "math" : "";
    const shell = byId("app-shell");
    if (shell) {
      if (section) shell.setAttribute("data-section", section);
      else shell.removeAttribute("data-section");
    }
  }

  renderPhase() {
    const state = this.#store.getState();
    const phase = state.phase;
    const changed = this.#phase !== phase;
    if (changed) {
      this.#stopTimers();
      this.#closeOverlays();
      this.#phase = phase;
    }

    for (const id of SURFACES) byId(id)?.setAttribute("hidden", "");
    this.setSectionAttribute();

    if (MODULE_KEYS.includes(phase)) {
      byId("exam-view")?.removeAttribute("hidden");
      if (changed) this.#armModuleTimer(phase);
      this.#renderQuestion();
      this.#syncTopBar(phase);
      return;
    }

    if (phase === "rw-routing" || phase === "math-routing") {
      byId("routing-view")?.removeAttribute("hidden");
      this.#renderRouting(phase);
      this.#syncTopBar(phase);
      return;
    }

    if (phase === "break") {
      byId("break-view")?.removeAttribute("hidden");
      if (changed) this.#armBreakTimer();
      this.#syncTopBar(phase);
      return;
    }

    if (phase === "results") {
      byId("results-view")?.removeAttribute("hidden");
      this.#deps.results?.show({ state, banks: this.#banks, anchors: this.#anchors });
      this.#syncTopBar(phase);
      return;
    }

    byId("welcome-view")?.removeAttribute("hidden");
    this.#syncTopBar(phase);
  }

  goTo(index) {
    const key = this.#store.activeModuleKey();
    if (!key) return;
    const bank = this.#store.activeBank();
    if (!bank.length) return;
    const next = clamp(Number(index) || 0, 0, bank.length - 1);
    this.#store.setIndex(key, next);
    this.announce(`Question ${next + 1} of ${bank.length}.`);
    this.#renderQuestion();
  }

  next() {
    const key = this.#store.activeModuleKey();
    if (!key) return;
    this.goTo(this.#store.getState().modules[key].currentIndex + 1);
  }

  prev() {
    const key = this.#store.activeModuleKey();
    if (!key) return;
    this.goTo(this.#store.getState().modules[key].currentIndex - 1);
  }

  submitCurrentModule() {
    const key = this.#store.activeModuleKey();
    if (!key) return;
    const state = this.#store.getState();
    const bank = this.#store.activeBank();
    const module = state.modules[key];
    const answered = bank.filter((q) => String(module.answers[q.id] ?? "") !== "").length;
    const flagged = bank.filter((q) => Boolean(module.flags[q.id])).length;
    const unanswered = bank.length - answered;
    const summary = byId("submit-summary");
    if (summary) {
      summary.textContent = `${answered} answered · ${unanswered} unanswered · ${flagged} flagged. ${bank.length} questions total.`;
    }
    this.#openDialog("submit-dialog", "submit-button");
  }

  advanceFromRouting() {
    const state = this.#store.getState();
    const sectionId = state.phase.startsWith("rw-") ? "rw" : "math";
    const next = this.#store.advanceFromRouting(sectionId);
    if (!next) return;
    const tier = state.routes[sectionId];
    this.announce(`${sectionId === "rw" ? "Reading and Writing" : "Math"} Module 2, ${tier} route, starting.`);
    this.renderPhase();
  }

  endBreak() {
    if (this.#store.getState().phase !== "break") return;
    this.#breakTimer?.stop();
    this.#breakTimer = null;
    this.#store.endBreak();
    this.announce("Break over. Math Module 1 is starting.");
    this.renderPhase();
  }

  wireKeyboard() {
    document.addEventListener("keydown", (event) => {
      if (event.defaultPrevented) return;

      if (event.code === "Escape") {
        if (this.#closeTopmost()) event.preventDefault();
        return;
      }

      if (document.querySelector("dialog[open]")) return;

      const typing = event.target instanceof HTMLElement &&
        event.target.matches("input, textarea, select, [contenteditable='true']");

      if (event.altKey && event.code === "ArrowLeft") {
        event.preventDefault();
        this.prev();
        return;
      }
      if (event.altKey && event.code === "ArrowRight") {
        event.preventDefault();
        this.next();
        return;
      }
      if (event.altKey && event.code === "KeyF") {
        event.preventDefault();
        this.#toggleFlag();
        return;
      }
      if (event.altKey && event.code === "KeyN") {
        event.preventDefault();
        this.#deps.navigator?.toggle();
        this.announce(this.#deps.navigator?.isOpen ? "Question navigator opened." : "Question navigator closed.");
        return;
      }
      if (event.altKey && event.code === "KeyS") {
        event.preventDefault();
        this.#deps.scratchpad?.toggle();
        this.announce(this.#deps.scratchpad?.isOpen ? "Scratchpad opened." : "Scratchpad closed.");
        return;
      }
      if (event.altKey && event.code === "KeyD") {
        if (!this.#store.getState().phase.startsWith("math-")) return;
        event.preventDefault();
        this.#deps.desmos?.toggle();
        this.announce(this.#deps.desmos?.isOpen ? "Calculator opened." : "Calculator closed.");
        return;
      }

      const key = this.#store.activeModuleKey();
      if (!key || typing) return;
      const question = this.#currentQuestion();
      if (!question || question.type !== "mcq" || !/^Digit[1-4]$/.test(event.code)) return;
      const choiceId = ["A", "B", "C", "D"][Number(event.code.slice(-1)) - 1];
      if (event.shiftKey) {
        event.preventDefault();
        this.#toggleElimination(choiceId);
      } else if (!event.altKey && !event.ctrlKey && !event.metaKey) {
        event.preventDefault();
        this.#answer(choiceId);
      }
    });
  }

  wireDialogs() {
    byId("submit-confirm")?.addEventListener("click", () => this.#doSubmit());
    byId("submit-cancel")?.addEventListener("click", () => this.#closeDialog("submit-dialog", "submit-button"));
    byId("reset-confirm")?.addEventListener("click", () => {
      this.#closeDialog("reset-dialog", null);
      this.#store.reset();
      this.#deps.scratchpad?.clear();
      this.#deps.navigator?.close();
      this.#deps.desmos?.close();
      this.#phase = null;
      this.#deps.onReset?.();
      this.renderPhase();
      this.announce("Attempt discarded. A new exam is ready.");
    });
    byId("reset-cancel")?.addEventListener("click", () => this.#closeDialog("reset-dialog", "new-attempt-button"));
    for (const id of ["submit-dialog", "reset-dialog", "print-dialog", "reference-dialog", "shortcut-dialog"]) {
      byId(id)?.addEventListener("close", () => {
        if (this.#dialogOpener) byId(this.#dialogOpener)?.focus();
        this.#dialogOpener = null;
      });
    }
  }

  // --- private rendering -------------------------------------------------

  #currentQuestion() {
    const key = this.#store.activeModuleKey();
    if (!key) return null;
    const bank = this.#store.activeBank();
    const index = clamp(this.#store.getState().modules[key].currentIndex, 0, bank.length - 1);
    return bank[index] || null;
  }

  #renderQuestion({ preserveAnswerArea = false } = {}) {
    const key = this.#store.activeModuleKey();
    if (!key) return;
    const state = this.#store.getState();
    const bank = this.#store.activeBank();
    if (bank.length === 0) return;
    const module = state.modules[key];
    const index = clamp(module.currentIndex, 0, bank.length - 1);
    const question = bank[index];
    const flagged = Boolean(module.flags[question.id]);
    const answered = String(module.answers[question.id] ?? "") !== "";

    renderQuestionShell(studentProjection(question), byId("question-stage"), this.#renderer, {
      total: bank.length,
      flagged,
      answered,
    });

    if (!preserveAnswerArea) {
      renderAnswerArea(
        question,
        byId("answer-area"),
        { response: module.answers[question.id] ?? "", eliminated: module.eliminated[question.id] ?? [] },
        {
          onAnswer: (response) => this.#answer(response),
          onEliminate: (choiceId) => this.#toggleElimination(choiceId),
          onStrokes: (strokes) => this.#store.setStrokes(key, question.id, strokes),
        },
        this.#renderer,
      );
    }

    this.#deps.navigator?.sync({
      questions: bank.map(studentProjection),
      moduleState: module,
      currentIndex: index,
    });

    const flagButton = byId("flag-button");
    if (flagButton) {
      flagButton.setAttribute("aria-pressed", String(flagged));
      flagButton.setAttribute("aria-label", flagged ? "Remove flag from this question" : "Flag this question for review");
      flagButton.textContent = flagged ? "⚑ Flagged" : "⚑ Flag";
    }
    const progress = byId("progress-label");
    if (progress) progress.textContent = `${index + 1} / ${bank.length}`;
    if (byId("prev-button")) byId("prev-button").disabled = index === 0;
    if (byId("next-button")) byId("next-button").disabled = index === bank.length - 1;

    this.#deps.desmos?.setExpressions(question.desmosExpressions || []);
  }

  #syncAnswerAreaSelection(response) {
    const container = byId("answer-area");
    if (!container) return;
    for (const input of container.querySelectorAll('input[type="radio"]')) {
      const selected = input.value === response;
      input.checked = selected;
      input.closest(".choice-row")?.classList.toggle("is-selected", selected);
    }
  }

  #syncElimination(choiceId, eliminated) {
    const container = byId("answer-area");
    const row = container?.querySelector(`.choice-row[data-choice-id="${choiceId}"]`);
    const button = row?.querySelector(".eliminate-button");
    if (!row || !button) return;
    row.classList.toggle("eliminated", eliminated);
    button.setAttribute("aria-pressed", String(eliminated));
    button.setAttribute("aria-label", `${eliminated ? "Restore" : "Eliminate"} choice ${choiceId}`);
    button.textContent = eliminated ? "Restore" : "×";
  }

  #answer(response) {
    const key = this.#store.activeModuleKey();
    const question = this.#currentQuestion();
    if (!key || !question) return;
    this.#store.answer(key, question.id, response);
    this.#syncAnswerAreaSelection(response);
    this.#renderQuestion({ preserveAnswerArea: true });
    this.announce(`Question ${question.number} answered.`);
  }

  #toggleElimination(choiceId) {
    const key = this.#store.activeModuleKey();
    const question = this.#currentQuestion();
    if (!key || !question || question.type !== "mcq") return;
    const eliminated = this.#store.toggleEliminate(key, question.id, choiceId);
    this.#syncElimination(choiceId, eliminated);
    this.#renderQuestion({ preserveAnswerArea: true });
    this.announce(`Choice ${choiceId} ${eliminated ? "eliminated" : "restored"} on question ${question.number}.`);
  }

  #toggleFlag() {
    const key = this.#store.activeModuleKey();
    const question = this.#currentQuestion();
    if (!key || !question) return;
    const flagged = this.#store.toggleFlag(key, question.id);
    this.#renderQuestion({ preserveAnswerArea: true });
    this.announce(`Question ${question.number} ${flagged ? "flagged" : "unflagged"}.`);
  }

  #renderRouting(phase) {
    const sectionId = phase.startsWith("rw-") ? "rw" : "math";
    const tier = this.#store.getState().routes[sectionId];
    const tierEl = byId("routing-tier");
    const explanation = byId("routing-explanation");
    if (tierEl) tierEl.textContent = tier === "hard" ? "harder" : "easier";
    if (explanation) {
      explanation.textContent = tier === "hard"
        ? "Your Module 1 performance routed you into the harder Module 2. This is the only path that can reach a scaled score of 800 in this section."
        : "Your Module 1 performance routed you into the easier Module 2. This section is now capped below the full scale, even if you answer every remaining question correctly.";
    }
    this.announce(`${sectionId === "rw" ? "Reading and Writing" : "Math"} Module 2 route: ${tier === "hard" ? "harder" : "easier"}.`);
  }

  #renderTeacherPanel() {
    const question = this.#currentQuestion();
    const container = byId("teacher-content");
    if (!container) return;
    container.replaceChildren();
    if (!question?.teaching) return;
    const teaching = question.teaching;
    for (const field of ["hook", "approach", "shortcut", "trap"]) {
      const p = document.createElement("p");
      p.textContent = teaching[field] ?? "";
      container.appendChild(p);
    }
    if (Array.isArray(teaching.rigorous)) {
      const blocks = document.createElement("div");
      renderBlocks(teaching.rigorous, blocks, this.#renderer);
      container.appendChild(blocks);
    }
  }

  #syncTopBar(phase) {
    const state = this.#store.getState();
    const sectionId = phase.startsWith("rw-") ? "rw" : phase.startsWith("math-") ? "math" : null;
    const sectionLabel = byId("section-label");
    const moduleLabel = byId("module-label");
    const progress = byId("progress-label");
    const timer = byId("timer-display");
    if (sectionLabel) sectionLabel.textContent = sectionId ? sectionConfig(sectionId).name : "—";
    if (moduleLabel) {
      const match = /^(rw|math)-(m1|m2)$/.exec(phase);
      moduleLabel.textContent = match ? `Module ${match[2] === "m1" ? "1" : "2"}` : phase === "break" ? "Break" : "—";
    }
    if (progress && !MODULE_KEYS.includes(phase)) progress.textContent = "—";
    if (timer) {
      if (MODULE_KEYS.includes(phase)) timer.textContent = formatClock(this.#timer?.remaining ?? state.modules[phase].remaining);
      else if (phase === "break") timer.textContent = formatClock(state.breakRemaining);
      else timer.textContent = "--:--";
    }

    const rail = byId("progress-rail");
    const fill = byId("progress-rail-fill");
    if (rail && fill) {
      let percent = 0;
      if (MODULE_KEYS.includes(phase)) {
        const total = sectionConfig(sectionId).itemsPerModule;
        percent = Math.round(((state.modules[phase].currentIndex + 1) / total) * 100);
      } else if (phase === "results") {
        percent = 100;
      }
      fill.style.width = `${percent}%`;
      rail.setAttribute("aria-valuenow", String(percent));
    }
  }

  // --- timers ------------------------------------------------------------

  #stopTimers() {
    if (this.#timer) {
      const key = this.#moduleKey;
      const remaining = this.#timer.pause();
      if (key && this.#store.getState().modules[key]?.status === "active") {
        this.#store.setRemaining(key, Math.ceil(remaining), null);
      }
      this.#timer = null;
    }
    this.#breakTimer?.stop();
    this.#breakTimer = null;
  }

  #flashTimer() {
    const display = byId("timer-display");
    if (!display) return;
    display.classList.add("is-warning");
    clearTimeout(this.#flashHandle);
    this.#flashHandle = setTimeout(() => display.classList.remove("is-warning"), 1200);
  }

  #armModuleTimer(key) {
    const sectionId = key.startsWith("rw") ? "rw" : "math";
    const module = this.#store.getState().modules[key];
    const now = Date.now();
    if (Number.isFinite(module.deadline) && module.deadline <= now) {
      this.#store.setRemaining(key, 0, module.deadline);
      this.announce("Time is up. Submitting this module.");
      this.#doSubmit({ expired: true });
      return;
    }

    this.#moduleKey = key;
    const timer = new Timer({
      durationSeconds: sectionConfig(sectionId).moduleSeconds,
      onTick: ({ remaining, text }) => {
        const display = byId("timer-display");
        if (display) display.textContent = text;
        this.#store.setRemaining(key, Math.ceil(remaining), timer.deadline);
      },
      onWarn: (threshold) => {
        this.#flashTimer();
        this.announce(threshold === 300
          ? "Five minutes remaining in this module."
          : "One minute remaining in this module.");
      },
      onExpire: () => {
        this.announce("Time is up. Submitting this module.");
        this.#doSubmit({ expired: true });
      },
    });
    this.#timer = timer;
    timer.resume({ remaining: module.remaining, deadline: module.deadline });
    const display = byId("timer-display");
    if (display) display.textContent = formatClock(timer.remaining);
    if (timer.remaining <= 0) timer._tickForTest();
  }

  #armBreakTimer() {
    const state = this.#store.getState();
    const now = Date.now();
    if (Number.isFinite(state.breakDeadline) && state.breakDeadline <= now) {
      this.announce("Break time has ended.");
      this.endBreak();
      return;
    }
    const timer = new Timer({
      durationSeconds: BREAK_SECONDS,
      onTick: ({ remaining, text }) => {
        const clock = byId("break-clock");
        if (clock) clock.textContent = text;
        this.#store.setBreakRemaining(Math.ceil(remaining), timer.deadline);
      },
      onExpire: () => {
        this.announce("Break time has ended.");
        this.endBreak();
      },
    });
    this.#breakTimer = timer;
    timer.resume({ remaining: state.breakRemaining, deadline: state.breakDeadline });
    const clock = byId("break-clock");
    if (clock) clock.textContent = formatClock(timer.remaining);
    if (timer.remaining <= 0) timer._tickForTest();
  }

  // --- submission and dialogs -------------------------------------------

  #doSubmit({ expired = false } = {}) {
    const key = this.#store.activeModuleKey();
    if (!key) return;
    this.#timer?.stop();
    this.#timer = null;
    const result = this.#store.submitModule(key);
    if (!result) return;
    if (byId("submit-dialog")?.open) byId("submit-dialog").close();
    this.#phase = null;
    this.announce(expired
      ? "Time expired. Your module was submitted automatically."
      : "Module submitted. You cannot return to it.");
    this.renderPhase();
    if (this.#store.getState().phase === "results") {
      this.#deps.onFinish?.(this.#store.getState());
    }
  }

  #openDialog(id, openerId) {
    const dialog = byId(id);
    if (!dialog || typeof dialog.showModal !== "function") return;
    this.#dialogOpener = openerId || null;
    dialog.showModal();
    dialog.querySelector("button, input, select")?.focus();
  }

  #closeDialog(id, openerId) {
    const dialog = byId(id);
    if (!dialog?.open) return;
    this.#dialogOpener = openerId || null;
    dialog.close();
  }

  #closeTopmost() {
    const dialog = document.querySelector("dialog[open]");
    if (dialog) {
      dialog.close();
      return true;
    }
    for (const loader of [this.#deps.desmos, this.#deps.scratchpad, this.#deps.navigator]) {
      if (loader?.isOpen) {
        loader.close();
        return true;
      }
    }
    const teacher = byId("teacher-panel");
    if (teacher && !teacher.hidden) {
      teacher.hidden = true;
      byId("teacher-toggle")?.focus();
      return true;
    }
    return false;
  }

  #closeOverlays() {
    this.#deps.navigator?.close();
    this.#deps.scratchpad?.close();
    this.#deps.desmos?.close();
    const teacher = byId("teacher-panel");
    if (teacher) teacher.hidden = true;
  }

  // --- wiring ------------------------------------------------------------

  #wireTools() {
    byId("begin-button")?.addEventListener("click", () => {
      this.#store.begin();
      this.announce("Reading and Writing Module 1 started. You have 32 minutes.");
      this.renderPhase();
    });
    byId("routing-continue")?.addEventListener("click", () => this.advanceFromRouting());
    byId("break-skip")?.addEventListener("click", () => this.endBreak());
    byId("flag-button")?.addEventListener("click", () => this.#toggleFlag());
    byId("prev-button")?.addEventListener("click", () => this.prev());
    byId("next-button")?.addEventListener("click", () => this.next());
    byId("submit-button")?.addEventListener("click", () => this.submitCurrentModule());
    byId("new-attempt-button")?.addEventListener("click", () => this.#openDialog("reset-dialog", "new-attempt-button"));

    byId("navigator-toggle")?.addEventListener("click", () => {
      this.#deps.navigator?.toggle();
      this.announce(this.#deps.navigator?.isOpen ? "Question navigator opened." : "Question navigator closed.");
    });
    byId("scratchpad-toggle")?.addEventListener("click", () => {
      this.#deps.scratchpad?.toggle();
      this.announce(this.#deps.scratchpad?.isOpen ? "Scratchpad opened." : "Scratchpad closed.");
    });
    byId("scratchpad-close")?.addEventListener("click", () => this.#deps.scratchpad?.close());
    byId("scratchpad-undo")?.addEventListener("click", () => this.#deps.scratchpad?.undo());
    byId("scratchpad-clear")?.addEventListener("click", () => this.#deps.scratchpad?.clear());
    byId("desmos-toggle")?.addEventListener("click", () => {
      this.#deps.desmos?.toggle();
      this.announce(this.#deps.desmos?.isOpen ? "Calculator opened." : "Calculator closed.");
    });
    byId("desmos-close")?.addEventListener("click", () => this.#deps.desmos?.close());

    byId("timer-toggle")?.addEventListener("click", (event) => {
      const display = byId("timer-display");
      if (!display) return;
      const hidden = !display.hidden;
      display.hidden = hidden;
      event.currentTarget.setAttribute("aria-pressed", String(hidden));
      this.announce(hidden ? "Clock hidden." : "Clock shown.");
    });
    byId("timer-hide")?.addEventListener("click", () => {
      const display = byId("timer-display");
      if (display) display.hidden = true;
      this.announce("Clock hidden.");
    });
    byId("projector-toggle")?.addEventListener("click", (event) => {
      const on = document.body.classList.toggle("projector-mode");
      event.currentTarget.setAttribute("aria-pressed", String(on));
      this.announce(on ? "Projector mode on." : "Projector mode off.");
    });
    byId("teacher-toggle")?.addEventListener("click", (event) => {
      const panel = byId("teacher-panel");
      if (!panel) return;
      panel.hidden = !panel.hidden;
      event.currentTarget.setAttribute("aria-expanded", String(!panel.hidden));
      event.currentTarget.setAttribute("aria-pressed", String(!panel.hidden));
      if (!panel.hidden) this.#renderTeacherPanel();
      this.announce(panel.hidden ? "Teacher panel closed." : "Teacher panel opened.");
    });
    byId("teacher-close")?.addEventListener("click", () => {
      const panel = byId("teacher-panel");
      if (panel) panel.hidden = true;
      byId("teacher-toggle")?.setAttribute("aria-expanded", "false");
      byId("teacher-toggle")?.setAttribute("aria-pressed", "false");
      byId("teacher-toggle")?.focus();
    });
    byId("reference-toggle")?.addEventListener("click", () => this.#openDialog("reference-dialog", "reference-toggle"));
    byId("shortcut-toggle")?.addEventListener("click", () => this.#openDialog("shortcut-dialog", "shortcut-toggle"));
    byId("print-toggle")?.addEventListener("click", () => this.#openDialog("print-dialog", "print-toggle"));
    byId("print-cancel")?.addEventListener("click", () => this.#closeDialog("print-dialog", "print-toggle"));
    byId("print-confirm")?.addEventListener("click", () => {
      this.#closeDialog("print-dialog", "print-toggle");
      this.#deps.onPrint?.();
    });
  }
}
