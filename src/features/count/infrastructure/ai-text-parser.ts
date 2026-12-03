import type { ParsedLine, TextParser } from "~/features/count/domain/types";
import type { StockItem } from "~/features/stock/domain/types";

const ANTHROPIC_MODEL = "claude-haiku-4-5";

function buildPrompt(text: string, items: StockItem[]): string {
  const knownNames = items.map((item) => item.name).join(", ");
  return `Known stock items: ${knownNames || "(none)"}.
Parse this stock count into a JSON array of lines, each {"name": string, "quantity": number, "unit": string}.
Reply with only the JSON array, nothing else.

Text: ${text}`;
}

function extractJsonArray(text: string): unknown {
  const match = /\[[\s\S]*\]/.exec(text);
  if (!match) throw new Error("Anthropic response did not contain a JSON array");
  return JSON.parse(match[0]);
}

export const aiTextParser: TextParser = async (text, items) => {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error("ANTHROPIC_API_KEY is not set");

  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: ANTHROPIC_MODEL,
      max_tokens: 1024,
      messages: [{ role: "user", content: buildPrompt(text, items) }],
    }),
  });
  if (!response.ok) throw new Error(`Anthropic API error: ${response.status}`);

  const data = (await response.json()) as { content: { text: string }[] };
  return extractJsonArray(data.content[0]?.text ?? "") as ParsedLine[];
};
