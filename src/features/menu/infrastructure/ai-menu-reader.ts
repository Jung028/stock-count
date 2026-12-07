import { askClaude, CLAUDE_MODEL, type AskClaude } from "~/shared/infrastructure/claude-json";
import { readingKey, withSavedReading } from "~/shared/infrastructure/ai-reading-cache";
import { RECIPE_MEASURES, type RecipeMeasure } from "~/features/menu/domain/units";
import type { ParsedMenuItem } from "~/features/menu/domain/parse-menu-text";

const MENU_SCHEMA = {
  type: "object",
  properties: {
    items: {
      type: "array",
      items: {
        type: "object",
        properties: {
          name: { type: "string" },
          ingredients: {
            type: "array",
            items: {
              type: "object",
              properties: {
                name: { type: "string" },
                amount: { anyOf: [{ type: "number" }, { type: "null" }] },
                measure: { type: "string", enum: RECIPE_MEASURES },
                heard: { type: "string" },
              },
              required: ["name", "amount", "measure", "heard"],
              additionalProperties: false,
            },
          },
        },
        required: ["name", "ingredients"],
        additionalProperties: false,
      },
    },
  },
  required: ["items"],
  additionalProperties: false,
};

export function menuPrompt(text: string, stockNames: string[], menuNames: string[]): string {
  return `Someone in a café is describing menu items and what goes in each, by voice or typed. Spoken words came from the phone's speech recognition, so names may be misheard (for example "copy powder" for "Kopi Powder").

Their stock items: ${stockNames.join(", ") || "(none yet)"}
Existing menu items: ${menuNames.join(", ") || "(none yet)"}

Turn the words into menu items, each with its ingredients for one serving.
- Item name: if it plausibly means an existing menu item, use that name exactly. Otherwise write the name as they meant it, tidied up.
- Ingredient name: if it plausibly means one of their stock items (by name or sound), use that stock item's name exactly. Otherwise write it as they meant it.
- amount: a number ("twenty" is 20, "half" is 0.5), or null if they gave none.
- measure: g, kg, ml or L for weights and volumes ("mil" and "mils" are ml); "each" for counted pieces; "unit" for whole packs, tins or bottles, or when they gave none.
- heard: the exact words this ingredient came from.
- When they correct themselves, keep only the last value. Leave out filler words and chatter.

The words:
"""${text}"""`;
}

/** Checks Claude's reply and keeps only usable items and ingredients. Throws when the reply isn't the expected shape. */
export function parseMenuReading(json: string): ParsedMenuItem[] {
  const data = JSON.parse(json) as { items?: unknown };
  if (!Array.isArray(data.items)) throw new Error("Claude's reading had no items.");
  return data.items.flatMap((raw): ParsedMenuItem[] => {
    const item = raw as { name?: unknown; ingredients?: unknown };
    const name = typeof item.name === "string" ? item.name.trim() : "";
    if (!name) return [];
    const ingredients = (Array.isArray(item.ingredients) ? item.ingredients : []).flatMap((rawLine) => {
      const line = rawLine as { name?: unknown; amount?: unknown; measure?: unknown };
      const lineName = typeof line.name === "string" ? line.name.trim() : "";
      const measure = RECIPE_MEASURES.find((entry) => entry === line.measure);
      if (!lineName || !measure) return [];
      const amount = typeof line.amount === "number" && Number.isFinite(line.amount) && line.amount >= 0 ? line.amount : null;
      return [{ name: lineName, amount, measure: measure as RecipeMeasure }];
    });
    return [{ name, ingredients }];
  });
}

/** Reads spoken or typed menu words into items. The same words with the same names are read once and saved. */
export async function readMenuText(text: string, stockNames: string[], menuNames: string[], ask: AskClaude = askClaude): Promise<ParsedMenuItem[]> {
  const prompt = menuPrompt(text, stockNames, menuNames);
  return withSavedReading(readingKey("voice-menu", CLAUDE_MODEL, prompt, new Uint8Array()), "voice-menu", () => ask(prompt, MENU_SCHEMA), parseMenuReading);
}
