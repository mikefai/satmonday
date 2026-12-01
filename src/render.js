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
  if (inline) {
    for (const block of blocks) container.appendChild(buildBlock(block, true));
  } else {
    renderProseRuns(blocks, container);
  }
  renderer.renderRoot(container);
}

// Adjacent text/tex blocks are one sentence split around inline math. Rendering
// each tex block as its own centered paragraph leaves giant holes in the stem,
// so flow them into a single paragraph and let KaTeX render inline.
function renderProseRuns(blocks, container) {
  let run = [];
  const flush = () => {
    if (run.length === 0) return;
    const paragraph = document.createElement("p");
    paragraph.className = "block-prose";
    run.forEach((block, index) => {
      if (index > 0) {
        const previous = run[index - 1];
        const needsSpace =
          !/\s$/.test(String(previous.value ?? "")) && !/^\s/.test(String(block.value ?? ""));
        if (needsSpace) paragraph.appendChild(document.createTextNode(" "));
      }
      const span = document.createElement("span");
      if (block.kind === "text") {
        span.className = "block-text-inline";
        span.textContent = block.value;
      } else {
        span.className = "block-math-inline";
        span.setAttribute("data-tex", block.value);
        span.setAttribute("data-display", "false");
      }
      paragraph.appendChild(span);
    });
    container.appendChild(paragraph);
    run = [];
  };

  for (const block of Array.isArray(blocks) ? blocks : []) {
    if (block && (block.kind === "text" || block.kind === "tex")) {
      run.push(block);
    } else {
      flush();
      if (block) container.appendChild(buildBlock(block, false));
    }
  }
  flush();
}

const SVG_NS = "http://www.w3.org/2000/svg";
const SAFE_URL_SCHEMES = new Set(["http", "https"]);
const URL_SCHEME = /^[a-z][a-z0-9+.-]*:/;

export const FIGURE_BLOCKED_ELEMENTS = Object.freeze([
  "script",
  "foreignobject",
  "style",
  "handler",
  "listener",
  "discard",
  "animate",
  "animatetransform",
  "animatemotion",
  "animatecolor",
  "set",
]);

export function isUnsafeFigureUrl(value) {
  // Browsers drop tabs, newlines and control characters before resolving a URL,
  // so "java\tscript:" and "\u0001javascript:" both reach the JS engine. Only the
  // normalized form can be compared, and only http(s) is a figure's business.
  const normalized = String(value ?? "").replace(/[\s\u0000-\u001f\u007f-\u009f]/g, "").toLowerCase();
  const scheme = URL_SCHEME.exec(normalized);
  if (!scheme) return false;
  return !SAFE_URL_SCHEMES.has(scheme[0].slice(0, -1));
}

// renderFigure(diagram, container) has no renderer argument and seven call sites
// that cannot grow one, so a figure that fails to render reports through this
// module-level sink instead of failing silently. renderQuestionShell forwards the
// same messages to its MathRenderer, which is the path the app's live region hears.
export const figureWarnings = {
  lastFailure: null,
  onWarning: null,
};

function dispatchFigureWarning(message, error, renderer) {
  if (error) figureWarnings.lastFailure = error;
  if (renderer) {
    if (error) renderer.lastFailure = error;
    renderer.warn(message);
    return;
  }
  if (typeof figureWarnings.onWarning === "function") figureWarnings.onWarning(message);
}

function failFigure(message, renderer) {
  const error = new Error(message);
  dispatchFigureWarning(message, error, renderer);
  return null;
}

function stripFigureAttributes(element, note) {
  for (const attribute of Array.from(element.attributes)) {
    const qualified = attribute.name.toLowerCase();
    const local = (attribute.localName || attribute.name).toLowerCase();
    if (qualified.startsWith("on") || local.startsWith("on")) {
      note(`${attribute.name} event-handler attribute`);
      element.removeAttribute(attribute.name);
    } else if (local === "style") {
      note("style attribute");
      element.removeAttribute(attribute.name);
    } else if (local === "href" && isUnsafeFigureUrl(attribute.value)) {
      note(`${attribute.name} pointing at a script or data URL`);
      element.removeAttribute(attribute.name);
    }
  }
}

