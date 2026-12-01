#!/usr/bin/env node
import { pathToFileURL } from "node:url";
import { countWords, validateBlocks } from "../src/blocks.js";
import {
  bandMapFor,
  IRT_LIMITS,
  PRETEST_SLOTS,
  SECTION_IDS,
  sectionConfig,
  slotsFor,
} from "../src/config.js";

const MODULE_TAGS = Object.freeze({ m1: "m1", m2Easy: "m2e", m2Hard: "m2h" });
const TIERS = Object.freeze(["m1", "m2Easy", "m2Hard"]);
const BANDS = Object.freeze(["easy", "medium", "hard"]);
const TEACHING_KEYS = Object.freeze(["hook", "approach", "shortcut", "rigorous", "trap"]);
const CHOICE_IDS = Object.freeze(["A", "B", "C", "D"]);
const DESMOS_MINIMUM = 6;

// Any tag opener or comment start. Text blocks are rendered with textContent,
// so markup would reach the student as literal characters. A bare "<" in
// prose ("if n < 3") does not match, because a letter must follow.
const MARKUP_RE = /<\/?[a-zA-Z][^>]*>|<!--/;

function insideBand(band, b) {
  const { min, max } = IRT_LIMITS.bands[band];
  return band === "easy" ? b >= min && b <= max : b > min && b <= max;
}

function expectedBand(sectionId, tier, slot, pretestSlots) {
  if (pretestSlots[sectionId].includes(slot)) return "medium";
  const map = bandMapFor(sectionId, pretestSlots)[tier];
  for (const band of BANDS) {
    if (map[band].includes(slot)) return band;
  }
  return null;
}

function blockSurfaces(blocks) {
  const surfaces = [];
  (blocks ?? []).forEach((block, index) => {
    if (!block || typeof block !== "object") return;
    if (block.kind === "text" || block.kind === "tex") {
      surfaces.push({ name: `blocks[${index}] ${block.kind}`, value: String(block.value ?? "") });
      return;
    }
    if (block.kind === "notes") {
      (block.value ?? []).forEach((row, row_index) => {
        surfaces.push({ name: `blocks[${index}] notes bullet ${row_index}`, value: String(row ?? "") });
      });
      return;
    }
    if (block.kind === "table") {
      const table = block.value ?? {};
      (table.head ?? []).forEach((cell, column) => {
        surfaces.push({ name: `blocks[${index}] table head ${column}`, value: String(cell ?? "") });
      });
      (table.rows ?? []).forEach((row, rowIndex) => {
        (row ?? []).forEach((cell, column) => {
          surfaces.push({
            name: `blocks[${index}] table row ${rowIndex} column ${column}`,
            value: String(cell ?? ""),
          });
        });
      });
      if (table.caption !== undefined) {
        surfaces.push({ name: `blocks[${index}] table caption`, value: String(table.caption) });
      }
    }
  });
  return surfaces;
}

function blockText(block) {
  if (!block || typeof block !== "object") return "";
  if (block.kind === "text" || block.kind === "tex") return String(block.value ?? "");
  if (block.kind === "notes") return (block.value ?? []).join(" ");
  if (block.kind === "table") {
    const table = block.value ?? {};
    return [...(table.head ?? []), ...(table.rows ?? []).flat(), table.caption ?? ""].join(" ");
  }
  return "";
}

function blocksText(blocks) {
  return (blocks ?? []).map(blockText).join(" ");
}

// A numeric answer must not match inside a longer number: "7" is not a leak of
// "17" or "70", but a figure label reading "7" is a leak of "7".
function leakPattern(canonical) {
  const escaped = canonical.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const numeric = /^\d+(?:\.\d+)?$/.test(canonical);
  return new RegExp(numeric ? `(?<![\\d.])${escaped}(?![\\d.])` : escaped);
}

export function scanForLeaks(question) {
  const canonical = question?.answer?.canonical;
  if (typeof canonical !== "string" || canonical.trim() === "") return [];
  const pattern = leakPattern(canonical);
  const surfaces = blockSurfaces(question.blocks);
  const diagram = question.diagram;
  if (diagram && typeof diagram === "object") {
    if (typeof diagram.svg === "string") surfaces.push({ name: "diagram.svg", value: diagram.svg });
    if (typeof diagram.caption === "string") {
      surfaces.push({ name: "diagram.caption", value: diagram.caption });
    }
  }
  return surfaces
    .filter((surface) => pattern.test(surface.value))
    .map((surface) => `${question.id}: answer "${canonical}" appears in ${surface.name}`);
}

