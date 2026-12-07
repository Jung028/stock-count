import { askClaude, CLAUDE_MODEL, type AskClaude } from "~/shared/infrastructure/claude-json";
import { readingKey, withSavedReading } from "~/shared/infrastructure/ai-reading-cache";
import { listAliases } from "~/features/stock/infrastructure/stock-item-repository";
import type { ParsedLine, TextParser } from "~/features/count/domain/types";

/** A stock item as Claude sees it: the name to use, its unit and what else people call it. */
export interface KnownItem {
  name: string;
  unit: string;
  otherNames: string[];
}

const COUNT_SCHEMA = {
  type: "object",
  properties: {
    lines: {
      type: "array",
      items: {
        type: "object",
        properties: {
          name: { type: "string" },
          quantity: { type: "number" },
          unit: { type: "string" },
          heard: { type: "string" },
        },
        required: ["name", "quantity", "unit", "heard"],
        additionalProperties: false,
      },
    },
  },
  required: ["lines"],
  additionalProperties: false,
};

export function countPrompt(text: string, known: KnownItem[]): string {
  const list = known.length
    ? known.map((item) => `- ${item.name} (${item.unit}${item.otherNames.length ? `; also called: ${item.otherNames.join(", ")}` : ""})`).join("\n")
    : "(none yet)";
  return `Someone in a café is counting stock out loud. The words below came from the phone's speech recognition, so names may be misheard (for example "copy powder" for "Kopi Powder", "condense milk" for "Condensed Milk").

Their stock items:
${list}

Turn the words into one line per item counted.
- name: when the words plausibly mean one of their stock items (by name, other name or sound), use that item's name exactly as written above. Otherwise write the item name as they meant it, tidied up.
- quantity: a number. Turn spoken numbers into digits ("sixteen" is 16, "half" is 0.5, "one and a half" is 1.5).
- unit: the unit they said, singular (pack, tin, carton, kg, bottle). If they said none, use the item's unit from the list, or "each".
- heard: the exact words this line came from.
- When they correct themselves ("two, sorry, three cartons"), keep only the last value.
- Leave out filler words, chatter and anything that isn't a count.

The words:
"""${text}"""`;
}

/** Checks Claude's reply and keeps only usable lines. Throws when the reply isn't the expected shape. */
export function parseCountReading(json: string): ParsedLine[] {
  const data = JSON.parse(json) as { lines?: unknown };
  if (!Array.isArray(data.lines)) throw new Error("Claude's reading had no lines.");
  return data.lines.flatMap((raw): ParsedLine[] => {
    const line = raw as Partial<Record<"name" | "unit" | "heard", unknown>> & { quantity?: unknown };
    const name = typeof line.name === "string" ? line.name.trim() : "";
    const quantity = typeof line.quantity === "number" && Number.isFinite(line.quantity) ? line.quantity : -1;
    if (!name || quantity < 0) return [];
    return [{ name, quantity, unit: typeof line.unit === "string" ? line.unit.trim() : "", heard: typeof line.heard === "string" ? line.heard.trim() : "" }];
  });
}

/** Reads spoken words into count lines. The same words with the same stock list are read once and saved. */
export async function readCount(text: string, known: KnownItem[], ask: AskClaude = askClaude): Promise<ParsedLine[]> {
  const prompt = countPrompt(text, known);
  return withSavedReading(readingKey("voice-count", CLAUDE_MODEL, prompt, new Uint8Array()), "voice-count", () => ask(prompt, COUNT_SCHEMA), parseCountReading);
}

export const aiTextParser: TextParser = async (text, items) => {
  const aliases = await listAliases();
  return readCount(
    text,
    items.map((item) => ({ name: item.name, unit: item.unit, otherNames: aliases.get(item.id) ?? [] })),
  );
};
