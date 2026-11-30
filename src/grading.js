// Exact-rational grading for student-produced responses; choice-id matching for MCQ.
export function normalize(input) {
  if (input === null || input === undefined) return "";
  return String(input).replace(/\u2212/g, "-").replace(/\s+/g, " ").trim();
}

function gcd(a, b) {
  a = a < 0n ? -a : a;
  b = b < 0n ? -b : b;
  while (b !== 0n) [a, b] = [b, a % b];
  return a === 0n ? 1n : a;
}

function reduce(numerator, denominator) {
  if (denominator === 0n) return null;
  if (denominator < 0n) {
    numerator = -numerator;
    denominator = -denominator;
  }
  const divisor = gcd(numerator, denominator);
  return { numerator: numerator / divisor, denominator: denominator / divisor };
}

export function canonicalSpr(numerator, denominator) {
  const reduced = reduce(BigInt(numerator), BigInt(denominator));
  if (!reduced) return "0";
  if (reduced.denominator === 1n) return String(reduced.numerator);
  return `${reduced.numerator}/${reduced.denominator}`;
}

const INTEGER_RE = /^-?\d+$/;
const FRACTION_RE = /^(-?\d+)\s*\/\s*(\d+)$/;
const MIXED_RE = /^(-?\d+)\s+(\d+)\s*\/\s*(\d+)$/;
const DECIMAL_RE = /^(-?\d*)\.(\d+)$/;

export function parseSpr(input) {
  const value = normalize(input);
  if (value === "") return null;

  if (INTEGER_RE.test(value)) {
    return reduce(BigInt(value), 1n);
  }

  const fraction = value.match(FRACTION_RE);
  if (fraction) {
    const denominator = BigInt(fraction[2]);
    if (denominator === 0n) return null;
    return reduce(BigInt(fraction[1]), denominator);
  }

  const mixed = value.match(MIXED_RE);
  if (mixed) {
    const denominator = BigInt(mixed[3]);
    if (denominator === 0n) return null;
    const negative = mixed[1].startsWith("-");
    const whole = BigInt(mixed[1].replace("-", ""));
    const part = BigInt(mixed[2]);
    const numerator = whole * denominator + part;
    return reduce(negative ? -numerator : numerator, denominator);
  }

  const decimal = value.match(DECIMAL_RE);
  if (decimal) {
    const digits = decimal[2];
    const denominator = 10n ** BigInt(digits.length);
    const wholeText = decimal[1] === "" || decimal[1] === "-" ? "0" : decimal[1];
    const negative = wholeText.startsWith("-") || decimal[1] === "-";
    const numerator = BigInt(wholeText.replace("-", "")) * denominator + BigInt(digits);
    return reduce(negative ? -numerator : numerator, denominator);
  }

  return null;
}

export function gradeMcq(question, response) {
  const value = normalize(response).toUpperCase();
  if (value === "") return false;
  return value === String(question.answer.choiceId).toUpperCase();
}

export function gradeSpr(question, response) {
  const parsed = parseSpr(response);
  if (!parsed) return false;
  const key = reduce(BigInt(question.answer.numerator), BigInt(question.answer.denominator));
  if (!key) return false;
  return parsed.numerator === key.numerator && parsed.denominator === key.denominator;
}

export function gradeQuestion(question, response) {
  if (response === null || response === undefined || normalize(response) === "") return false;
  if (!question || !question.answer) return false;
  if (question.type === "mcq") return gradeMcq(question, response);
  if (question.type === "spr") return gradeSpr(question, response);
  return false;
}
