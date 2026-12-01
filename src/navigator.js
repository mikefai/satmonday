// Question navigator panel. It never reads a raw bank record: the caller
// passes projected questions plus derived attempt state.
export class Navigator {
  #root;
  #grid;
  #summary;
  #heading;
  #toggle;
  #onSelect;

  constructor({ root, onSelect } = {}) {
    if (!root || typeof root.querySelector !== "function") {
      throw new TypeError("Navigator requires a DOM root element");
    }
    if (typeof onSelect !== "function") {
      throw new TypeError("Navigator requires an onSelect callback");
    }
    this.#root = root;
    this.#grid = root.querySelector("#question-nav");
    this.#summary = root.querySelector("#navigator-summary");
    this.#heading = root.querySelector("#navigator-heading");
    this.#toggle = document.getElementById("navigator-toggle");
    this.#onSelect = onSelect;
    if (!this.#grid) throw new Error("Navigator root is missing #question-nav");

    root.querySelector("#navigator-close")?.addEventListener("click", () => this.close());
  }

  get isOpen() {
    return !this.#root.hidden;
  }

  open() {
    this.#root.hidden = false;
    document.body.classList.add("navigator-open");
    this.#toggle?.setAttribute("aria-expanded", "true");
    this.#toggle?.setAttribute("aria-pressed", "true");
    this.#toggle?.setAttribute("aria-label", "Close the question navigator");
    this.#root.querySelector("#navigator-close")?.focus();
  }

  close() {
    if (this.#root.hidden) return;
    this.#root.hidden = true;
    document.body.classList.remove("navigator-open");
    this.#toggle?.setAttribute("aria-expanded", "false");
    this.#toggle?.setAttribute("aria-pressed", "false");
    this.#toggle?.setAttribute("aria-label", "Open the questions navigator");
    this.#toggle?.focus();
  }

  toggle() {
    if (this.isOpen) this.close();
    else this.open();
  }

  setHeading(text) {
    if (this.#heading) this.#heading.textContent = String(text);
  }

  sync({ questions, moduleState, currentIndex } = {}) {
    const bank = Array.isArray(questions) ? questions : [];
    const flags = moduleState?.flags && typeof moduleState.flags === "object" ? moduleState.flags : {};
    const answers = moduleState?.answers && typeof moduleState.answers === "object" ? moduleState.answers : {};
    const index = Number.isInteger(currentIndex) ? currentIndex : 0;
    const buttons = [];

    bank.forEach((question, position) => {
      const answered = Object.hasOwn(answers, question.id) && String(answers[question.id] ?? "") !== "";
      const flagged = Boolean(flags[question.id]);
      const status = flagged ? "flagged" : answered ? "answered" : "unanswered";
      const button = document.createElement("button");
      button.type = "button";
      button.className = "question-cell";
      if (answered) button.classList.add("is-answered");
      if (flagged) button.classList.add("is-flagged");
      if (position === index) button.classList.add("is-current");
      button.dataset.index = String(position);
      button.setAttribute("aria-label", `Question ${question.number}, ${status}`);
      if (position === index) button.setAttribute("aria-current", "true");

      const glyphs = [];
      if (answered) glyphs.push("✓");
      if (flagged) glyphs.push("⚑");
      if (glyphs.length > 0) {
        const glyph = document.createElement("span");
        glyph.className = "nav-glyph";
        glyph.setAttribute("aria-hidden", "true");
        glyph.textContent = glyphs.join(" ");
        button.appendChild(glyph);
      }
      const number = document.createElement("span");
      number.className = "nav-number";
      number.textContent = String(question.number);
      button.appendChild(number);
      button.addEventListener("click", () => this.#onSelect(position));
      buttons.push(button);
    });

    this.#grid.replaceChildren(...buttons);

    const flaggedCount = bank.filter((question) => Boolean(flags[question.id])).length;
    const answeredCount = bank.filter(
      (question) => Object.hasOwn(answers, question.id) && String(answers[question.id] ?? "") !== "",
    ).length;
    const remaining = bank.length - answeredCount;
    if (this.#summary) {
      this.#summary.textContent = `${answeredCount} answered · ${flaggedCount} flagged · ${remaining} remaining`;
    }
  }
}
