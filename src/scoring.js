// Score reporting. costOfRoute is NOT a counterfactual hard-path score: on the
// easy path it is the gap between the uncapped anchored score and the applied
// policy ceiling. The harder Module 2 bank is never administered to an
// easy-path examinee, so no true counterfactual exists.
import { estimateTheta, information } from "./irt.js";
import { gradeQuestion } from "./grading.js";
import { SCALE, EASY_PATH_CEILING, EASY_PATH_CEILING_BAND, sectionConfig } from "./config.js";

export function scaledFromTheta(sectionId, theta, anchorTable = SCALE.thetaAnchors) {
  const anchors = anchorTable[sectionId];
  if (!anchors) throw new Error(`unknown section ${sectionId}`);
  if (!Number.isFinite(theta)) return theta > 0 ? SCALE.max : SCALE.min;
  const span = anchors.max - anchors.min;
  const raw = SCALE.min + (SCALE.max - SCALE.min) * ((theta - anchors.min) / span);
  const clamped = Math.min(SCALE.max, Math.max(SCALE.min, raw));
  return SCALE.increment * Math.round(clamped / SCALE.increment);
}

// The easier-path ceiling is a configured policy constant, not a derived value.
// See blueprint §4.3: EAP saturates when nothing is missed, so a perfect
// easier-path run estimates near theta 2.6 whatever the item difficulties, and
// no monotone map reproduces College Board's 600-630 administrative cap.
export function easyPathCeiling(sectionId) {
  const value = EASY_PATH_CEILING[sectionId];
  if (!Number.isFinite(value)) throw new Error(`unknown section ${sectionId}`);
  return value;
}

export function ceilingWithinBand(sectionId) {
  const value = easyPathCeiling(sectionId);
  return value >= EASY_PATH_CEILING_BAND.min && value <= EASY_PATH_CEILING_BAND.max;
}

function responses(bank, answers) {
  return (bank || [])
    .filter((question) => question.scored !== false)
    .map((question) => ({
      item: question,
      correct: gradeQuestion(question, answers ? answers[question.id] : null),
    }));
}

function perfectResponses(banks) {
  return banks
    .flat()
    .filter((question) => question.scored !== false)
    .map((question) => ({ item: question, correct: true }));
}

export function easyPathMaximum(sectionId, m1Bank, m2EasyBank, anchorTable = SCALE.thetaAnchors) {
  return scaledFromTheta(sectionId, estimateTheta(perfectResponses([m1Bank, m2EasyBank])).theta, anchorTable);
}

export function hardPathMaximum(sectionId, m1Bank, m2HardBank, anchorTable = SCALE.thetaAnchors) {
  return scaledFromTheta(sectionId, estimateTheta(perfectResponses([m1Bank, m2HardBank])).theta, anchorTable);
}

export function sectionScore(sectionId, m1Bank, m1Answers, tier, m2Bank, m2Answers, { anchors = SCALE.thetaAnchors } = {}) {
  const config = sectionConfig(sectionId);
  if (tier !== "easy" && tier !== "hard") throw new Error(`unknown module 2 tier ${tier}`);

  const combined = [...responses(m1Bank, m1Answers), ...responses(m2Bank, m2Answers)];
  const { theta, sd } = estimateTheta(combined);
  const rawScaled = scaledFromTheta(sectionId, theta, anchors);
  const ceiling = tier === "easy" ? easyPathCeiling(sectionId) : null;

  const capped = ceiling !== null && rawScaled > ceiling;
  const scaled = capped ? ceiling : rawScaled;

  return {
    theta,
    sd,
    rawScaled,
    ceiling,
    scaled,
    capped,
    tier,
    costOfRoute: capped ? rawScaled - ceiling : 0,
    correctScored: combined.filter((entry) => entry.correct).length,
    scoredCount: config.scoredPerModule * 2,
  };
}

export function totalScore(rwResult, mathResult) {
  return rwResult.scaled + mathResult.scaled;
}

function logitContribution(theta, item, correct) {
  const { a, b, c } = item.irt;
  const raw = c + (1 - c) / (1 + Math.exp(-a * (theta - b)));
  // Clamped so the (1 - p) denominator cannot blow up on a near-certain item.
  const p = Math.min(Math.max(raw, 1e-6), 1 - 1e-6);
  // The 3PL score function: the gradient of this item's log-likelihood with
  // respect to theta, in logit units. It is the right quantity for "how far did
  // this response move the estimate" because it is signed by correctness,
  // scales with discrimination a, and grows with surprise -- a missed easy
  // high-discrimination item produces a far larger negative value than a
  // missed hard low-discrimination one, which is the blueprint's central point.
  // A plain log-likelihood term cannot serve here: log(p) and log(1 - p) are
  // both negative, so every response would read as a downward contribution.
  const r = correct ? 1 : 0;
  return (a * (r - p) * (p - c)) / ((1 - p) * (1 - c));
}

export function itemContributions(theta, bank, answers) {
  return (bank || []).map((question) => {
    const scored = question.scored !== false;
    const correct = gradeQuestion(question, answers ? answers[question.id] : null);
    return {
      questionId: question.id,
      slot: question.slot,
      difficulty: question.difficulty,
      domain: question.domain,
      skill: question.skill,
      correct,
      scored,
      logits: scored ? logitContribution(theta, question, correct) : 0,
      information: scored ? information(theta, question) : 0,
    };
  });
}
