import { afterAll, beforeAll, expect, test } from "bun:test";
import { runMigrations, sql } from "~/shared/infrastructure/db";
import { readCount } from "~/features/count/infrastructure/ai-text-parser";

beforeAll(async () => {
  await runMigrations();
  await sql`delete from ai_readings where kind = 'voice-count'`;
});

afterAll(async () => {
  await sql`delete from ai_readings where kind = 'voice-count'`;
});

test("the same words are read by Claude once; saying them again uses the saved reply", async () => {
  let asked = 0;
  const ask = async () => {
    asked++;
    return JSON.stringify({ lines: [{ name: "Kopi Powder", quantity: 16, unit: "pack", heard: "copy powder sixteen packs" }] });
  };
  const known = [{ name: "Kopi Powder", unit: "pack", otherNames: [] }];
  const first = await readCount("copy powder sixteen packs", known, ask);
  const second = await readCount("copy powder sixteen packs", known, ask);
  expect(asked).toBe(1);
  expect(second).toEqual(first);
  expect(first[0]).toEqual({ name: "Kopi Powder", quantity: 16, unit: "pack", heard: "copy powder sixteen packs" });
});
