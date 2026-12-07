import type { RecipeMeasure } from "./units";

export interface ParsedIngredient {
  name: string;
  amount: number | null;
  measure: RecipeMeasure;
}

export interface ParsedMenuItem {
  name: string;
  ingredients: ParsedIngredient[];
}

const WORDS: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, fifteen: 15, twenty: 20, thirty: 30, forty: 40, fifty: 50,
  sixty: 60, seventy: 70, eighty: 80, ninety: 90, hundred: 100, "a hundred": 100,
};

const MEASURES: [RegExp, RecipeMeasure][] = [
  [/^(g|gram|grams|gm)$/i, "g"],
  [/^(kg|kilo|kilos|kilogram|kilograms)$/i, "kg"],
  [/^(ml|mil|mils|millilitre|millilitres|milliliter|milliliters)$/i, "ml"],
  [/^(l|litre|litres|liter|liters)$/i, "L"],
  [/^(each|x|pc|pcs|piece|pieces)$/i, "each"],
];

function measureOf(word: string | undefined): RecipeMeasure | null {
  if (!word) return null;
  return MEASURES.find(([pattern]) => pattern.test(word))?.[1] ?? null;
}

function numberOf(text: string): number | null {
  if (/^\d+(?:\.\d+)?$/.test(text)) return Number(text);
  const words = text.toLowerCase().split(/[\s-]+/).filter(Boolean);
  if (words.length === 0) return null;
  let total = 0;
  for (const word of words) {
    if (word === "a" || word === "and") continue;
    const value = WORDS[word];
    if (value === undefined) return null;
    total = value === 100 ? (total || 1) * 100 : total + value;
  }
  return total || null;
}

function parseIngredient(part: string): ParsedIngredient | null {
  const text = part.trim().replace(/\.$/, "");
  if (!text) return null;
  const tokens = text.split(/\s+/);
  // Look for "<number words or digits> <measure>?" at the end: "condensed milk 30 g", "fresh milk a hundred mil".
  for (let start = 1; start < tokens.length; start++) {
    const tail = tokens.slice(start);
    const unit = measureOf(tail[tail.length - 1]);
    const numberTokens = unit ? tail.slice(0, -1) : tail;
    const glued = /^(\d+(?:\.\d+)?)([a-z]+)$/i.exec(tail.join(""));
    if (tail.length === 1 && glued && measureOf(glued[2])) {
      return { name: tokens.slice(0, start).join(" "), amount: Number(glued[1]), measure: measureOf(glued[2]) ?? "unit" };
    }
    if (numberTokens.length === 0) continue;
    const amount = numberOf(numberTokens.join(" "));
    if (amount !== null) return { name: tokens.slice(0, start).join(" "), amount, measure: unit ?? "unit" };
  }
  return { name: text, amount: null, measure: "unit" };
}

/** Reads "Teh tarik: black tea 8 g, condensed milk 30 g" (one drink per line) into drinks and ingredients. */
export function parseMenuText(text: string): ParsedMenuItem[] {
  return text
    .split(/\r?\n|;(?=[^:]*:)/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [head, rest] = line.includes(":") ? [line.slice(0, line.indexOf(":")), line.slice(line.indexOf(":") + 1)] : [line, ""];
      const ingredients = rest
        .split(/,|\band\b/i)
        .map(parseIngredient)
        .filter((ingredient): ingredient is ParsedIngredient => ingredient !== null);
      return { name: head.trim(), ingredients };
    })
    .filter((item) => item.name !== "");
}
