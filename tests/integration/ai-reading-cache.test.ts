import { afterAll, beforeAll, expect, test } from "bun:test";
import { sql, runMigrations } from "~/shared/infrastructure/db";
import { readingKey, withSavedReading } from "~/shared/infrastructure/ai-reading-cache";
import { readCateringPdf } from "~/features/catering/infrastructure/ai-catering-reader";

beforeAll(async () => {
  await runMigrations();
  await sql`delete from ai_readings`;
});

afterAll(async () => {
  await sql`drop table if exists ai_readings`;
});

test("readingKey changes with the file and with the prompt", () => {
  const file = new Uint8Array([1, 2, 3]);
  expect(readingKey("catering", "m", "p", file)).toBe(readingKey("catering", "m", "p", new Uint8Array([1, 2, 3])));
  expect(readingKey("catering", "m", "p", file)).not.toBe(readingKey("catering", "m", "p2", file));
  expect(readingKey("catering", "m", "p", file)).not.toBe(readingKey("catering", "m", "p", new Uint8Array([1, 2, 4])));
});

test("withSavedReading calls the reader once, then answers from the saved reply", async () => {
  let calls = 0;
  const read = async () => {
    calls += 1;
    return '{"ok":1}';
  };
  const parse = (text: string) => JSON.parse(text) as { ok: number };
  expect(await withSavedReading("k1", "catering", read, parse)).toEqual({ ok: 1 });
  expect(await withSavedReading("k1", "catering", read, parse)).toEqual({ ok: 1 });
  expect(calls).toBe(1);
});

test("a reply that does not parse is not saved", async () => {
  let calls = 0;
  const read = async () => {
    calls += 1;
    return "not json";
  };
  const parse = (text: string) => JSON.parse(text) as unknown;
  await expect(withSavedReading("k2", "catering", read, parse)).rejects.toThrow();
  await expect(withSavedReading("k2", "catering", read, parse)).rejects.toThrow();
  expect(calls).toBe(2);
});

test("readCateringPdf reads the same PDF from the API only once", async () => {
  const realFetch = globalThis.fetch;
  const realKey = process.env.ANTHROPIC_API_KEY;
  let calls = 0;
  process.env.ANTHROPIC_API_KEY = "test-key";
  globalThis.fetch = (async () => {
    calls += 1;
    return new Response(JSON.stringify({ content: [{ text: '{"orderRef":"R1","date":"2026-12-08","lines":[{"dish":"Laksa","qty":7}]}' }] }));
  }) as unknown as typeof fetch;
  try {
    const pdf = new TextEncoder().encode("%PDF-1.4 fake");
    expect((await readCateringPdf(pdf)).lines).toEqual([{ dish: "Laksa", qty: 7 }]);
    expect((await readCateringPdf(pdf)).lines).toEqual([{ dish: "Laksa", qty: 7 }]);
    expect(calls).toBe(1);
  } finally {
    globalThis.fetch = realFetch;
    if (realKey === undefined) delete process.env.ANTHROPIC_API_KEY;
    else process.env.ANTHROPIC_API_KEY = realKey;
  }
});
