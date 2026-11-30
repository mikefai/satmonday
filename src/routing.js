import { estimateTheta } from "./irt.js";
import { gradeQuestion } from "./grading.js";
import { ROUTING, sectionConfig } from "./config.js";

function scoredResponses(bank, answers) {
  return bank
    .filter((question) => question.scored !== false)
    .map((question) => ({
      item: question,
      correct: gradeQuestion(question, answers ? answers[question.id] : null),
    }));
}

export function crossesRawThreshold(sectionId, correctScored) {
  const threshold = ROUTING.equivalentRawThreshold[sectionId];
  if (!threshold) throw new Error(`unknown section ${sectionId}`);
  return correctScored >= threshold.correct;
}

export function routeDetail(sectionId, module1Bank, answers) {
  const config = sectionConfig(sectionId);
  const cut = ROUTING.thetaCut[sectionId];
  if (!Number.isFinite(cut)) throw new Error(`no routing cut configured for ${sectionId}`);

  const responses = scoredResponses(module1Bank, answers);
  const { theta, sd } = estimateTheta(responses);
  const correctScored = responses.filter((entry) => entry.correct).length;

  return {
    route: theta >= cut ? "hard" : "easy",
    theta,
    sd,
    cut,
    correctScored,
    scoredCount: config.scoredPerModule,
    equivalentRaw: ROUTING.equivalentRawThreshold[sectionId],
    crossedByTheta: crossesRawThreshold(sectionId, correctScored),
  };
}

export function routeModule2(sectionId, module1Bank, answers) {
  return routeDetail(sectionId, module1Bank, answers).route;
}
