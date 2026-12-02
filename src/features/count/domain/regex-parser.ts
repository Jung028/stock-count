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
  half: 0.5,
};

const CLAUSE_PATTERN = /^(?<qty>[a-z]+|\d+(?:\.\d+)?)\s+(?:(?:a|an)\s+)?(?<unit>[a-z]+)\s+of\s+(?<name>.+)$/i;

function parseQuantity(word: string): number | null {
  if (/^\d+(?:\.\d+)?$/.test(word)) return Number(word);
  return NUMBER_WORDS[word.toLowerCase()] ?? null;
}

function singularize(unit: string): string {
  return unit.toLowerCase().endsWith("s") ? unit.slice(0, -1) : unit;
}

export function parseTextRegex(text: string): ParsedLine[] {
  const lines: ParsedLine[] = [];
  for (const clause of text.split(/\s+and\s+/i)) {
    const trimmed = clause.trim();
    if (trimmed === "") continue;
    const match = CLAUSE_PATTERN.exec(trimmed);
    const qty = match?.groups?.qty;
    const unit = match?.groups?.unit;
    const name = match?.groups?.name;
    if (qty === undefined || unit === undefined || name === undefined) continue;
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
