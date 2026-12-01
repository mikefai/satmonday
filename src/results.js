import { SCALE, SCORE_DISCLAIMER, EASY_PATH_CEILING, EASY_PATH_CEILING_BAND, sectionConfig } from "./config.js";
import { sectionScore, totalScore, itemContributions, scaledFromTheta } from "./scoring.js";
import { gradeQuestion } from "./grading.js";
import {
  renderBlocks,
  domainLabel,
  skillLabel,
  studentProjection,
} from "./render.js";
import { bankFor } from "./bank-resolve.js";

const SECTION_NAMES = Object.freeze({ rw: "Reading and Writing", math: "Math" });
const byId = (id) => document.getElementById(id);

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = String(text);
  return node;
}

export class ResultsView {
  #root;
  #renderer;
  #announce;
  #banks = null;
  #anchors = null;

  constructor({ root, renderer, announce } = {}) {
    if (!root || typeof root.querySelector !== "function") {
      throw new TypeError("ResultsView requires a DOM root element");
    }
    if (!renderer || typeof renderer.renderRoot !== "function") {
      throw new TypeError("ResultsView requires a MathRenderer");
    }
    this.#root = root;
    this.#renderer = renderer;
    this.#announce = typeof announce === "function" ? announce : () => {};
  }

  show({ state, banks, anchors } = {}) {
    if (state?.phase !== "results") {
      throw new Error("results are only available after the attempt is complete");
    }
    this.#banks = banks;
    this.#anchors = anchors ?? SCALE.thetaAnchors;
    const results = {};
    for (const sectionId of ["rw", "math"]) {
      const m1Bank = bankFor(this.#banks, sectionId, "m1");
      const tier = state.routes[sectionId];
      const m2Bank = bankFor(this.#banks, sectionId, tier === "hard" ? "hard" : "easy");
      results[sectionId] = sectionScore(
        sectionId,
        m1Bank,
        state.modules[`${sectionId}-m1`].answers,
        tier,
        m2Bank,
        state.modules[`${sectionId}-m2`].answers,
        { anchors: this.#anchors },
      );
    }

    byId("results-total").textContent = String(totalScore(results.rw, results.math));
    const disclaimer = byId("results-disclaimer");
    if (disclaimer) {
      disclaimer.textContent = SCORE_DISCLAIMER;
      disclaimer.setAttribute("data-disclaimer", "");
    }
    const welcomeDisclaimer = byId("welcome-disclaimer");
    if (welcomeDisclaimer) welcomeDisclaimer.textContent = SCORE_DISCLAIMER;

    this.renderScoreCard(byId("rw-score-row"), results.rw, "rw");
    this.renderScoreCard(byId("math-score-row"), results.math, "math");
    this.#renderConfidence(results);
    this.#renderRouteNotes(results);

    const contributions = {};
    for (const sectionId of ["rw", "math"]) {
      const m1Bank = bankFor(this.#banks, sectionId, "m1");
      const tier = state.routes[sectionId];
      const m2Bank = bankFor(this.#banks, sectionId, tier === "hard" ? "hard" : "easy");
      const answers = {
        ...state.modules[`${sectionId}-m1`].answers,
        ...state.modules[`${sectionId}-m2`].answers,
      };
      contributions[sectionId] = itemContributions(results[sectionId].theta, [...m1Bank, ...m2Bank], answers);
    }

    this.renderContributionChart(byId("contribution-chart"), contributions);
    this.renderInformationList(byId("information-list"), contributions, results);
    this.renderDomainBars(byId("domain-bars"), banks, state);
    this.renderReview(byId("review-list"), banks, state);
    this.#renderer.renderRoot(this.#root);
    this.#announce("Results are ready. Total score " + totalScore(results.rw, results.math) + ".");
  }

  renderScoreCard(container, result, sectionId) {
    if (!container) return;
    container.replaceChildren();
    const heading = element("h3", "score-section", SECTION_NAMES[sectionId]);
    const value = element("output", "score-value", String(result.scaled));
    value.setAttribute("data-score", "");
    value.setAttribute("aria-label", `${SECTION_NAMES[sectionId]} scaled score ${result.scaled}`);
    const disclaimer = element("span", "score-disclaimer", SCORE_DISCLAIMER);
    disclaimer.setAttribute("data-disclaimer", "");
    container.append(heading, value, disclaimer);
    if (result.capped) {
      container.appendChild(element("span", "capped-badge", "Route capped"));
    }
  }

  #renderConfidence(results) {
    const container = byId("score-confidence");
    if (!container) return;
    const parts = [];
    for (const sectionId of ["rw", "math"]) {
      const { theta, sd } = results[sectionId];
      const low = scaledFromTheta(sectionId, theta - 1.96 * sd, this.#anchors);
      const high = scaledFromTheta(sectionId, theta + 1.96 * sd, this.#anchors);
      parts.push(`${SECTION_NAMES[sectionId]} ${results[sectionId].scaled} ± ${Math.round(sd)} (95% band ${low}–${high})`);
    }
    container.textContent = parts.join(" · ");
  }

  #renderRouteNotes(results) {
    const container = byId("route-cost-note");
    if (!container) return;
    const lines = [];
    for (const sectionId of ["rw", "math"]) {
      const result = results[sectionId];
      if (result.tier === "easy" && result.capped) {
        lines.push(
          `Capped at ${result.ceiling} by your Module 2 route. Without the cap this performance scores ${result.rawScaled}. The route cost you ${result.costOfRoute} points.`,
        );
      } else if (result.tier === "easy") {
        lines.push(
          `You took the easier Module 2, which caps this section at ${result.ceiling}. Your score is below the cap, so the route cost you no points on this attempt.`,
        );
      } else {
        lines.push("You took the harder Module 2, which unlocks the full 800 scale.");
      }
    }
    container.replaceChildren(...lines.map((line) => element("p", "route-note", line)));
  }

  renderContributionChart(container, contributions) {
    if (!container) return;
    const groups = [];
    for (const sectionId of ["rw", "math"]) {
      const group = element("section", "contribution-group");
      group.appendChild(element("h4", null, SECTION_NAMES[sectionId]));
      const rows = contributions[sectionId].filter((entry) => entry.scored);
      const max = Math.max(1e-6, ...rows.map((entry) => Math.abs(entry.logits)));
      for (const entry of rows) {
        const row = element("div", "contribution-row");
        row.appendChild(element("span", "contribution-number", `Q${entry.number ?? entry.slot}`));
        const track = element("div", "contribution-track");
        const bar = element("div", `contribution-bar ${entry.logits >= 0 ? "positive" : "negative"}`);
        bar.style.width = `${Math.min(50, (Math.abs(entry.logits) / max) * 50)}%`;
        track.appendChild(bar);
        row.appendChild(track);
        const label = element("span", "contribution-label",
          `${entry.logits >= 0 ? "+" : "−"}${Math.abs(entry.logits).toFixed(2)} ${entry.difficulty} · ${entry.correct ? "correct" : "incorrect"}`);
        row.setAttribute("aria-label",
          `Question ${entry.number ?? entry.slot}, ${entry.difficulty}, ${entry.correct ? "correct" : "incorrect"}, moved your score estimate ${entry.logits >= 0 ? "+" : "−"}${Math.abs(entry.logits).toFixed(2)} logits`);
        row.append(label);
        group.appendChild(row);
      }
      groups.push(group);
    }
    const note = element("p", "score-note",
      "Two items in each module are unscored field-test items and are not shown.");
    container.replaceChildren(...groups, note);
  }

  renderInformationList(container, contributions, results) {
    if (!container) return;
    const groups = [];
    for (const sectionId of ["rw", "math"]) {
      const group = element("section", "information-group");
      group.appendChild(element("h4", null, SECTION_NAMES[sectionId]));
      const sorted = contributions[sectionId]
        .filter((entry) => entry.scored)
        .slice()
        .sort((a, b) => b.information - a.information);
      sorted.forEach((entry, index) => {
        const row = element("div", "information-row");
        row.appendChild(element("span", null, `Q${entry.number ?? entry.slot}`));
        const track = element("div", "bar-track");
        const fill = element("div", "bar-fill");
        const max = sorted[0]?.information || 1;
        fill.style.width = `${Math.max(2, (entry.information / max) * 100)}%`;
        track.appendChild(fill);
        row.appendChild(track);
        const annotation = index === 0
          ? "this item measured you most precisely"
          : index === sorted.length - 1
            ? "this item told the test almost nothing about you"
            : `${entry.information.toFixed(2)} bits`;
        row.appendChild(element("span", null, annotation));
        group.appendChild(row);
      });
      groups.push(group);
    }
    container.replaceChildren(...groups);
  }

  renderDomainBars(container, banks, state) {
    if (!container) return;
    const buckets = new Map();
    for (const sectionId of ["rw", "math"]) {
      const tier = state.routes[sectionId];
      const banksToScan = [
        bankFor(this.#banks, sectionId, "m1"),
        bankFor(this.#banks, sectionId, tier === "hard" ? "hard" : "easy"),
      ];
      for (const bank of banksToScan) {
        for (const question of bank) {
          if (question.scored === false) continue;
          const key = `${sectionId}:${question.domain}`;
          if (!buckets.has(key)) buckets.set(key, { sectionId, domain: question.domain, correct: 0, total: 0 });
          const bucket = buckets.get(key);
          bucket.total += 1;
          const moduleKey = bank === banksToScan[0] ? `${sectionId}-m1` : `${sectionId}-m2`;
          if (gradeQuestion(question, state.modules[moduleKey].answers[question.id])) bucket.correct += 1;
        }
      }
    }
    const rows = [...buckets.values()].map((bucket) => {
      const row = element("div", "domain-row");
      row.setAttribute("data-domain", bucket.domain);
      row.appendChild(element("span", null,
        `${SECTION_NAMES[bucket.sectionId]} · ${domainLabel(bucket.domain)} — ${bucket.correct}/${bucket.total} (${Math.round((bucket.correct / bucket.total) * 100)}%)`));
      const track = element("div", "bar-track");
      const fill = element("div", "bar-fill");
      fill.style.width = `${(bucket.correct / bucket.total) * 100}%`;
      track.appendChild(fill);
      row.appendChild(track);
      return row;
    });
    container.replaceChildren(...rows);
  }

  renderReview(container, banks, state) {
    if (!container) return;
    const items = [];
    for (const sectionId of ["rw", "math"]) {
      const tier = state.routes[sectionId];
      const banksToScan = [
        bankFor(this.#banks, sectionId, "m1"),
        bankFor(this.#banks, sectionId, tier === "hard" ? "hard" : "easy"),
      ];
      banksToScan.forEach((bank, bankIndex) => {
        const moduleKey = bankIndex === 0 ? `${sectionId}-m1` : `${sectionId}-m2`;
        for (const question of bank) {
          if (question.scored === false) continue;
          const response = state.modules[moduleKey].answers[question.id] ?? "";
          const correct = gradeQuestion(question, response);
          items.push(this.#renderReviewItem(question, response, correct));
        }
      });
    }
    container.replaceChildren(...items);
  }

  #renderReviewItem(question, response, correct) {
    const item = element("article", `review-item ${correct ? "is-correct" : "is-incorrect"}`);
    item.appendChild(element("p", "review-status", `${correct ? "Correct" : "Incorrect"} — ${response || "no response"}`));
    item.appendChild(element("p", "review-meta",
      `Question ${question.number} · ${domainLabel(question.domain)} · ${skillLabel(question.skill)} · ${question.difficulty}`));

    const stem = element("div", "review-stem");
    renderBlocks(studentProjection(question).blocks, stem, this.#renderer);
    item.appendChild(stem);

    if (question.type === "mcq") {
      const list = element("ul", "review-choices");
      for (const choice of question.choices) {
        const row = element("li", choice.id === question.answer.choiceId ? "is-key" : null);
        const content = element("span", "choice-content");
        renderBlocks(choice.blocks, content, this.#renderer, { inline: true });
        row.append(element("strong", null, `${choice.id}${choice.id === question.answer.choiceId ? " (key)" : ""} · `), content);
        list.appendChild(row);
      }
      item.appendChild(list);
    } else {
      item.appendChild(element("p", "review-key", `Key: ${question.answer.canonical}`));
    }

    const teaching = question.teaching || {};
    const ladder = element("div", "teaching-ladder");
    ladder.appendChild(element("h4", null, "Teaching ladder"));
    for (const field of ["hook", "approach", "shortcut", "trap"]) {
      if (teaching[field]) ladder.appendChild(element("p", `teaching-${field}`, teaching[field]));
    }
    if (Array.isArray(teaching.rigorous)) {
      const rigorous = element("div", "teaching-rigorous");
      renderBlocks(teaching.rigorous, rigorous, this.#renderer);
      ladder.appendChild(rigorous);
    }
    item.appendChild(ladder);
    return item;
  }
}
