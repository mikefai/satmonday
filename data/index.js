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

const BANK_KEYS = Object.freeze({
  rw: { m1: "rw-m1", easy: "rw-m2-easy", hard: "rw-m2-hard" },
  math: { m1: "math-m1", easy: "math-m2-easy", hard: "math-m2-hard" },
});

export function bankFor(sectionId, tier) {
  const section = BANK_KEYS[sectionId];
  if (!section) throw new Error(`unknown section ${sectionId}`);
  const key = section[tier];
  if (!key) throw new Error(`unknown tier ${tier} for section ${sectionId}`);
  return BANKS[key];
}

export function moduleBankByKey(banks, moduleKey, routes) {
  const [sectionId, moduleNumber] = moduleKey.split("-");
  if (moduleNumber === "m1") return banks[`${sectionId}-m1`];
  const tier = routes ? routes[sectionId] : null;
  if (tier !== "easy" && tier !== "hard") {
    throw new Error(`module 2 tier for ${sectionId} has not been routed yet`);
  }
  return banks[`${sectionId}-m2-${tier}`];
}
