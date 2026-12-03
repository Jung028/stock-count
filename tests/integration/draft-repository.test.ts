import { afterAll, beforeAll, expect, test } from "bun:test";
import { sql, runMigrations } from "~/shared/infrastructure/db";
import { confirm, get, save } from "~/features/count/infrastructure/draft-repository";
import type { NewDraft } from "~/features/stock/domain/types";

let itemId: number;

beforeAll(async () => {
  await runMigrations();
  const [supplier] = await sql`insert into suppliers (name) values ('Reuben Hills') returning id`;
  const [item] = await sql`
    insert into stock_items (name, unit, contents_measure, contents_size, supplier_id)
    values ('Oat milk', 'carton', 'ml', 1000, ${supplier.id})
    returning id
  `;
  itemId = Number(item.id);
});

afterAll(async () => {
  await sql`drop table if exists draft_lines, drafts cascade`;
  await sql`drop view if exists stock_on_hand`;
  await sql`drop table if exists movements, stock_item_aliases, stock_items, suppliers cascade`;
});

test("save() then get() round-trips a draft's lines", async () => {
  const draft: NewDraft = {
    id: crypto.randomUUID(),
    source: "count",
    lines: [
      { stockItemId: itemId, name: "oat milk", quantity: 2, cartonSize: 1, packSize: 1, resolution: "confirmed", skipped: false },
      { stockItemId: null, name: "durian", quantity: 1, cartonSize: 1, packSize: 1, resolution: "pending", skipped: false },
    ],
  };

  await save(draft);
  const found = await get(draft.id);

  expect(found?.id).toBe(draft.id);
  expect(found?.lines).toHaveLength(2);
  expect(found?.lines[0]).toEqual(draft.lines[0]);
  expect(found?.lines[1]).toEqual(draft.lines[1]);
});

test("saving again with a line removed drops it", async () => {
  const draft: NewDraft = {
    id: crypto.randomUUID(),
    source: "count",
    lines: [
      { stockItemId: itemId, name: "oat milk", quantity: 2, cartonSize: 1, packSize: 1, resolution: "confirmed", skipped: false },
      { stockItemId: null, name: "durian", quantity: 1, cartonSize: 1, packSize: 1, resolution: "pending", skipped: false },
    ],
  };
  await save(draft);

  await save({ id: draft.id, source: draft.source, lines: draft.lines.filter((line) => line.name === "oat milk") });
  const found = await get(draft.id);

  expect(found?.lines).toHaveLength(1);
  expect(found?.lines[0]?.name).toBe("oat milk");
});

test("get() returns null for an unknown id", async () => {
  expect(await get(crypto.randomUUID())).toBeNull();
});

test("confirm() marks the draft confirmed", async () => {
  const draft: NewDraft = { id: crypto.randomUUID(), source: "count", lines: [] };
  await save(draft);

  await confirm(draft.id);
  const [row] = await sql`select status, confirmed_at from drafts where id = ${draft.id}`;

  expect(row?.status).toBe("confirmed");
  expect(row?.confirmed_at).not.toBeNull();
});

test("save/get round-trips an invoice draft's source, date and each line's skipped flag", async () => {
  const draft: NewDraft = {
    id: crypto.randomUUID(),
    source: "invoice",
    date: "2026-09-15",
    lines: [
      { stockItemId: itemId, name: "oat milk", quantity: 2, cartonSize: 1, packSize: 1, resolution: "confirmed", skipped: true },
    ],
  };

  await save(draft);
  const found = await get(draft.id);

  expect(found?.source).toBe("invoice");
  expect(found?.date).toBe("2026-09-15");
  expect(found?.lines[0]?.skipped).toBe(true);
});

test("a plain count draft still round-trips with source \"count\" and no date", async () => {
  const draft: NewDraft = {
    id: crypto.randomUUID(),
    source: "count",
    lines: [
      { stockItemId: itemId, name: "oat milk", quantity: 1, cartonSize: 1, packSize: 1, resolution: "confirmed", skipped: false },
    ],
  };

  await save(draft);
  const found = await get(draft.id);

  expect(found?.source).toBe("count");
  expect(found?.date).toBeUndefined();
  expect(found?.lines[0]?.skipped).toBe(false);
});

test("get() surfaces status \"open\" and a createdAt for a freshly saved draft", async () => {
  const draft: NewDraft = { id: crypto.randomUUID(), source: "count", lines: [] };
  await save(draft);
  const found = await get(draft.id);
  expect(found?.status).toBe("open");
  expect(found?.createdAt).toBeInstanceOf(Date);
});

test("get() surfaces status \"confirmed\" after confirm()", async () => {
  const draft: NewDraft = { id: crypto.randomUUID(), source: "count", lines: [] };
  await save(draft);
  await confirm(draft.id);
  const found = await get(draft.id);
  expect(found?.status).toBe("confirmed");
});