function sanitizeFigureSvg(source) {
  if (typeof DOMParser !== "function") {
    return { failure: "figure SVG cannot be sanitized without DOMParser" };
  }
  const parsed = new DOMParser().parseFromString(source, "image/svg+xml");
  const parseError =
    !parsed ||
    parsed.getElementsByTagName("parsererror").length > 0 ||
    (parsed.documentElement && parsed.documentElement.localName === "parsererror");
  if (parseError) return { failure: "figure SVG did not parse as well-formed XML" };
  // An internal DTD subset turns the figure into an entity-expansion denial of
  // service inside the page holding the student's localStorage state.
  if (parsed.doctype) return { failure: "figure SVG declares a document type" };
  const root = parsed.documentElement;
  if (!root || root.namespaceURI !== SVG_NS || root.localName !== "svg") {
    return { failure: "figure markup is not a single <svg> root element" };
  }
  const removed = [];
  const seen = new Set();
  const note = (label) => {
    if (seen.has(label)) return;
    seen.add(label);
    removed.push(label);
  };
  const stack = [root];
  while (stack.length > 0) {
    for (const child of Array.from(stack.pop().childNodes)) {
      if (child.nodeType === 7) {
        note("processing instruction");
        child.remove();
        continue;
      }
      if (child.nodeType !== 1) continue;
      if (child.namespaceURI !== SVG_NS) {
        note(`<${child.localName}> outside the SVG namespace`);
        child.remove();
        continue;
      }
      if (FIGURE_BLOCKED_ELEMENTS.includes(child.localName.toLowerCase())) {
        note(`<${child.localName}>`);
        child.remove();
        continue;
      }
      stripFigureAttributes(child, note);
      stack.push(child);
    }
  }
  stripFigureAttributes(root, note);
  return { root, removed };
}

export function renderFigure(diagram, container) {
  return buildFigure(diagram, container, null);
}

function buildFigure(diagram, container, renderer) {
  if (!diagram) return null;
  if (!container || typeof container.appendChild !== "function") {
    throw new TypeError("renderFigure requires a DOM container element");
  }
  const source = typeof diagram === "object" ? diagram.svg : null;
  if (typeof source !== "string" || source.trim() === "") {
    return failFigure("figure has no diagram.svg markup string; nothing was rendered", renderer);
  }
  const sanitized = sanitizeFigureSvg(source);
  if (sanitized.failure) {
    return failFigure(`${sanitized.failure}; the raw markup was not inserted`, renderer);
  }
  if (sanitized.removed.length > 0) {
    dispatchFigureWarning(
      `figure markup was sanitized before rendering; removed ${sanitized.removed.join(", ")}`,
      null,
      renderer,
    );
  }
  const figure = document.createElement("figure");
  figure.className = "question-figure";
  const graphic = document.createElement("div");
  graphic.className = "figure-graphic";
  graphic.appendChild(document.importNode(sanitized.root, true));
  figure.appendChild(graphic);
  if (diagram.caption) {
    const caption = document.createElement("figcaption");
    caption.textContent = diagram.caption;
    figure.appendChild(caption);
  }
  const svg = graphic.firstElementChild;
  const missing = [];
  if (!svg || svg.getAttribute("role") !== "img") missing.push('role="img"');
  for (const tag of ["title", "desc"]) {
    const present = Array.from(svg ? svg.children : []).some(
      (child) => child.namespaceURI === SVG_NS && child.localName === tag,
    );
    if (!present) missing.push(`<${tag}>`);
  }
  if (missing.length > 0) {
    dispatchFigureWarning(
      `figure is missing ${missing.join(" and ")} required by blueprint §8.4, so a screen reader cannot describe it`,
      null,
      renderer,
    );
  }
  container.appendChild(figure);
  return figure;
}

export const DOMAIN_LABELS = Object.freeze({
  CraftAndStructure: "Craft and Structure",
  InformationAndIdeas: "Information and Ideas",
  StandardEnglishConventions: "Standard English Conventions",
  ExpressionOfIdeas: "Expression of Ideas",
  Algebra: "Algebra",
  AdvancedMath: "Advanced Math",
  ProblemSolvingData: "Problem-Solving and Data Analysis",
  GeometryTrig: "Geometry and Trigonometry",
});

