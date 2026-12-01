import { deepFreeze } from "./blocks.js";

export const EXAM_VERSION = 1;
export const STORAGE_KEY = "satMonday.attempt.v1";
export const HISTORY_KEY = "satMonday.history.v1";
export const SCORE_DISCLAIMER = "nonofficial, uncalibrated heuristic — not a College Board score prediction";

export const BREAK_SECONDS = 600;
export const SECTION_IDS = deepFreeze(["rw", "math"]);
export const MODULE_KEYS = deepFreeze(["rw-m1", "rw-m2", "math-m1", "math-m2"]);

export const SECTIONS = deepFreeze([
  {
    id: "rw",
    name: "Reading and Writing",
    shortName: "R&W",
    order: 0,
    moduleSeconds: 1920,
    itemsPerModule: 27,
    scoredPerModule: 25,
    pretestPerModule: 2,
    domains: ["CraftAndStructure", "InformationAndIdeas", "StandardEnglishConventions", "ExpressionOfIdeas"],
    domainCountsPerModule: {
      CraftAndStructure: 7,
      InformationAndIdeas: 7,
      StandardEnglishConventions: 7,
      ExpressionOfIdeas: 6,
    },
    difficultyCounts: {
      m1: { easy: 8, medium: 11, hard: 6 },
      m2Easy: { easy: 12, medium: 10, hard: 3 },
      m2Hard: { easy: 3, medium: 9, hard: 13 },
    },
    types: { mcq: 27, spr: 0 },
    textWordCount: { min: 25, max: 150 },
  },
  {
    id: "math",
    name: "Math",
    shortName: "Math",
    order: 1,
    moduleSeconds: 2100,
    itemsPerModule: 22,
    scoredPerModule: 20,
    pretestPerModule: 2,
    domains: ["Algebra", "AdvancedMath", "ProblemSolvingData", "GeometryTrig"],
    domainCountsPerModule: { Algebra: 8, AdvancedMath: 8, ProblemSolvingData: 3, GeometryTrig: 3 },
    difficultyCounts: {
      m1: { easy: 6, medium: 9, hard: 5 },
      m2Easy: { easy: 10, medium: 8, hard: 2 },
      m2Hard: { easy: 2, medium: 7, hard: 11 },
    },
    types: { mcq: 17, spr: 5 },
    textWordCount: null,
  },
]);

export const IRT_LIMITS = deepFreeze({
  a: { min: 0.7, max: 1.8 },
  b: { min: -2.5, max: 2.8 },
  bands: {
    easy: { min: -2.5, max: -0.6 },
    medium: { min: -0.6, max: 0.8 },
    hard: { min: 0.8, max: 2.8 },
  },
  c: { mcq: 0.25, spr: 0 },
});

export const PRETEST_SLOTS = deepFreeze({ rw: [8, 19], math: [7, 19] });

// Transcribe the R&W master slot table from the plan, in slot order.
export const RW_SLOTS = deepFreeze([
  { slot: 1, domain: "CraftAndStructure", skill: "WordsInContext", type: "mcq" },
  { slot: 2, domain: "StandardEnglishConventions", skill: "Boundaries", type: "mcq" },
  { slot: 3, domain: "InformationAndIdeas", skill: "CentralIdeas", type: "mcq" },
  { slot: 4, domain: "ExpressionOfIdeas", skill: "Transitions", type: "mcq" },
  { slot: 5, domain: "CraftAndStructure", skill: "TextStructurePurpose", type: "mcq" },
  { slot: 6, domain: "StandardEnglishConventions", skill: "FormStructure", type: "mcq" },
  { slot: 7, domain: "InformationAndIdeas", skill: "CommandEvidenceTextual", type: "mcq" },
  { slot: 8, domain: "CraftAndStructure", skill: "WordsInContext", type: "mcq" },
  { slot: 9, domain: "ExpressionOfIdeas", skill: "RhetoricalSynthesis", type: "mcq" },
  { slot: 10, domain: "StandardEnglishConventions", skill: "Punctuation", type: "mcq" },
  { slot: 11, domain: "InformationAndIdeas", skill: "Inferences", type: "mcq" },
  { slot: 12, domain: "CraftAndStructure", skill: "CrossTextConnections", type: "mcq" },
  { slot: 13, domain: "ExpressionOfIdeas", skill: "RhetoricalSynthesis", type: "mcq" },
  { slot: 14, domain: "StandardEnglishConventions", skill: "Boundaries", type: "mcq" },
  { slot: 15, domain: "InformationAndIdeas", skill: "CommandEvidenceQuantitative", type: "mcq" },
  { slot: 16, domain: "CraftAndStructure", skill: "TextStructurePurpose", type: "mcq" },
  { slot: 17, domain: "ExpressionOfIdeas", skill: "Transitions", type: "mcq" },
  { slot: 18, domain: "StandardEnglishConventions", skill: "FormStructure", type: "mcq" },
  { slot: 19, domain: "InformationAndIdeas", skill: "CentralIdeas", type: "mcq" },
  { slot: 20, domain: "CraftAndStructure", skill: "CrossTextConnections", type: "mcq" },
  { slot: 21, domain: "ExpressionOfIdeas", skill: "RhetoricalSynthesis", type: "mcq" },
  { slot: 22, domain: "StandardEnglishConventions", skill: "Punctuation", type: "mcq" },
  { slot: 23, domain: "InformationAndIdeas", skill: "CommandEvidenceTextual", type: "mcq" },
  { slot: 24, domain: "CraftAndStructure", skill: "TextStructurePurpose", type: "mcq" },
  { slot: 25, domain: "ExpressionOfIdeas", skill: "RhetoricalSynthesis", type: "mcq" },
  { slot: 26, domain: "StandardEnglishConventions", skill: "Boundaries", type: "mcq" },
  { slot: 27, domain: "InformationAndIdeas", skill: "CommandEvidenceQuantitative", type: "mcq" },
]);

