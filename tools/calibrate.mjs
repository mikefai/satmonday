// Derives the per-section theta routing cut and reports the easy-path ceiling.
// Usage: node tools/calibrate.mjs [--real]
//   --real  calibrate against data/*.js banks instead of synthetic ones
import { estimateTheta } from "../src/irt.js";
import { SECTION_IDS, sectionConfig, ROUTING, BAND_MAPS, PRETEST_SLOTS, IRT_LIMITS, SCALE } from "../src/config.js";

const REAL = process.argv.includes("--real");
const TRIALS = 4000;
const SEED = 20261130;

// Deterministic PRNG so calibration output is reproducible and can be frozen
// into a test. Not cryptographic; reproducibility is the only requirement.
function makeRandom(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function bandFor(sectionId, tier, slot) {
  if (PRETEST_SLOTS[sectionId].includes(slot)) return "medium";
  const map = BAND_MAPS[sectionId][tier];
  for (const band of ["easy", "medium", "hard"]) {
    if (map[band].includes(slot)) return band;
  }
  throw new Error(`slot ${slot} has no band in ${sectionId} ${tier}`);
}

function bForBand(band, random) {
  const range = IRT_LIMITS.bands[band];
  // Sample inside the band, inset from the edges so items are not all at a boundary.
  const inset = (range.max - range.min) * 0.1;
  return range.min + inset + random() * (range.max - range.min - 2 * inset);
}

function syntheticBank(sectionId, tier, random) {
  const config = sectionConfig(sectionId);
  return Array.from({ length: config.itemsPerModule }, (_, index) => {
    const slot = index + 1;
    const pretest = PRETEST_SLOTS[sectionId].includes(slot);
    const isSpr = sectionId === "math" && [11, 14, 18, 20, 22].includes(slot);
    return {
      id: `${sectionId}-${tier}-${slot}`,
      scored: !pretest,
      type: isSpr ? "spr" : "mcq",
      irt: {
        // Easy items get the highest discrimination: that is the psychometric
        // point the app must teach, so the synthetic bank must model it too.
        a: bandFor(sectionId, tier, slot) === "easy" ? 1.6 : bandFor(sectionId, tier, slot) === "hard" ? 0.9 : 1.2,
        b: bForBand(bandFor(sectionId, tier, slot), random),
        c: isSpr ? IRT_LIMITS.c.spr : IRT_LIMITS.c.mcq,
      },
    };
  });
}

function probability(theta, item) {
  const { a, b, c } = item.irt;
  return c + (1 - c) / (1 + Math.exp(-a * (theta - b)));
}

function simulate(theta, bank, random) {
  return bank
    .filter((item) => item.scored !== false)
    .map((item) => ({ item, correct: random() < probability(theta, item) }));
}

function scaledFromTheta(sectionId, theta, anchors) {
  const { min, max } = anchors[sectionId];
  const raw = SCALE.min + (SCALE.max - SCALE.min) * ((theta - min) / (max - min));
  const clamped = Math.min(SCALE.max, Math.max(SCALE.min, raw));
  return SCALE.increment * Math.round(clamped / SCALE.increment);
}

function perfect(bank) {
  return bank.filter((item) => item.scored !== false).map((item) => ({ item, correct: true }));
}

function allWrong(bank) {
  return bank.filter((item) => item.scored !== false).map((item) => ({ item, correct: false }));
}

async function loadRealBanks() {
  const { BANKS } = await import("../data/index.js");
  return BANKS;
}

const report = {};
for (const sectionId of SECTION_IDS) {
  const random = makeRandom(SEED);
  const config = sectionConfig(sectionId);
  const threshold = ROUTING.equivalentRawThreshold[sectionId];
  const bank = REAL ? (await loadRealBanks())[`${sectionId}-m1`] : syntheticBank(sectionId, "m1", random);

  // Sweep theta and find where the median simulated raw-correct count crosses
  // the published-equivalent threshold.
  let cut = null;
  for (let theta = -3.5; theta <= 3.5; theta += 0.05) {
    const counts = [];
    for (let trial = 0; trial < TRIALS; trial += 1) {
      const responses = simulate(theta, bank, random);
      counts.push(responses.filter((entry) => entry.correct).length);
    }
    counts.sort((a, b) => a - b);
    const median = counts[Math.floor(counts.length / 2)];
    if (median >= threshold.correct) {
      cut = Number(theta.toFixed(3));
      break;
    }
  }

  // Scale anchors: the top is a perfect run on the HARDER path, the bottom a
  // total failure on the EASIER path. Anchoring is what makes 800 attainable;
  // a fixed linear map is not, because EAP shrinkage caps a perfect run near 3.05.
  const hardBank = REAL
    ? (await loadRealBanks())[`${sectionId}-m2-hard`]
    : syntheticBank(sectionId, "m2Hard", makeRandom(SEED));
  const easyBank = REAL
    ? (await loadRealBanks())[`${sectionId}-m2-easy`]
    : syntheticBank(sectionId, "m2Easy", makeRandom(SEED));
  const anchors = {
    max: Number(estimateTheta(perfect([...bank, ...hardBank])).theta.toFixed(4)),
    min: Number(estimateTheta(allWrong([...bank, ...easyBank])).theta.toFixed(4)),
  };

  report[sectionId] = {
    scoredPerModule: config.scoredPerModule,
    rawThreshold: threshold,
    thetaCut: cut,
    thetaAnchors: anchors,
    bank: REAL ? "real" : "synthetic",
  };
}

console.log(JSON.stringify(report, null, 2));
console.log("\nPaste thetaCut into ROUTING.thetaCut and thetaAnchors into SCALE.thetaAnchors in src/config.js.");
for (const sectionId of SECTION_IDS) {
  const { thetaAnchors } = report[sectionId];
  const span = thetaAnchors.max - thetaAnchors.min;
  console.log(`${sectionId}: anchor span ${span.toFixed(3)} ${span > 4 ? "OK" : "TOO NARROW — bank lacks difficulty range"}`);
}
