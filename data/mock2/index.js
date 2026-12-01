import { RW_M1 } from "./rw-m1.js";
import { RW_M2E } from "./rw-m2-easy.js";
import { RW_M2H } from "./rw-m2-hard.js";
import { MATH_M1 } from "./math-m1.js";
import { MATH_M2E } from "./math-m2-easy.js";
import { MATH_M2H } from "./math-m2-hard.js";
import { deepFreeze } from "../../src/blocks.js";

// Mock Exam 2. Same key shape as data/index.js so src/bank-resolve.js works
// unchanged for either mock.
export const MOCK_BANKS = deepFreeze({
  "rw-m1": RW_M1,
  "rw-m2-easy": RW_M2E,
  "rw-m2-hard": RW_M2H,
  "math-m1": MATH_M1,
  "math-m2-easy": MATH_M2E,
  "math-m2-hard": MATH_M2H,
});

export const MOCK2_ALL_ITEMS = deepFreeze(Object.values(MOCK_BANKS).flat());
