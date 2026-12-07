import { createHash } from "node:crypto";
import { sql } from "./db";

/** A fingerprint of one AI reading: the same file, read the same way, gets the same key. */
export function readingKey(kind: string, model: string, prompt: string, file: Uint8Array): string {
  return createHash("sha256").update(`${kind}\n${model}\n${prompt}\n`).update(file).digest("hex");
}

/**
 * Answers from the saved reply when this file was read before; otherwise calls `read` once and saves its reply,
 * but only when `parse` accepts it, so a bad reply is retried next time.
 */
export async function withSavedReading<T>(key: string, kind: string, read: () => Promise<string>, parse: (text: string) => T): Promise<T> {
  const [saved] = await sql`select response from ai_readings where key = ${key}`;
  if (saved) return parse(saved.response as string);
  const text = await read();
  const parsed = parse(text);
  await sql`insert into ai_readings (key, kind, response) values (${key}, ${kind}, ${text}) on conflict (key) do nothing`;
  return parsed;
}