function validateItem(question, index, sectionId, tier, config, slots, pretestSlots) {
  const errors = [];
  const at = `${sectionId} ${tier} index ${index}`;
  if (!question || typeof question !== "object") return [`${at}: item must be an object`];

  const label = typeof question.id === "string" ? question.id : at;
  const slot = index + 1;
  const spec = slots[index];
  const pretestSlot = pretestSlots[sectionId].includes(slot);
  const expectedId = `${sectionId}-${MODULE_TAGS[tier]}-q${String(slot).padStart(2, "0")}`;

  if (question.id !== expectedId) errors.push(`${label}: id must be ${expectedId}`);
  if (question.section !== sectionId) {
    errors.push(`${label}: section must be "${sectionId}"`);
  }
  if (question.module !== tier) errors.push(`${label}: module must be "${tier}"`);
  if (!Number.isInteger(question.slot)) {
    errors.push(`${label}: slot must be an integer`);
  } else if (question.slot !== slot) {
    errors.push(`${label}: slot must be ${slot} in sequence, got ${question.slot}`);
  }
  if (question.number !== question.slot) {
    errors.push(`${label}: number must equal slot`);
  }
  if (typeof question.stimulus !== "string" || question.stimulus.trim() === "") {
    errors.push(`${label}: stimulus must be a non-empty string`);
  }

  if (spec) {
    if (question.domain !== spec.domain) {
      errors.push(`${label}: slot ${slot} domain must be ${spec.domain}, got ${question.domain}`);
    }
    if (question.skill !== spec.skill) {
      errors.push(`${label}: slot ${slot} skill must be ${spec.skill}, got ${question.skill}`);
    }
    if (question.type !== spec.type) {
      errors.push(`${label}: slot ${slot} type must be ${spec.type}, got ${question.type}`);
    }
  }

  if (pretestSlot && question.scored !== false) {
    errors.push(
      `${label}: slot ${slot} must be unscored; pretest slots are [${pretestSlots[sectionId].join(",")}]`,
    );
  }
  if (!pretestSlot && question.scored !== true) {
    errors.push(
      `${label}: slot ${slot} must be scored; pretest slots are [${pretestSlots[sectionId].join(",")}]`,
    );
  }

  if (!BANDS.includes(question.difficulty)) {
    errors.push(`${label}: difficulty must be one of ${BANDS.join(", ")}`);
  } else if (pretestSlot) {
    // Pretest slots are absent from every band map, so the map lookup is
    // skipped and the fixed medium requirement is enforced instead.
    if (question.difficulty !== "medium") {
      errors.push(`${label}: pretest slot ${slot} must be medium, got ${question.difficulty}`);
    }
  } else {
    const expected = expectedBand(sectionId, tier, slot, pretestSlots);
    if (expected && question.difficulty !== expected) {
      errors.push(`${label}: slot ${slot} in ${tier} must be ${expected}, got ${question.difficulty}`);
    }
  }

  const irt = question.irt;
  if (!irt || typeof irt !== "object") {
    errors.push(`${label}: missing irt parameters`);
  } else {
    for (const key of ["a", "b", "c"]) {
      if (!Number.isFinite(irt[key])) errors.push(`${label}: irt.${key} must be a finite number`);
    }
    if (Number.isFinite(irt.a) && (irt.a < IRT_LIMITS.a.min || irt.a > IRT_LIMITS.a.max)) {
      errors.push(`${label}: irt.a=${irt.a} outside [${IRT_LIMITS.a.min}, ${IRT_LIMITS.a.max}]`);
    }
    if (Number.isFinite(irt.b)) {
      if (irt.b < IRT_LIMITS.b.min || irt.b > IRT_LIMITS.b.max) {
        errors.push(`${label}: irt.b=${irt.b} outside [${IRT_LIMITS.b.min}, ${IRT_LIMITS.b.max}]`);
      } else if (BANDS.includes(question.difficulty) && !insideBand(question.difficulty, irt.b)) {
        const { min, max } = IRT_LIMITS.bands[question.difficulty];
        const brackets = question.difficulty === "easy" ? `[${min}, ${max}]` : `(${min}, ${max}]`;
        errors.push(
          `${label}: difficulty ${question.difficulty} has b=${irt.b}, outside the band ${brackets}`,
        );
      }
    }
    const expectedC = IRT_LIMITS.c[question.type];
    if (Number.isFinite(irt.c) && expectedC !== undefined && irt.c !== expectedC) {
      errors.push(`${label}: irt.c must be ${expectedC} for type ${question.type}, got ${irt.c}`);
    }
  }

  if (question.type === "mcq") {
    if (!Array.isArray(question.choices) || question.choices.length !== 4) {
      errors.push(`${label}: mcq must have exactly four choices`);
    } else {
      const ids = question.choices.map((choice) => choice?.id);
      if (ids.join(",") !== CHOICE_IDS.join(",")) {
        errors.push(`${label}: choice ids must be ${CHOICE_IDS.join(",")} in order, got ${ids.join(",")}`);
      }
      const texts = question.choices.map((choice) => blocksText(choice?.blocks));
      texts.forEach((choiceText, position) => {
        if (choiceText.trim() === "") {
          errors.push(`${label}: choice ${ids[position]} has empty text`);
        }
      });
      const seen = new Map();
      texts.forEach((choiceText, position) => {
        if (choiceText.trim() === "") return;
        if (seen.has(choiceText)) {
          errors.push(
            `${label}: choice ${ids[position]} duplicates the text of choice ${seen.get(choiceText)}`,
          );
        } else {
          seen.set(choiceText, ids[position]);
        }
      });
    }
    if (question.answer?.kind !== "mcq") {
      errors.push(`${label}: answer.kind must be "mcq"`);
    } else if (!CHOICE_IDS.includes(question.answer.choiceId)) {
      errors.push(`${label}: answer.choiceId must be one of ${CHOICE_IDS.join(",")}`);
    }
  } else if (question.type === "spr") {
    if (question.choices !== undefined) {
      errors.push(`${label}: spr items must not carry choices`);
    }
    if (question.answer?.kind !== "spr") {
      errors.push(`${label}: answer.kind must be "spr"`);
    } else if (
      typeof question.answer.numerator !== "bigint" ||
      typeof question.answer.denominator !== "bigint"
    ) {
      errors.push(`${label}: spr answer must carry a BigInt numerator and denominator`);
    }
  }

  if (sectionId === "math") {
    if (question.desmosExpressions !== undefined && !Array.isArray(question.desmosExpressions)) {
      errors.push(`${label}: desmosExpressions must be a string array`);
    }
  } else if (question.desmosExpressions !== undefined) {
    errors.push(`${label}: desmosExpressions is math-only`);
  }

  if (sectionId === "rw" && question.diagram != null) {
    errors.push(`${label}: diagram is math-only; R&W quantitative items use a table block`);
  }
  if (question.diagram != null) {
    const diagram = question.diagram;
    if (typeof diagram !== "object" || typeof diagram.svg !== "string" || !diagram.svg.includes("<svg")) {
      errors.push(`${label}: diagram.svg must be a complete <svg> string`);
    } else {
      if (!diagram.svg.includes('role="img"')) {
        errors.push(`${label}: diagram.svg must carry role="img"`);
      }
      if (!/<title[\s>]/.test(diagram.svg)) errors.push(`${label}: diagram.svg must carry a <title>`);
      if (!/<desc[\s>]/.test(diagram.svg)) errors.push(`${label}: diagram.svg must carry a <desc>`);
    }
  }

  const teaching = question.teaching;
  if (!teaching || typeof teaching !== "object") {
    errors.push(`${label}: missing teaching ladder`);
  } else {
    for (const key of TEACHING_KEYS) {
      if (key === "rigorous") {
        if (!Array.isArray(teaching.rigorous) || teaching.rigorous.length === 0) {
          errors.push(`${label}: teaching.rigorous must be a non-empty Block[]`);
        } else {
          for (const message of validateBlocks(teaching.rigorous)) {
            errors.push(`${label}: teaching.rigorous ${message}`);
          }
        }
      } else if (typeof teaching[key] !== "string" || teaching[key].trim() === "") {
        errors.push(`${label}: teaching.${key} must be a non-empty string`);
      }
    }
  }

  if (!Array.isArray(question.blocks) || question.blocks.length === 0) {
    errors.push(`${label}: blocks must be a non-empty array`);
  } else {
    for (const message of validateBlocks(question.blocks)) {
      errors.push(`${label}: ${message}`);
    }
    question.blocks.forEach((block, blockIndex) => {
      if (block?.kind !== "notes") return;
      const bullets = Array.isArray(block.value) ? block.value.length : 0;
      if (bullets < 4 || bullets > 6) {
        errors.push(`${label}: notes block ${blockIndex} has ${bullets} bullets; 4 to 6 required`);
      }
    });
    if (config.textWordCount) {
      const words = countWords(question.blocks);
      const { min, max } = config.textWordCount;
      if (words < min || words > max) {
        errors.push(`${label}: stem word count ${words} outside ${min}-${max}`);
      }
    }
    // A stem-final pivot word is correct as bare text: render.js
    // emphasizePivotWords wraps a leading or trailing not/except/least itself.
    // What must never appear is markup, because text blocks are rendered with
    // textContent and tags would reach the student literally.
    question.blocks.forEach((block, blockIndex) => {
      if (block?.kind !== "text" || typeof block.value !== "string") return;
      if (MARKUP_RE.test(block.value)) {
        errors.push(
          `${label}: blocks[${blockIndex}] contains HTML markup. Text blocks are rendered with ` +
            "textContent, so tags appear to the student literally. Write the bare word (the renderer " +
            "emphasizes a leading or trailing not/except/least itself), or use a tex block for " +
            "\\underline{} and \\textbf{}.",
        );
      }
    });
  }

  errors.push(...scanForLeaks(question));
  return errors;
}

