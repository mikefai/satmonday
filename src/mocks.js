import { deepFreeze } from "./blocks.js";

// A mock exam is a complete, self-contained bank set plus the storage keys and
// pretest positions that belong to it. Everything that differs between sittings
// lives here, so adding Mock 3 means adding one entry and six bank files.
//
// `pretestSlots` must differ between mocks. Students who sit both exams would
// otherwise learn where the unscored items sit and start treating those slots as
// disposable, which is the opposite of the real test's behaviour.
export const MOCKS = deepFreeze([
  {
    id: "mock-1",
    label: "Mock Exam 1",
    subtitle: "Foundations",
    dataDir: ".",
    storageKey: "satMonday.attempt.v1",
    historyKey: "satMonday.history.v1",
    // thetaAnchors are refit per bank: a perfect run on the harder path must land
    // at 800, and EAP shrinkage means the anchor has to match the actual bank.
    anchors: { rw: { min: -3.0609, max: 2.9787 }, math: { min: -3.009, max: 2.8813 } },
    pretestSlots: { rw: [8, 19], math: [7, 19] },
  },
  {
    id: "mock-2",
    label: "Mock Exam 2",
    subtitle: "Practice Test 11 difficulty",
    dataDir: "mock2",
    storageKey: "satMonday.attempt.mock2.v1",
    historyKey: "satMonday.history.mock2.v1",
    anchors: { rw: { min: -3.1144, max: 2.8513 }, math: { min: -2.9121, max: 2.729 } },
    pretestSlots: { rw: [5, 20], math: [9, 21] },
  },
]);

export const DEFAULT_MOCK_ID = "mock-1";

export function mockById(mockId) {
  const found = MOCKS.find((mock) => mock.id === mockId);
  if (!found) throw new Error(`unknown mock ${mockId}`);
  return found;
}