// Transcribe the Math master slot table from the plan, in slot order.
export const MATH_SLOTS = deepFreeze([
  { slot: 1, domain: "Algebra", skill: "LinearEqIneq", type: "mcq" },
  { slot: 2, domain: "Algebra", skill: "LinearTwoVarSystems", type: "mcq" },
  { slot: 3, domain: "AdvancedMath", skill: "Quadratics", type: "mcq" },
  { slot: 4, domain: "ProblemSolvingData", skill: "RatiosProportions", type: "mcq" },
  { slot: 5, domain: "Algebra", skill: "LinearFunctionStructure", type: "mcq" },
  { slot: 6, domain: "AdvancedMath", skill: "PolynomialStructure", type: "mcq" },
  { slot: 7, domain: "Algebra", skill: "LinearTwoVarSystems", type: "mcq" },
  { slot: 8, domain: "GeometryTrig", skill: "CirclesCoordinate", type: "mcq" },
  { slot: 9, domain: "AdvancedMath", skill: "Quadratics", type: "mcq" },
  { slot: 10, domain: "Algebra", skill: "WordToAlgebra", type: "mcq" },
  { slot: 11, domain: "ProblemSolvingData", skill: "StatisticsMarginError", type: "spr" },
  { slot: 12, domain: "AdvancedMath", skill: "ExponentialRational", type: "mcq" },
  { slot: 13, domain: "GeometryTrig", skill: "RightTriangleTrig", type: "mcq" },
  { slot: 14, domain: "Algebra", skill: "LinearEqIneq", type: "spr" },
  { slot: 15, domain: "AdvancedMath", skill: "Quadratics", type: "mcq" },
  { slot: 16, domain: "Algebra", skill: "LinearFunctionStructure", type: "mcq" },
  { slot: 17, domain: "ProblemSolvingData", skill: "ProbabilityStudyDesign", type: "mcq" },
  { slot: 18, domain: "AdvancedMath", skill: "PolynomialStructure", type: "spr" },
  { slot: 19, domain: "GeometryTrig", skill: "VolumeArea", type: "mcq" },
  { slot: 20, domain: "Algebra", skill: "LinearTwoVarSystems", type: "spr" },
  { slot: 21, domain: "AdvancedMath", skill: "ParameterPerturbation", type: "mcq" },
  { slot: 22, domain: "AdvancedMath", skill: "ExponentialRational", type: "spr" },
]);

// Transcribe the four band maps from the plan. Slot numbers are 1-based.
export const BAND_MAPS = deepFreeze({
  rw: {
    m1: { easy: [1, 3, 6, 9, 12, 16, 21, 25], medium: [2, 5, 7, 10, 13, 15, 18, 20, 23, 26, 27], hard: [4, 11, 14, 17, 22, 24] },
    m2Easy: { easy: [1, 2, 3, 5, 6, 7, 9, 10, 12, 13, 16, 18], medium: [4, 11, 14, 15, 17, 20, 21, 23, 25, 26], hard: [22, 24, 27] },
    m2Hard: { easy: [1, 6, 13], medium: [2, 5, 9, 12, 16, 20, 23, 26, 27], hard: [3, 4, 7, 10, 11, 14, 15, 17, 18, 21, 22, 24, 25] },
  },
  math: {
    m1: { easy: [1, 4, 8, 11, 15, 20], medium: [2, 5, 9, 12, 14, 16, 18, 21, 22], hard: [3, 6, 10, 13, 17] },
    m2Easy: { easy: [1, 2, 4, 5, 8, 9, 11, 12, 15, 16], medium: [3, 6, 10, 13, 14, 17, 20, 21], hard: [18, 22] },
    m2Hard: { easy: [1, 9], medium: [2, 5, 8, 12, 15, 20, 22], hard: [3, 4, 6, 10, 11, 13, 14, 16, 17, 18, 21] },
  },
});

