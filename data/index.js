import { RW_M1 } from "./rw-m1.js";
import { RW_M2E } from "./rw-m2-easy.js";
import { RW_M2H } from "./rw-m2-hard.js";
import { MATH_M1 } from "./math-m1.js";
import { MATH_M2E } from "./math-m2-easy.js";
import { MATH_M2H } from "./math-m2-hard.js";
import { deepFreeze } from "../src/blocks.js";

export const BANKS = deepFreeze({
  "rw-m1": RW_M1,
  "rw-m2-easy": RW_M2E,
  "rw-m2-hard": RW_M2H,
  "math-m1": MATH_M1,
  "math-m2-easy": MATH_M2E,
  "math-m2-hard": MATH_M2H,
});

export const ALL_ITEMS = deepFreeze(Object.values(BANKS).flat());

import { bankFor as resolveBankFor, moduleBankByKey as resolveModuleBankByKey } from "../src/bank-resolve.js";

// Backwards-compatible wrappers for Mock 1. New code should use the generic
// resolvers in src/bank-resolve.js with an injected bank set.
export function bankFor(sectionId, tier) {
  return resolveBankFor(BANKS, sectionId, tier);
}

export function moduleBankByKey(banks, moduleKey, routes) {
  return resolveModuleBankByKey(banks, moduleKey, routes);
}
