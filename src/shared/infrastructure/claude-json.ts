import Anthropic from "@anthropic-ai/sdk";
import { anthropicApiKey } from "./anthropic-key";

export const CLAUDE_MODEL = "claude-opus-5-5";

/** Sends one prompt and gets back JSON text that follows `schema`. */
export type AskClaude = (prompt: string, schema: Record<string, unknown>) => Promise<string>;

/**
 * Asks Claude for JSON in a fixed shape (structured outputs). Effort is low: these are short,
 * quick readings someone is waiting for. If Claude declines, the server re-runs the request on
 * a fallback model; if every model declines, this throws so the caller can use its rules parser.
 */
export const askClaude: AskClaude = async (prompt, schema) => {
  const client = new Anthropic({ apiKey: anthropicApiKey() });
  const response = await client.beta.messages.create({
    model: CLAUDE_MODEL,
    max_tokens: 16000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "low", format: { type: "json_schema", schema } },
    messages: [{ role: "user", content: prompt }],
  });
  if (response.stop_reason === "refusal") throw new Error("Claude declined to read this.");
  if (response.stop_reason === "max_tokens") throw new Error("Claude's reply was cut off.");
  const text = response.content.find((block) => block.type === "text");
  if (!text || text.type !== "text") throw new Error("Claude's reply had no text.");
  return text.text;
};
