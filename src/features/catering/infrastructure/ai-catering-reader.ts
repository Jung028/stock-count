import { anthropicApiKey } from "~/shared/infrastructure/anthropic-key";
import { readingKey, withSavedReading } from "~/shared/infrastructure/ai-reading-cache";

const ANTHROPIC_MODEL = "claude-haiku-4-5";

const PROMPT = `This is a catering order (a PDF). Read only the order header and the order summary list, never customer names, phone numbers or per-person labels. Reply with only a JSON object of the exact shape: {"orderRef": string, "date": "YYYY-MM-DD", "lines": [{"dish": string, "qty": number}]}. "date" is the delivery date. "lines" is one entry per dish in the summary with its total quantity. Reply with only the JSON object.`;

export type CateringReading = { orderRef: string; date: string; lines: { dish: string; qty: number }[] };

export function parseCateringReading(text: string): CateringReading {
  const match = /\{[\s\S]*\}/.exec(text);
  if (!match) throw new Error("Could not read the order: no JSON in the reply");
  const parsed = JSON.parse(match[0]) as { orderRef?: unknown; date?: unknown; lines?: unknown };
  if (typeof parsed.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(parsed.date)) throw new Error("Could not read the order date");
  const lines = (Array.isArray(parsed.lines) ? parsed.lines : [])
    .map((line: { dish?: unknown; qty?: unknown }) => ({ dish: String(line.dish ?? "").trim(), qty: Number(line.qty) }))
    .filter((line) => line.dish !== "" && Number.isFinite(line.qty) && line.qty > 0);
  return { orderRef: typeof parsed.orderRef === "string" ? parsed.orderRef : "", date: parsed.date, lines };
}

/** Reads a catering order PDF. The same file is only ever sent to the AI once; later reads use the saved reply. */
export async function readCateringPdf(pdf: Uint8Array): Promise<CateringReading> {
  return withSavedReading(readingKey("catering", ANTHROPIC_MODEL, PROMPT, pdf), "catering", () => askForReading(pdf), parseCateringReading);
}

async function askForReading(pdf: Uint8Array): Promise<string> {
  const apiKey = anthropicApiKey();

  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "content-type": "application/json", "x-api-key": apiKey, "anthropic-version": "2023-06-01" },
    body: JSON.stringify({
      model: ANTHROPIC_MODEL,
      max_tokens: 2048,
      messages: [
        {
          role: "user",
          content: [
            { type: "document", source: { type: "base64", media_type: "application/pdf", data: Buffer.from(pdf).toString("base64") } },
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
