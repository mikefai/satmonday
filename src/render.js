import { validateBlocks } from "./blocks.js";

export const STUDENT_HIDDEN_KEYS = Object.freeze(["answer", "teaching", "irt"]);

// The single sanctioned path from a bank record to the DOM. Any new field that
// must not reach a student goes in STUDENT_HIDDEN_KEYS, not in a call-site filter.
export function studentProjection(question) {
  if (!question || typeof question !== "object") {
    throw new TypeError("studentProjection requires a bank question object");
  }
  const projection = { ...question };
  for (const key of STUDENT_HIDDEN_KEYS) delete projection[key];
  return projection;
}

export class MathRenderer {
  #onWarning;
  lastFailure = null;

  constructor({ onWarning } = {}) {
    if (onWarning !== undefined && typeof onWarning !== "function") {
      throw new TypeError("MathRenderer onWarning must be a function");
    }
    this.#onWarning = onWarning;
  }

  warn(message) {
    if (this.#onWarning) this.#onWarning(message);
  }

  renderRoot(root) {
    if (!root || typeof root.querySelectorAll !== "function") {
      throw new TypeError("MathRenderer.renderRoot requires a DOM root element");
    }
    const spans = root.querySelectorAll("[data-tex]");
    if (spans.length === 0) return;
    const katex = globalThis.katex;
    if (!katex || typeof katex.render !== "function") {
      this.lastFailure = new Error("KaTeX 0.16.11 did not load from jsDelivr; showing raw TeX source.");
      for (const span of spans) markFailed(span, this.lastFailure.message);
      this.warn(this.lastFailure.message);
      return;
    }
    let warned = false;
    for (const span of spans) {
      const tex = span.getAttribute("data-tex");
      try {
        katex.render(tex, span, {
          throwOnError: false,
          displayMode: span.getAttribute("data-display") === "true",
        });
      } catch (error) {
        this.lastFailure = error instanceof Error ? error : new Error(String(error));
        markFailed(span, this.lastFailure.message);
        if (!warned) {
          warned = true;
          this.warn(`Formula failed to render: ${this.lastFailure.message}`);
        }
      }
    }
  }
}

function markFailed(span, message) {
  span.textContent = span.getAttribute("data-tex");
  span.classList.add("math-error");
  span.title = message;
}

function rawBlockText(block) {
  if (!block || typeof block !== "object") return "";
  if (block.kind === "text" || block.kind === "tex") return String(block.value ?? "");
  if (block.kind === "notes") {
    return (Array.isArray(block.value) ? block.value : []).map(String).join(" ");
  }
  const t = block.value && typeof block.value === "object" ? block.value : {};
  const parts = [];
  if (t.caption) parts.push(String(t.caption));
  if (Array.isArray(t.head)) parts.push(t.head.map(String).join(" "));
  if (Array.isArray(t.rows)) {
    for (const row of t.rows) parts.push((Array.isArray(row) ? row : []).map(String).join(" "));
  }
  return parts.join(" ");
}

function buildBlock(block, inline) {
  if (block.kind === "text") {
    const element = document.createElement(inline ? "span" : "p");
    element.className = "block-text";
    element.textContent = block.value;
    return element;
  }
  if (block.kind === "tex") {
    const element = document.createElement(inline ? "span" : "p");
    element.className = inline ? "block-math-inline" : "block-math";
    element.setAttribute("data-tex", block.value);
    element.setAttribute("data-display", inline ? "false" : "true");
    return element;
  }
  if (block.kind === "notes") {
    const list = document.createElement("ul");
    list.className = "research-notes";
    for (const row of block.value) {
      const item = document.createElement("li");
      item.textContent = row;
      list.appendChild(item);
    }
    return list;
  }
  const t = block.value;
  const tableElement = document.createElement("table");
  tableElement.className = "data-table";
  if (t.caption !== undefined) {
    const caption = document.createElement("caption");
    caption.textContent = t.caption;
    tableElement.appendChild(caption);
  }
  const thead = document.createElement("thead");
  const headRow = document.createElement("tr");
  for (const cell of t.head) {
    const th = document.createElement("th");
    th.scope = "col";
    th.textContent = cell;
    headRow.appendChild(th);
  }
  thead.appendChild(headRow);
  const tbody = document.createElement("tbody");
  for (const row of t.rows) {
    const tr = document.createElement("tr");
    row.forEach((cell, index) => {
      const el = document.createElement(index === 0 ? "th" : "td");
      if (index === 0) el.scope = "row";
      el.textContent = cell;
      tr.appendChild(el);
    });
    tbody.appendChild(tr);
  }
  tableElement.appendChild(thead);
  tableElement.appendChild(tbody);
  return tableElement;
}

export function renderBlocks(blocks, container, renderer, options = {}) {
  if (!container || typeof container.appendChild !== "function") {
    throw new TypeError("renderBlocks requires a DOM container element");
  }
  if (!(renderer instanceof MathRenderer)) {
    throw new TypeError("renderBlocks requires a MathRenderer");
  }
  const errors = validateBlocks(blocks);
  container.replaceChildren();
  if (errors.length > 0) {
    renderer.warn(errors.join("\n"));
    for (const block of Array.isArray(blocks) ? blocks : []) {
      const fallback = document.createElement("p");
      fallback.className = "block-text";
      fallback.textContent = rawBlockText(block);
      container.appendChild(fallback);
    }
    return;
  }
  const inline = options.inline === true;
  for (const block of blocks) container.appendChild(buildBlock(block, inline));
  renderer.renderRoot(container);
}

export function renderFigure(diagram, container) {
  if (!diagram) return null;
  const figure = document.createElement("figure");
  figure.className = "question-figure";
  const graphic = document.createElement("div");
  graphic.className = "figure-graphic";
  // The SVG string comes from a validated, frozen, first-party bank file. It is
  // inserted as markup because it must render as an image; the bank validator
  // (tools/validate.mjs) is what guarantees it contains no script and no
  // answer-bearing label. Never route untrusted input through this path.
  graphic.innerHTML = diagram.svg;
  figure.appendChild(graphic);
  if (diagram.caption) {
    const caption = document.createElement("figcaption");
    caption.textContent = diagram.caption;
    figure.appendChild(caption);
  }
  container.appendChild(figure);
  return figure;
}

const SMALL_WORDS = new Set(["and", "of", "in"]);

function humanize(name) {
  return String(name)
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .split(" ")
    .map((word, index) => (index > 0 && SMALL_WORDS.has(word.toLowerCase()) ? word.toLowerCase() : word))
    .join(" ");
}

export function renderQuestionShell(question, stage, renderer, state) {
  if (!question || typeof question !== "object") {
    throw new TypeError("renderQuestionShell requires a projected question");
  }
  if (!stage || typeof stage.appendChild !== "function") {
    throw new TypeError("renderQuestionShell requires a stage element");
  }
  if (!(renderer instanceof MathRenderer)) {
    throw new TypeError("renderQuestionShell requires a MathRenderer");
  }
  // Module size and flag/answer status are attempt state, which the bank
  // projection deliberately does not carry, so the caller must pass them.
  if (!state || typeof state !== "object") {
    throw new TypeError("renderQuestionShell requires state { total, flagged, answered } from the module");
  }
  const { total, flagged, answered } = state;
  if (!Number.isInteger(total) || total < 1) {
    throw new TypeError("renderQuestionShell state.total must be a positive integer");
  }
  if (typeof flagged !== "boolean" || typeof answered !== "boolean") {
    throw new TypeError("renderQuestionShell state.flagged and state.answered must be booleans");
  }
  if (!Number.isInteger(question.number) || question.number < 1) {
    throw new TypeError("renderQuestionShell requires a positive integer question.number");
  }
  if (typeof question.domain !== "string" || typeof question.skill !== "string") {
    throw new TypeError("renderQuestionShell requires string question.domain and question.skill");
  }

  stage.replaceChildren();

  const number = document.createElement("p");
  number.id = "question-number";
  number.textContent = `Question ${question.number} of ${total}`;

  const domain = document.createElement("p");
  domain.id = "question-domain";
  domain.textContent = humanize(question.domain);

  const topics = document.createElement("p");
  topics.id = "question-topics";
  topics.textContent = humanize(question.skill);

  const status = document.createElement("p");
  status.id = "question-status";
  status.textContent = flagged ? "Flagged" : answered ? "Answered" : "Unanswered";

  const content = document.createElement("div");
  content.id = "question-content";

  stage.append(number, domain, topics, status, content);

  renderBlocks(question.blocks, content, renderer);
  renderFigure(question.diagram, content);
  emphasizePivotWords(content);
}

export function emphasizePivotWords(container) {
  if (!container || typeof container.querySelectorAll !== "function") {
    throw new TypeError("emphasizePivotWords requires a DOM container element");
  }
  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
  const targets = [];
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const parent = node.parentElement;
    if (!parent || parent.closest(".katex, .math-error, script, style, .pivot-word")) continue;
    const data = node.data;
    let start = -1;
    let length = 0;
    const atEnd = /\b(not|except|least)\b[\s.!?,;:)\]"']*$/i.exec(data);
    if (atEnd) {
      start = data.length - atEnd[0].length;
      length = atEnd[1].length;
    } else {
      const atStart = /^\s*(not|except|least)\b/i.exec(data);
      if (atStart) {
        start = atStart[0].length - atStart[1].length;
        length = atStart[1].length;
      }
    }
    if (start >= 0) targets.push({ node, start, length });
  }
  for (const { node, start, length } of targets) {
    const word = node.splitText(start);
    word.splitText(length);
    const strong = document.createElement("strong");
    strong.className = "pivot-word";
    word.replaceWith(strong);
    strong.appendChild(word);
  }
}
