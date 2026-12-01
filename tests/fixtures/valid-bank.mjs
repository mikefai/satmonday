import { text, notes } from "../../src/blocks.js";
import { canonicalSpr } from "../../src/grading.js";
import {
  IRT_LIMITS, PRETEST_SLOTS, BAND_MAPS, RW_SLOTS, MATH_SLOTS,
} from "../../src/config.js";

export const MODULE_TAGS = { m1: "m1", m2Easy: "m2e", m2Hard: "m2h" };
const BANDS = ["easy", "medium", "hard"];
const A_BY_BAND = { easy: 1.6, medium: 1.2, hard: 0.9 };
const B_BY_BAND = { easy: -1.5, medium: 0, hard: 1.6 };

export function bandForSlot(sectionId, tier, slot) {
  if (PRETEST_SLOTS[sectionId].includes(slot)) return "medium";
  const map = BAND_MAPS[sectionId][tier];
  for (const band of BANDS) {
    if (map[band].includes(slot)) return band;
  }
  throw new Error(`slot ${slot} has no band in ${sectionId} ${tier}`);
}

const RW_STEM = (slot) =>
  `A sufficiently long reading and writing stimulus for slot ${slot} supplies ` +
  "background context, one stated claim, a piece of supporting evidence, and a " +
  "closing sentence that frames the question posed below the passage.";

const RW_NOTE_SET = (slot) => [
  `source one describes the topic of slot ${slot}`,
  "source two reports a date and a location",
  "source three names a researcher and a finding",
  "source four offers a contrasting observation",
  "the student wants to emphasize the contrast",
];

const MATH_STEM =
  "A mathematics stimulus describes a quantitative scenario, defines every term " +
  "a general reader may lack, and poses one clearly framed question to solve.";

function teaching(suffix) {
  return {
    hook: `Hook that motivates the item for ${suffix}.`,
    approach: `Approach that walks the solution path for ${suffix}.`,
    shortcut: `Shortcut a prepared student can use on ${suffix}.`,
    rigorous: [text(`Rigorous step-by-step derivation for ${suffix}.`)],
    trap: `Trap a careless student falls into on ${suffix}.`,
  };
}

export function makeValidRwModule(tier) {
  return RW_SLOTS.map((spec) => {
    const band = bandForSlot("rw", tier, spec.slot);
    const blocks = [text(RW_STEM(spec.slot))];
    if (spec.skill === "RhetoricalSynthesis") blocks.push(notes(RW_NOTE_SET(spec.slot)));
    return {
      id: `rw-${MODULE_TAGS[tier]}-q${String(spec.slot).padStart(2, "0")}`,
      number: spec.slot,
      slot: spec.slot,
      section: "rw",
      module: tier,
      domain: spec.domain,
      skill: spec.skill,
      difficulty: band,
      scored: !PRETEST_SLOTS.rw.includes(spec.slot),
      stimulus: `rw-${tier}-slot-${spec.slot}`,
      type: "mcq",
      blocks,
      choices: ["A", "B", "C", "D"].map((id) => ({
        id,
        blocks: [text(`candidate ${id} phrase for slot ${spec.slot}`)],
      })),
      answer: { kind: "mcq", choiceId: "A", canonical: `option-key-${spec.slot}` },
      irt: { a: A_BY_BAND[band], b: B_BY_BAND[band], c: IRT_LIMITS.c.mcq },
      diagram: null,
      teaching: teaching(`rw ${tier} slot ${spec.slot}`),
    };
  });
}

export function makeValidMathModule(tier) {
  return MATH_SLOTS.map((spec) => {
    const band = bandForSlot("math", tier, spec.slot);
    const item = {
      id: `math-${MODULE_TAGS[tier]}-q${String(spec.slot).padStart(2, "0")}`,
      number: spec.slot,
      slot: spec.slot,
      section: "math",
      module: tier,
      domain: spec.domain,
      skill: spec.skill,
      difficulty: band,
      scored: !PRETEST_SLOTS.math.includes(spec.slot),
      stimulus: `math-${tier}-slot-${spec.slot}`,
      type: spec.type,
      blocks: [text(MATH_STEM)],
      irt: { a: A_BY_BAND[band], b: B_BY_BAND[band], c: IRT_LIMITS.c[spec.type] },
      diagram: null,
      desmosExpressions: ["y=x"],
      teaching: teaching(`math ${tier} slot ${spec.slot}`),
    };
    if (spec.type === "mcq") {
      item.choices = ["A", "B", "C", "D"].map((id) => ({
        id,
        blocks: [text(`candidate ${id} value for slot ${spec.slot}`)],
      }));
      item.answer = { kind: "mcq", choiceId: "B", canonical: `option-key-${spec.slot}` };
    } else {
      item.answer = { kind: "spr", numerator: 5n, denominator: 2n, canonical: canonicalSpr(5n, 2n) };
    }
    return item;
  });
}