export function validateModule({ sectionId, tier, bank, pretestSlots = PRETEST_SLOTS }) {
  if (!SECTION_IDS.includes(sectionId)) throw new Error(`unknown section ${sectionId}`);
  if (!TIERS.includes(tier)) throw new Error(`unknown tier ${tier}`);
  const config = sectionConfig(sectionId);
  const slots = slotsFor(sectionId);
  if (!Array.isArray(bank)) return [`${sectionId} ${tier}: bank must be an array`];

  const errors = [];
  if (bank.length !== config.itemsPerModule) {
    errors.push(
      `${sectionId} ${tier}: must have ${config.itemsPerModule} items, got ${bank.length}`,
    );
  }

  const ids = new Set();
  const stimuli = new Set();
  const bandCounts = { easy: 0, medium: 0, hard: 0 };
  let scored = 0;
  let unscored = 0;
  let desmos = 0;

  bank.forEach((question, index) => {
    errors.push(...validateItem(question, index, sectionId, tier, config, slots, pretestSlots));
    if (!question || typeof question !== "object") return;
    if (typeof question.id === "string") {
      if (ids.has(question.id)) errors.push(`${question.id}: duplicate id within ${sectionId} ${tier}`);
      else ids.add(question.id);
    }
    if (typeof question.stimulus === "string") {
      if (stimuli.has(question.stimulus)) {
        errors.push(`${question.id}: duplicate stimulus "${question.stimulus}" within ${sectionId} ${tier}`);
      } else {
        stimuli.add(question.stimulus);
      }
    }
    if (question.scored === true) {
      scored += 1;
      if (BANDS.includes(question.difficulty)) bandCounts[question.difficulty] += 1;
      if (sectionId === "math" && Array.isArray(question.desmosExpressions)) desmos += 1;
    } else if (question.scored === false) {
      unscored += 1;
    }
  });

  if (scored !== config.scoredPerModule) {
    errors.push(
      `${sectionId} ${tier}: expected ${config.scoredPerModule} scored items, got ${scored}`,
    );
  }
  if (unscored !== config.pretestPerModule) {
    errors.push(
      `${sectionId} ${tier}: expected ${config.pretestPerModule} unscored items, got ${unscored}`,
    );
  }
  for (const band of BANDS) {
    const expected = config.difficultyCounts[tier][band];
    if (bandCounts[band] !== expected) {
      errors.push(
        `${sectionId} ${tier}: difficulty count for ${band} must be ${expected}, got ${bandCounts[band]}`,
      );
    }
  }
  if (sectionId === "math" && desmos < DESMOS_MINIMUM) {
    errors.push(
      `${sectionId} ${tier}: at least ${DESMOS_MINIMUM} scored items must carry desmosExpressions, got ${desmos}`,
    );
  }
  return errors;
}

