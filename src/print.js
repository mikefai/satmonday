import { bankFor } from "./bank-resolve.js";
import { sectionConfig } from "./config.js";
import { renderBlocks, renderFigure, studentProjection, domainLabel, skillLabel } from "./render.js";

export const PRINT_MODES = Object.freeze(["student", "teacher", "key"]);
const ALL_MODULE_KEYS = Object.freeze(["rw-m1", "rw-m2", "math-m1", "math-m2"]);

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = String(text);
  return node;
}

function labelFor(moduleKey) {
  const [sectionId, moduleNumber] = moduleKey.split("-");
  const name = sectionConfig(sectionId).name;
  return `${name} — Module ${moduleNumber === "m1" ? "1" : "2"}`;
}

export class PrintBuilder {
  #renderer;
  #root;
  #banks;

  constructor({ renderer, banks } = {}) {
    if (!renderer || typeof renderer.renderRoot !== "function") {
      throw new TypeError("PrintBuilder requires a MathRenderer");
    }
    this.#renderer = renderer;
    this.#banks = banks;
    this.#root = document.getElementById("print-root");
  }

  #resolveBank(moduleKey, routes) {
    const sectionId = moduleKey.startsWith("rw") ? "rw" : "math";
    if (!moduleKey.endsWith("-m2")) return bankFor(this.#banks, sectionId, "m1");
    const tier = routes?.[sectionId];
    return bankFor(this.#banks, sectionId, tier === "easy" ? "easy" : "hard");
  }

  #notTaken(moduleKey, routes) {
    if (!moduleKey.endsWith("-m2")) return false;
    const sectionId = moduleKey.startsWith("rw") ? "rw" : "math";
    return routes?.[sectionId] !== "easy" && routes?.[sectionId] !== "hard";
  }

  build({ mode = "student", moduleKeys = ALL_MODULE_KEYS, routes = {} } = {}) {
    const printMode = PRINT_MODES.includes(mode) ? mode : "student";
    const keys = (Array.isArray(moduleKeys) && moduleKeys.length > 0 ? moduleKeys : ALL_MODULE_KEYS)
      .filter((key) => ALL_MODULE_KEYS.includes(key));
    const sheet = element("section", `print-sheet print-sheet-${printMode}`);

    if (printMode === "key") {
      // The key grid is a single landscape sheet. Module separators would
      // force four pages, so headers flow continuously here.
      for (const moduleKey of keys) {
        const bank = this.#resolveBank(moduleKey, routes);
        sheet.appendChild(this.#moduleHeader(moduleKey, printMode, this.#notTaken(moduleKey, routes)));
        sheet.appendChild(this.#keyGrid(moduleKey, bank));
      }
      this.#renderer.renderRoot(sheet);
      return sheet;
    }

    for (const [index, moduleKey] of keys.entries()) {
      const bank = this.#resolveBank(moduleKey, routes);
      if (index > 0) sheet.appendChild(element("div", "print-module-break"));
      sheet.appendChild(this.#moduleHeader(moduleKey, printMode, this.#notTaken(moduleKey, routes)));
      for (const question of bank) {
        sheet.appendChild(this.#question(question, printMode));
      }
    }
    this.#renderer.renderRoot(sheet);
    return sheet;
  }

  #moduleHeader(moduleKey, mode, routeNotTaken) {
    const header = element("header", "print-sheet-header");
    header.appendChild(element("h2", null, labelFor(moduleKey)));
    if (mode !== "student") header.appendChild(element("p", "teacher-stamp", "TEACHER COPY"));
    if (routeNotTaken) header.appendChild(element("p", "print-note", "Module 2 (harder tier) — route not taken"));
    if (mode === "student") {
      header.appendChild(element("p", "print-note", "Nonofficial practice material. Answer every question; you may write in this booklet."));
    }
    return header;
  }

  #question(rawQuestion, mode) {
    const question = mode === "student" ? studentProjection(rawQuestion) : rawQuestion;
    const item = element("article", "print-item");
    item.appendChild(element("p", "print-meta",
      `Question ${question.number} · ${domainLabel(question.domain)} · ${skillLabel(question.skill)}`));

    const stem = element("div", "print-stem");
    renderBlocks(question.blocks, stem, this.#renderer);
    item.appendChild(stem);
    renderFigure(question.diagram, item);

    if (question.type === "mcq") {
      const list = element("div", "print-choices");
      for (const choice of question.choices) {
        const row = element("div", "print-choice");
        const isKey = mode !== "student" && choice.id === question.answer.choiceId;
        row.appendChild(element("strong", null, `${choice.id}.`));
        const content = element("span", "choice-content");
        renderBlocks(choice.blocks, content, this.#renderer, { inline: true });
        row.appendChild(content);
        if (isKey) row.appendChild(element("strong", "print-key-mark", "KEY"));
        list.appendChild(row);
      }
      item.appendChild(list);
    } else {
      item.appendChild(element("p", "print-note", "Student-produced response — enter an exact value."));
      if (mode !== "student") item.appendChild(element("p", "print-key-mark", `Key: ${question.answer.canonical}`));
    }

    if (mode === "student") item.appendChild(element("div", "print-answer-space"));
    if (mode === "teacher" && rawQuestion.teaching) {
      const ladder = element("div", "print-teaching");
      const teaching = rawQuestion.teaching;
      for (const field of ["hook", "approach", "shortcut", "trap"]) {
        if (teaching[field]) ladder.appendChild(element("p", null, `${field}: ${teaching[field]}`));
      }
      if (Array.isArray(teaching.rigorous)) {
        const rigorous = element("div", "print-rigorous");
        renderBlocks(teaching.rigorous, rigorous, this.#renderer);
        ladder.appendChild(rigorous);
      }
      item.appendChild(ladder);
    }
    return item;
  }

  #keyGrid(moduleKey, bank) {
    const grid = element("div", "print-key");
    for (const question of bank) {
      const row = element("div", "print-item print-key-row");
      row.appendChild(element("span", "print-key-number", `${question.number}.`));
      if (question.type === "mcq") {
        for (const id of ["A", "B", "C", "D"]) {
          const bubble = element("span", "print-bubble", id);
          if (id === question.answer.choiceId) bubble.classList.add("is-key");
          row.appendChild(bubble);
        }
      } else {
        row.appendChild(element("span", "print-spr-box", question.answer.canonical));
      }
      grid.appendChild(row);
    }
    return grid;
  }

  openPrintPreview(element) {
    if (!this.#root || !element) return;
    const previous = Array.from(this.#root.childNodes);
    this.#root.replaceChildren(element);
    this.#root.setAttribute("aria-hidden", "false");
    document.body.classList.add("printing");
    try {
      globalThis.print?.();
    } finally {
      document.body.classList.remove("printing");
      this.#root.replaceChildren(...previous);
      this.#root.setAttribute("aria-hidden", "true");
    }
  }
}