export const SKILL_LABELS = Object.freeze({
  WordsInContext: "Words in Context",
  TextStructurePurpose: "Text Structure and Purpose",
  CrossTextConnections: "Cross-Text Connections",
  CentralIdeas: "Central Ideas and Details",
  CommandEvidenceTextual: "Command of Evidence — Textual",
  CommandEvidenceQuantitative: "Command of Evidence — Quantitative",
  Inferences: "Inferences",
  RhetoricalSynthesis: "Rhetorical Synthesis",
  Transitions: "Transitions",
  Boundaries: "Boundaries",
  FormStructure: "Form and Structure",
  Punctuation: "Punctuation",
  LinearEqIneq: "Linear Equations and Inequalities",
  LinearTwoVarSystems: "Two-Variable Linear Systems",
  LinearFunctionStructure: "Linear Function Structure",
  WordToAlgebra: "Word-to-Algebra Translation",
  Quadratics: "Quadratics",
  PolynomialStructure: "Polynomial Structure",
  ExponentialRational: "Exponential and Rational Functions",
  ParameterPerturbation: "Parameter Perturbation",
  RatiosProportions: "Ratios, Proportions, and Percentages",
  StatisticsMarginError: "Statistics and Margin of Error",
  ProbabilityStudyDesign: "Probability and Study Design",
  CirclesCoordinate: "Circles and Coordinate Geometry",
  RightTriangleTrig: "Right-Triangle Trigonometry",
  VolumeArea: "Volume, Area, and Cross-Sections",
});

function displayLabel(labels, kind, key) {
  if (typeof key !== "string") {
    throw new TypeError(`${kind} label requires a string identifier, received ${typeof key}`);
  }
  if (!Object.hasOwn(labels, key)) {
    // No camel-case fallback. Splitting an unlisted identifier would print an
    // invented name like "Problem Solving Data" in the question header forever.
    throw new Error(`unknown ${kind} label "${key}"`);
  }
  return labels[key];
}

export function domainLabel(domain) {
  return displayLabel(DOMAIN_LABELS, "domain", domain);
}