// A band map is authored for Mock 1's pretest positions, so slots 8/19 (R&W) and
// 7/19 (Math) appear in no band. Another mock that places its pretests elsewhere
// leaves those slots needing a band and steals medium slots back. Rather than
// hand-authoring a second map, derive one: pull the new pretest slots out of
// whatever band currently holds them, then assign the vacated Mock 1 slots to
// the band that needs them, keeping the per-module difficulty counts intact.
const DEFAULT_PRETEST = { rw: [8, 19], math: [7, 19] };

export function bandMapFor(sectionId, pretestSlots) {
  const map = BAND_MAPS[sectionId];
  const target = pretestSlots ?? DEFAULT_PRETEST;
  const defaults = DEFAULT_PRETEST;
  // No change needed when the mock uses the authored pretest positions.
  if (target.rw?.join() === defaults.rw.join() && target.math?.join() === defaults.math.join()) {
    return map;
  }
  const spec = sectionConfig(sectionId);
  const slots = slotsFor(sectionId).map((entry) => entry.slot);
  const pretest = target[sectionId] ?? defaults[sectionId];

  const derived = {};
  for (const tier of Object.keys(map)) {
    const counts = spec.difficultyCounts[tier];
    // Start from the authored bands, then re-seat the pretest slots.
    const bands = { easy: [...map[tier].easy], medium: [...map[tier].medium], hard: [...map[tier].hard] };
    const freed = [];
    for (const slot of pretest) {
      for (const band of ["easy", "medium", "hard"]) {
        const at = bands[band].indexOf(slot);
        if (at !== -1) {
          bands[band].splice(at, 1);
          freed.push(band);
        }
      }
    }
    // Mock 1 pretest slots now need a band: fill from the bands that lost one.
    for (const slot of defaults[sectionId]) {
      const band = freed.shift();
      if (band) bands[band].push(slot);
    }
    for (const band of ["easy", "medium", "hard"]) {
      bands[band].sort((a, b) => a - b);
      if (bands[band].length !== counts[band]) {
        throw new Error(
          `${sectionId} ${tier}: derived band ${band} has ${bands[band].length} slots, expected ${counts[band]}`,
        );
      }
    }
    if (bands.easy.length + bands.medium.length + bands.hard.length !== slots.length - pretest.length) {
      throw new Error(`${sectionId} ${tier}: derived band map does not cover every scored slot`);
    }
    derived[tier] = bands;
  }
  return derived;
}

// thetaCut and thetaAnchors are produced by `node tools/calibrate.mjs --real`
// against the shipped bank and frozen into tests/bank.test.mjs. Neither is
// College Board policy; no published routing rule or public equating table
// exists.
export const ROUTING = deepFreeze({
  thetaCut: { rw: -0.15, math: 0 },
  equivalentRawThreshold: { rw: { correct: 16, scored: 25 }, math: { correct: 13, scored: 20 } },
});

export const SCALE = deepFreeze({
  min: 200,
  max: 800,
  increment: 10,
  // Real-bank anchors from `node tools/calibrate.mjs --real`. thetaMax is the
  // EAP estimate for every scored item correct on the harder path, thetaMin for
  // every scored item wrong on the easier path. Anchoring makes 800 exactly
  // attainable; a fixed linear map does not, because EAP shrinkage caps a
  // perfect run near 3.05.
  thetaAnchors: {
    rw: { min: -3.0609, max: 2.9787 },
    math: { min: -3.009, max: 2.8813 },
  },
});

// Configured, not derived — see blueprint §4.3. College Board's 600-630 cap is an
// administrative equating rule, and no monotone theta-to-score map reproduces it.
export const EASY_PATH_CEILING = deepFreeze({ rw: 620, math: 620 });
export const EASY_PATH_CEILING_BAND = deepFreeze({ min: 600, max: 630 });

export function sectionConfig(sectionId) {
  const found = SECTIONS.find((section) => section.id === sectionId);
  if (!found) throw new Error(`unknown section ${sectionId}`);
  return found;
}

export function moduleKey(sectionId, tier) {
  sectionConfig(sectionId);
  if (tier === "m1") return `${sectionId}-m1`;
  if (tier === "easy" || tier === "hard") return `${sectionId}-m2`;
  throw new Error(`unknown module tier ${tier}`);
}

export function slotsFor(sectionId) {
  sectionConfig(sectionId);
  return sectionId === "rw" ? RW_SLOTS : MATH_SLOTS;
}

export function totalTimedSeconds() {
  return SECTIONS.reduce((sum, section) => sum + 2 * section.moduleSeconds, 0);
}
