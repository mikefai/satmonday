import { text, notes } from "../../src/blocks.js";

const ACCESSIBLE_SVG = (inner) =>
  `<svg xmlns="http://www.w3.org/2000/svg" role="img"><title>Figure</title><desc>${inner}</desc></svg>`;

function toSpr(item) {
  const converted = { ...item, type: "spr" };
  delete converted.choices;
  converted.answer = { kind: "spr", numerator: 5n, denominator: 2n, canonical: "5/2" };
  return converted;
}

export function brokenVariants() {
  return [
    {
      name: "wrong-domain-for-slot",
      mutate: (bank) => { bank[0].domain = "InformationAndIdeas"; return bank; },
    },
    {
      name: "wrong-skill-for-slot",
      mutate: (bank) => { bank[0].skill = "Transitions"; return bank; },
    },
    {
      name: "wrong-type-for-slot",
      mutate: (bank) => { bank[0] = toSpr(bank[0]); return bank; },
    },
    {
      name: "pretest-not-medium",
      mutate: (bank) => {
        bank[7].difficulty = "hard";
        bank[7].irt = { ...bank[7].irt, b: 1.6 };
        return bank;
      },
    },
    {
      name: "b-outside-band",
      mutate: (bank) => {
        const easy = bank.find((q) => q.scored && q.difficulty === "easy");
        easy.irt = { ...easy.irt, b: 0 };
        return bank;
      },
    },
    {
      name: "a-out-of-range",
      mutate: (bank) => { bank[0].irt = { ...bank[0].irt, a: 2.5 }; return bank; },
    },
    {
      name: "spr-with-nonzero-c",
      mutate: (bank) => {
        const spr = toSpr(bank[0]);
        spr.irt = { ...spr.irt, c: 0.25 };
        bank[0] = spr;
        return bank;
      },
    },
    {
      name: "mcq-without-four-choices",
      mutate: (bank) => { bank[0].choices = bank[0].choices.slice(0, 3); return bank; },
    },
    {
      name: "missing-teaching-key",
      mutate: (bank) => { delete bank[0].teaching.trap; return bank; },
    },
    {
      name: "empty-blocks",
      mutate: (bank) => { bank[0].blocks = []; return bank; },
    },
    {
      name: "rw-text-too-short",
      mutate: (bank) => { bank[0].blocks = [text("A stem far below the minimum.")]; return bank; },
    },
    {
      name: "rw-text-too-long",
      mutate: (bank) => { bank[0].blocks = [text("padding ".repeat(160))]; return bank; },
    },
    {
      name: "duplicate-choice-text",
      mutate: (bank) => {
        bank[0].choices = bank[0].choices.map((choice, index) =>
          index === 2 ? { ...choice, blocks: [text(bank[0].choices[0].blocks[0].value)] } : choice);
        return bank;
      },
    },
    {
      name: "canonical-leaked-in-svg",
      mutate: (bank) => {
        bank[0].diagram = {
          svg: `<svg xmlns="http://www.w3.org/2000/svg" role="img"><title>Figure</title><desc>Given values</desc><text x="0" y="0">${bank[0].answer.canonical}</text></svg>`,
          caption: "Given values",
        };
        return bank;
      },
    },
    {
      name: "canonical-leaked-in-desc",
      mutate: (bank) => {
        bank[0].diagram = { svg: ACCESSIBLE_SVG(`The solved value is ${bank[0].answer.canonical}`), caption: "Given values" };
        return bank;
      },
    },
    {
      name: "canonical-leaked-in-caption",
      mutate: (bank) => {
        bank[0].diagram = { svg: ACCESSIBLE_SVG("Given values"), caption: `The value is ${bank[0].answer.canonical}` };
        return bank;
      },
    },
    {
      name: "duplicate-stimulus",
      mutate: (bank) => { bank[1].stimulus = bank[0].stimulus; return bank; },
    },
    {
      name: "duplicate-id",
      mutate: (bank) => { bank[1].id = bank[0].id; return bank; },
    },
    {
      name: "missing-irt",
      mutate: (bank) => { delete bank[0].irt; return bank; },
    },
    {
      name: "negative-slot",
      mutate: (bank) => { bank[0].slot = -1; bank[0].number = -1; return bank; },
    },
    {
      name: "notes-too-few-bullets",
      mutate: (bank) => {
        const rs = bank.findIndex((q) => q.skill === "RhetoricalSynthesis");
        bank[rs].blocks = [bank[rs].blocks[0], notes(["first note", "second note", "third note"])];
        return bank;
      },
    },
    {
      name: "notes-too-many-bullets",
      mutate: (bank) => {
        const rs = bank.findIndex((q) => q.skill === "RhetoricalSynthesis");
        bank[rs].blocks = [bank[rs].blocks[0], notes(["n1 one", "n2 two", "n3 three", "n4 four", "n5 five", "n6 six", "n7 seven"])];
        return bank;
      },
    },
    {
      name: "unemphasized-pivot-word",
      mutate: (bank) => {
        bank[0].blocks = [
          text(
            "A sufficiently long reading and writing stimulus for the item supplies " +
            "background context, one stated claim, a piece of supporting evidence, and the stem ends with least",
          ),
        ];
        return bank;
      },
    },
  ];
}
