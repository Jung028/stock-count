import type { ParsedLine } from "~/features/count/domain/types";

const NUMBER_WORDS: Record<string, number> = {
  zero: 0,
  a: 1,
  an: 1,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
  half: 0.5,
};

const CLAUSE_PATTERN = /^(?<qty>[a-z]+|\d+(?:\.\d+)?)\s+(?:(?:a|an)\s+)?(?<unit>[a-z]+)\s+of\s+(?<name>.+)$/i;

function parseQuantity(word: string): number | null {
  if (/^\d+(?:\.\d+)?$/.test(word)) return Number(word);
  return NUMBER_WORDS[word.toLowerCase()] ?? null;
}

/** "twenty four" → 24. Only tens followed by a single digit word combine. */
function parseNumberWords(words: string[]): number | null {
  if (words.length === 1) return parseQuantity(words[0] ?? "");
  if (words.length !== 2) return null;
  const tens = parseQuantity(words[0] ?? "");
  const ones = parseQuantity(words[1] ?? "");
  if (tens === null || ones === null || tens < 20 || tens % 10 !== 0 || ones < 1 || ones > 9) return null;
  return tens + ones;
}

/** "kopi powder, sixteen packs" or "condensed milk 5 tins": the name first, then how many and the unit. */
function parseNameFirst(clause: string): ParsedLine | null {
  const tokens = clause.replace(/,/g, " ").trim().split(/\s+/);
  for (const size of [2, 1]) {
    if (tokens.length < size + 2) continue;
    const unit = tokens[tokens.length - 1] ?? "";
    const quantity = parseNumberWords(tokens.slice(-1 - size, -1));
    const name = tokens.slice(0, -1 - size).join(" ");
    if (quantity === null || !/^[a-z]+$/i.test(unit) || name === "" || ["a", "an"].includes(tokens[tokens.length - 1 - size] ?? "")) continue;
    return { name, quantity, unit: singularize(unit) };
  }
  return null;
}

function singularize(unit: string): string {
  return unit.toLowerCase().endsWith("s") ? unit.slice(0, -1) : unit;
}

export function parseTextRegex(text: string): ParsedLine[] {
  const lines: ParsedLine[] = [];
  for (const clause of text.split(/\s+and\s+|[.;\n]+/i)) {
    const trimmed = clause.trim();
    if (trimmed === "") continue;
    const match = CLAUSE_PATTERN.exec(trimmed);
    const qty = match?.groups?.qty;
    const unit = match?.groups?.unit;
    const name = match?.groups?.name;
    if (qty === undefined || unit === undefined || name === undefined) {
      const nameFirst = parseNameFirst(trimmed);
      if (nameFirst) lines.push(nameFirst);
      continue;
    }
    const quantity = parseQuantity(qty);
    if (quantity === null) continue;
    lines.push({
      name: name.trim(),
      quantity,
      unit: singularize(unit),
    });
  }
  return lines;
}