export function skillLabel(skill) {
  return displayLabel(SKILL_LABELS, "skill", skill);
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

  const domainText = domainLabel(question.domain);
  const skillText = skillLabel(question.skill);

  stage.replaceChildren();

  const header = document.createElement("div");
  header.className = "question-header";

  const number = document.createElement("p");
  number.id = "question-number";
  number.className = "question-number";
  number.textContent = `Question ${question.number} of ${total}`;

  const context = document.createElement("div");
  context.className = "question-context";
  const domain = document.createElement("span");
  domain.id = "question-domain";
  domain.className = "question-domain";
  domain.textContent = domainText;
  const topics = document.createElement("span");
  topics.id = "question-topics";
  topics.className = "question-topics";
  topics.textContent = skillText;
  context.append(domain, topics);

  const status = document.createElement("p");
  status.id = "question-status";
  status.className = "status-badge";
  status.textContent = flagged ? "Flagged" : answered ? "Answered" : "Unanswered";
  if (flagged) status.classList.add("flagged");

  header.append(number, context, status);

  const content = document.createElement("div");
  content.id = "question-content";
  content.className = "question-content";

  stage.append(header, content);

  renderBlocks(question.blocks, content, renderer);
  buildFigure(question.diagram, content, renderer);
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

const CHOICE_IDS = Object.freeze(["A", "B", "C", "D"]);

function announceLive(message) {
  const region = document.getElementById("live-region");
  if (!region) return;
  region.textContent = "";
  // A fresh node guarantees the live region announces a repeated message.
  region.appendChild(document.createTextNode(message));
}

// Task 21: the only sanctioned renderer for the answer area. It reads
// question.type, question.id and question.choices — never question.answer.
// The fifth argument is optional so the four-argument plan interface stays
// valid; the exam controller passes its shared renderer in production.
export function renderAnswerArea(question, container, state, handlers, renderer = null) {
  if (!question || typeof question !== "object") {
    throw new TypeError("renderAnswerArea requires a question object");
  }
  if (!container || typeof container.replaceChildren !== "function") {
    throw new TypeError("renderAnswerArea requires a DOM container element");
  }
  if (!handlers || typeof handlers.onAnswer !== "function" || typeof handlers.onEliminate !== "function") {
    throw new TypeError("renderAnswerArea requires onAnswer and onEliminate handlers");
  }
  if (question.type !== "mcq" && question.type !== "spr") {
    throw new Error(`unsupported question type ${question.type}`);
  }

  const math = renderer instanceof MathRenderer
    ? renderer
    : new MathRenderer({ onWarning: announceLive });
  const response = typeof state?.response === "string" ? state.response : "";
  const eliminated = Array.isArray(state?.eliminated) ? state.eliminated : [];
  container.replaceChildren();

  if (question.type === "mcq") {
    const choices = Array.isArray(question.choices) ? question.choices.slice(0, 4) : [];
    const rows = new Map();
    const group = document.createElement("div");
    group.className = "mcq-choices";
    group.setAttribute("role", "radiogroup");
    group.setAttribute("aria-label", "Answer choices");

    for (const choice of choices) {
      if (!CHOICE_IDS.includes(choice.id)) continue;
      const isSelected = response === choice.id;
      const isEliminated = eliminated.includes(choice.id);

      const label = document.createElement("label");
      label.className = "choice-row";
      if (isSelected) label.classList.add("is-selected");
      if (isEliminated) label.classList.add("eliminated");
      label.dataset.choiceId = choice.id;

      const input = document.createElement("input");
      input.type = "radio";
      input.className = "choice-input";
      input.name = `answer-${question.id}`;
      input.value = choice.id;
      input.checked = isSelected;

      const letter = document.createElement("span");
      letter.className = "choice-letter";
      letter.setAttribute("aria-hidden", "true");
      letter.textContent = choice.id;

      const content = document.createElement("span");
      content.className = "choice-content";
      renderBlocks(choice.blocks, content, math, { inline: true });

      const button = document.createElement("button");
      button.type = "button";
      button.className = "eliminate-button";
      button.dataset.choiceId = choice.id;
      button.setAttribute("aria-pressed", String(isEliminated));
      button.setAttribute("aria-label", `${isEliminated ? "Restore" : "Eliminate"} choice ${choice.id}`);
      button.textContent = isEliminated ? "Restore" : "×";
      button.disabled = isSelected;
      button.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        if (isSelected) {
          announceLive("You cannot eliminate the selected choice. Choose another answer first.");
          return;
        }
        handlers.onEliminate(choice.id);
      });

      input.addEventListener("change", () => {
        if (input.checked) handlers.onAnswer(choice.id);
      });

      label.append(input, letter, content, button);
      group.appendChild(label);
      rows.set(choice.id, { label, input, button });
    }
    container.appendChild(group);

    // Real-key shortcuts. event.code is the only reliable source: Shift+1
    // reports key "!" and would silently die under a key-based handler.
    // Assigned rather than added: renderAnswerArea runs on every navigation,
    // so addEventListener here would stack duplicate handlers on the container.
    container.onkeydown = (event) => {
      if (!event.shiftKey || !/^Digit[1-4]$/.test(event.code)) return;
      const choiceId = CHOICE_IDS[Number(event.code.slice(-1)) - 1];
      const row = rows.get(choiceId);
      if (!row) return;
      event.preventDefault();
      event.stopPropagation();
      if (row.input.checked) {
        announceLive("You cannot eliminate the selected choice. Choose another answer first.");
        return;
      }
      handlers.onEliminate(choiceId);
    };
    return;
  }

  const wrapper = document.createElement("div");
  wrapper.className = "spr-answer";
  const label = document.createElement("label");
  label.className = "spr-label";
  label.htmlFor = `spr-${question.id}`;
  label.textContent = "Your answer";
  const input = document.createElement("input");
  input.id = `spr-${question.id}`;
  input.type = "text";
  input.inputMode = "decimal";
  input.autocomplete = "off";
  input.spellcheck = false;
  input.className = "spr-input";
  input.value = response;
  const help = document.createElement("p");
  help.className = "spr-help";
  help.textContent = "Enter an exact value. Fractions like 5/3 and mixed numbers like 1 2/3 are accepted. Decimals must be exact.";
  // The store already debounces writes by its save delay, so every keystroke
  // is safe to forward without a second timer in the view layer.
  input.addEventListener("input", () => handlers.onAnswer(input.value));
  wrapper.append(label, input, help);
  container.appendChild(wrapper);
  container.onkeydown = null;
}
