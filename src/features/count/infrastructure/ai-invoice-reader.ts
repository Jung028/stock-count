import { anthropicApiKey } from "~/shared/infrastructure/anthropic-key";
import { readingKey, withSavedReading } from "~/shared/infrastructure/ai-reading-cache";
import type { ParsedLine } from "~/features/count/domain/types";

const ANTHROPIC_MODEL = "claude-haiku-4-5";

const PROMPT = `This is a supplier invoice (a photo or a PDF). Read it and reply with only a JSON object of the exact shape:
{"date": "YYYY-MM-DD", "lines": [{"name": string, "quantity": number, "unit": string}]}
"date" is the invoice date. "lines" is one entry per line item on the invoice. Reply with only the JSON object, nothing else.`;

export function parseInvoiceReading(responseText: string): { date: string; lines: ParsedLine[] } {
  const match = /\{[\s\S]*\}/.exec(responseText);
  if (!match) throw new Error("Anthropic response did not contain a JSON object");

  const parsed = JSON.parse(match[0]) as { date?: unknown; lines?: unknown };
  if (typeof parsed.date !== "string") throw new Error("Anthropic response JSON is missing a string \"date\"");
  if (!Array.isArray(parsed.lines)) throw new Error("Anthropic response JSON is missing a \"lines\" array");

  return { date: parsed.date, lines: parsed.lines as ParsedLine[] };
}

/** Reads an invoice photo or PDF. The same file is only ever sent to the AI once; later reads use the saved reply. */
export async function readInvoicePhoto(
  image: Uint8Array,
  mimeType: string,
): Promise<{ date: string; lines: ParsedLine[] }> {
  return withSavedReading(readingKey("invoice", ANTHROPIC_MODEL, `${mimeType}\n${PROMPT}`, image), "invoice", () => askForReading(image, mimeType), parseInvoiceReading);
}

async function askForReading(image: Uint8Array, mimeType: string): Promise<string> {
  const apiKey = anthropicApiKey();

  const data = Buffer.from(image).toString("base64");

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
      messages: [
        {
          role: "user",
          content: [
            mimeType === "application/pdf"
              ? { type: "document", source: { type: "base64", media_type: mimeType, data } }
              : { type: "image", source: { type: "base64", media_type: mimeType, data } },
            { type: "text", text: PROMPT },
          ],
        },
      ],
    }),
  });
  if (!response.ok) throw new Error(`Anthropic API error: ${response.status}`);

  const body = (await response.json()) as { content: { text: string }[] };
  return body.content[0]?.text ?? "";
}