// The plan's bank index uses "rw-m2-easy" / "math-m2-hard" while the
// validator's fixture API uses "rw-m2Easy" / "math-m2Hard". Both spellings
// name the same bank; normalize here instead of duplicating any item records.
const BANK_KEY_ALIASES = Object.freeze({ "m2-easy": "m2Easy", "m2-hard": "m2Hard" });

function splitBankKey(key) {
  const split = key.indexOf("-");
  if (split === -1) return null;
  const sectionId = key.slice(0, split);
  const rawTier = key.slice(split + 1);
  const tier = BANK_KEY_ALIASES[rawTier] ?? rawTier;
  if (!SECTION_IDS.includes(sectionId) || !TIERS.includes(tier)) return null;
  return { sectionId, tier };
}

function hasBank(banks, sectionId, tier) {
  const aliases = [tier, tier.replace(/([A-Z])/g, "-$1").toLowerCase()];
  return aliases.some((candidate) => Object.hasOwn(banks, `${sectionId}-${candidate}`));
}

function discriminationErrors(key, bank) {
  if (!Array.isArray(bank)) return [];
  const meanA = (band) => {
    const values = bank
      .filter((question) => question?.scored === true && question?.difficulty === band)
      .map((question) => question?.irt?.a)
      .filter((a) => Number.isFinite(a));
    if (values.length === 0) return null;
    return values.reduce((sum, a) => sum + a, 0) / values.length;
  };
  const easy = meanA("easy");
  const hard = meanA("hard");
  if (easy === null || hard === null || easy > hard) return [];
  return [
    `${key}: discrimination inverted — mean easy a=${easy.toFixed(2)} must exceed mean hard a=${hard.toFixed(2)}`,
  ];
}

