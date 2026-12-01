// Bank resolution is shared by both mock exams. A "bank set" is a plain object
// keyed like { "rw-m1": [...], "rw-m2-easy": [...], ... } and is injected into
// the store, controller, results view and print builder. Keying by bank set
// rather than importing a single global bank keeps Mock 1 and Mock 2 fully
// independent: an attempt can only ever read the bank set it started on.
const BANK_KEYS = Object.freeze({
  rw: { m1: "rw-m1", easy: "rw-m2-easy", hard: "rw-m2-hard" },
  math: { m1: "math-m1", easy: "math-m2-easy", hard: "math-m2-hard" },
});

export function bankFor(banks, sectionId, tier) {
  const section = BANK_KEYS[sectionId];
  if (!section) throw new Error(`unknown section ${sectionId}`);
  const key = section[tier];
  if (!key) throw new Error(`unknown tier ${tier} for section ${sectionId}`);
  const bank = banks?.[key];
  if (!Array.isArray(bank)) throw new Error(`missing bank ${key}`);
  return bank;
}

export function moduleBankByKey(banks, moduleKey, routes) {
  const [sectionId, moduleNumber] = String(moduleKey).split("-");
  if (moduleNumber === "m1") return banks[`${sectionId}-m1`];
  const tier = routes ? routes[sectionId] : null;
  if (tier !== "easy" && tier !== "hard") {
    throw new Error(`module 2 tier for ${sectionId} has not been routed yet`);
  }
  return banks[`${sectionId}-m2-${tier}`];
}
