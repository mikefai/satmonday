// DOM-free content schema. Rendering lives in src/render.js.
export const BLOCK_KINDS = Object.freeze(["tex", "text", "table", "notes"]);

export const tex = (parts) => ({ kind: "tex", value: String.raw(parts) });
export const text = (value) => ({ kind: "text", value: String(value) });
export const table = (value) => ({ kind: "table", value });
export const notes = (rows) => ({ kind: "notes", value: rows });

export function deepFreeze(value) {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    for (const child of Object.values(value)) deepFreeze(child);
    Object.freeze(value);
  }
  return value;
}

const WORD_RE = /[A-Za-z\u00C0-\u024F]+(?:['’\-][A-Za-z\u00C0-\u024F]+)*|\d+(?:\.\d+)?/g;

function countStringWords(value) {
  return (String(value).match(WORD_RE) || []).length;
}

export function countWords(blocks) {
  let total = 0;
  for (const block of blocks || []) {
    if (!block || typeof block !== "object") continue;
    if (block.kind === "text") total += countStringWords(block.value);
    else if (block.kind === "notes") {
      for (const row of block.value || []) total += countStringWords(row);
    } else if (block.kind === "table") {
      const t = block.value || {};
      for (const cell of t.head || []) total += countStringWords(cell);
      for (const row of t.rows || []) for (const cell of row) total += countStringWords(cell);
    }
    // tex blocks contribute zero: math is not prose and must not inflate the
    // 25-150 word passage window that bounds Reading & Writing items.
  }
  return total;
}

export function validateBlock(block) {
  const errors = [];
  if (!block || typeof block !== "object") return ["block is not an object"];
  if (!BLOCK_KINDS.includes(block.kind)) return [`unknown block kind ${JSON.stringify(block.kind)}`];

  if (block.kind === "tex" || block.kind === "text") {
    if (typeof block.value !== "string" || block.value.trim() === "") {
      errors.push(`${block.kind} block has an empty value`);
    }
    return errors;
  }

  if (block.kind === "notes") {
    if (!Array.isArray(block.value) || block.value.length === 0) {
      errors.push("notes block has no bullets");
      return errors;
    }
    block.value.forEach((row, index) => {
      if (typeof row !== "string" || row.trim() === "") {
        errors.push(`notes bullet ${index} is empty`);
      }
    });
    return errors;
  }

  // table
  const t = block.value;
  if (!t || typeof t !== "object") {
    errors.push("table block has no value object");
    return errors;
  }
  if (!Array.isArray(t.head) || t.head.length === 0) errors.push("table has no head row");
  if (!Array.isArray(t.rows) || t.rows.length === 0) errors.push("table has no body rows");
  if (t.caption !== undefined && (typeof t.caption !== "string" || t.caption.trim() === "")) {
    errors.push("table caption is empty");
  }
  if (Array.isArray(t.head) && Array.isArray(t.rows)) {
    t.rows.forEach((row, index) => {
      if (!Array.isArray(row)) {
        errors.push(`table row ${index} is not an array`);
      } else if (row.length !== t.head.length) {
        errors.push(`table row ${index} length ${row.length} does not match head length ${t.head.length}`);
      }
      for (const cell of row || []) {
        if (typeof cell !== "string" || cell.trim() === "") errors.push(`table row ${index} has an empty cell`);
      }
    });
    for (const cell of t.head) {
      if (typeof cell !== "string" || cell.trim() === "") errors.push("table head has an empty cell");
    }
  }
  return errors;
}

export function validateBlocks(blocks) {
  if (!Array.isArray(blocks) || blocks.length === 0) return ["blocks must be a non-empty array"];
  const errors = [];
  blocks.forEach((block, index) => {
    for (const message of validateBlock(block)) errors.push(`[${index}] ${message}`);
  });
  return errors;
}
