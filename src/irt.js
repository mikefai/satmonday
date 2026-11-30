// Three-parameter logistic IRT with expected-a-posteriori ability estimation.
// estimateTheta, responseLogLikelihood and testInformation each filter unscored
// (pretest) items internally, so a caller cannot let a pretest response
// influence an ability estimate. probability and information take one item and
// deliberately do not filter: the caller decides what to measure.

const NODE_COUNT = 81;
const NODE_MIN = -4;
const NODE_STEP = 0.1;

export const QUADRATURE = Object.freeze(
  Array.from({ length: NODE_COUNT }, (_, index) => NODE_MIN + index * NODE_STEP),
);

const SQRT_TWO_PI = Math.sqrt(2 * Math.PI);

function priorDensity(theta) {
  return Math.exp(-(theta * theta) / 2) / SQRT_TWO_PI;
}

function params(item) {
  const irt = item && item.irt;
  if (!irt || ![irt.a, irt.b, irt.c].every(Number.isFinite)) {
    // Blueprint 4.1: no item inherits a default silently. A missing c would be
    // read as 0 rather than 0.25, scoring an MCQ like a grid-in and shifting
    // theta, routing, and the scaled score with no error anywhere.
    throw new Error(`item ${(item && item.id) || "?"} has no usable irt parameters`);
  }
  return { a: irt.a, b: irt.b, c: irt.c };
}

export function probability(theta, item) {
  const { a, b, c } = params(item);
  const exponent = -a * (theta - b);
  // Guard overflow for extreme theta: exp of a large positive number is Infinity,
  // and 1/(1+Infinity) is 0, which is the correct limit — but NaN arises if a is 0.
  if (Number.isNaN(exponent)) return NaN;
  if (!Number.isFinite(exponent)) return exponent > 0 ? c : 1;
  return c + (1 - c) / (1 + Math.exp(exponent));
}

export function information(theta, item) {
  const { a, c } = params(item);
  const p = probability(theta, item);
  const q = 1 - p;
  if (q <= 0) return 0;
  const numerator = a * a * q * Math.pow(p - c, 2);
  const denominator = Math.pow(1 - c, 2) * p;
  if (denominator === 0) return 0;
  return numerator / denominator;
}

function scoredResponses(responses) {
  return (responses || []).filter((entry) => entry && entry.item && entry.item.scored !== false);
}

export function testInformation(theta, items) {
  let total = 0;
  for (const item of items || []) {
    if (!item || item.scored === false) continue;
    total += information(theta, item);
  }
  return total;
}

export function responseLogLikelihood(theta, responses) {
  let total = 0;
  for (const { item, correct } of scoredResponses(responses)) {
    const p = Math.min(Math.max(probability(theta, item), 1e-12), 1 - 1e-12);
    total += correct ? Math.log(p) : Math.log(1 - p);
  }
  return total;
}

export function estimateTheta(responses) {
  const scored = scoredResponses(responses);
  let weightedSum = 0;
  let weightTotal = 0;
  let squaredSum = 0;

  for (const theta of QUADRATURE) {
    const weight = Math.exp(responseLogLikelihood(theta, scored)) * priorDensity(theta);
    if (!Number.isFinite(weight) || weight <= 0) continue;
    weightedSum += theta * weight;
    squaredSum += theta * theta * weight;
    weightTotal += weight;
  }

  if (weightTotal === 0) {
    // Degenerate likelihood. Fall back to the prior: theta 0, SD 1.
    return { theta: 0, sd: 1 };
  }

  const theta = weightedSum / weightTotal;
  const variance = Math.max(squaredSum / weightTotal - theta * theta, 0);
  return { theta, sd: Math.sqrt(variance) };
}