export function validateBankSet(banks, { pretestSlots = PRETEST_SLOTS } = {}) {
  if (!banks || typeof banks !== "object") {
    return ["banks must be an object keyed by <section>-<tier>"];
  }
  const errors = [];
  for (const sectionId of SECTION_IDS) {
    for (const tier of TIERS) {
      if (!hasBank(banks, sectionId, tier)) {
        errors.push(`${sectionId}-${tier}: missing bank`);
      }
    }
  }

  const ids = new Map();
  const stimuli = new Map();
  for (const [key, bank] of Object.entries(banks)) {
    const parsed = splitBankKey(key);
    if (!parsed) {
      errors.push(`${key}: unrecognized bank key, expected <section>-<tier>`);
      continue;
    }
    for (const message of validateModule({ ...parsed, bank, pretestSlots })) {
      errors.push(`${key}: ${message}`);
    }
    for (const question of Array.isArray(bank) ? bank : []) {
      if (typeof question?.id === "string") {
        if (ids.has(question.id)) {
          errors.push(`${key}: duplicate id ${question.id}, also in ${ids.get(question.id)}`);
        } else {
          ids.set(question.id, key);
        }
      }
      if (typeof question?.stimulus === "string") {
        if (stimuli.has(question.stimulus)) {
          errors.push(
            `${key}: duplicate stimulus "${question.stimulus}", also in ${stimuli.get(question.stimulus)}`,
          );
        } else {
          stimuli.set(question.stimulus, key);
        }
      }
    }
    errors.push(...discriminationErrors(key, bank));
  }
  return errors;
}

const invokedDirectly =
  typeof process.argv[1] === "string" && import.meta.url === pathToFileURL(process.argv[1]).href;

if (invokedDirectly) {
  const mockArg = process.argv.find((arg) => arg.startsWith("--mock="));
  const mockId = mockArg ? mockArg.slice("--mock=".length) : "mock-1";
  let BANKS;
  let pretestSlots = PRETEST_SLOTS;
  try {
    const { mockById } = await import("../src/mocks.js");
    const mock = mockById(mockId);
    pretestSlots = mock.pretestSlots;
    if (mock.dataDir === ".") {
      ({ BANKS } = await import("../data/index.js"));
    } else {
      const module = await import(`../data/${mock.dataDir}/index.js`);
      BANKS = module.MOCK_BANKS;
    }
  } catch (error) {
    console.error(`validate: cannot load banks for ${mockId}: ${error.message}`);
    process.exit(1);
  }
  const errors = validateBankSet(BANKS, { pretestSlots });
  const total = Object.values(BANKS).reduce(
    (sum, bank) => sum + (Array.isArray(bank) ? bank.length : 0),
    0,
  );
  if (errors.length > 0) {
    for (const message of errors) console.error(message);
    console.error(`validate: ${errors.length} error(s) across ${total} items.`);
    process.exit(1);
  }
  console.log(`validate: ${total} items clean.`);
}
