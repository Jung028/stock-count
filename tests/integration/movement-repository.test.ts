import { afterAll, beforeAll, expect, test } from "bun:test";
import { sql, runMigrations } from "~/shared/infrastructure/db";
import {
  add,
  addMovementsAndConfirm,
  getByDraftId,
  latestCountDates,
  latestMovementDates,
  onHand,
} from "~/features/stock/infrastructure/movement-repository";
import { DraftAlreadyConfirmedError } from "~/features/stock/domain/types";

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
  await sql`drop view if exists stock_on_hand`;
  await sql`drop table if exists movements, stock_item_aliases, stock_items, suppliers cascade`;
});

test("add() then onHand() returns the summed quantity for the item", async () => {
  await add([{ itemId, change: 10, kind: "delivery" }]);
  const rows = await onHand();
  const row = rows.find((r) => r.itemId === itemId);
  expect(row?.qty).toBe(10);
  expect(row?.daysLeft).toBeNull();
});

test("two add() calls sum, proving on hand is a running total", async () => {
  await add([{ itemId, change: -3, kind: "sale" }]);
  const rows = await onHand();
  const row = rows.find((r) => r.itemId === itemId);
  expect(row?.qty).toBe(7);
});

test("add() returns the inserted rows with real ids and timestamps", async () => {
  const [row] = await add([{ itemId, change: 1, kind: "correction" }]);
  expect(typeof row?.id).toBe("number");
  expect(row?.itemId).toBe(itemId);
  expect(row?.change).toBe(1);
  expect(row?.kind).toBe("correction");
  expect(row?.createdAt).toBeInstanceOf(Date);
});

test("a raw UPDATE on movements is refused by the database", async () => {
  let threw = false;
  try {
    await sql`update movements set change = 999 where item_id = ${itemId}`;
  } catch {
    threw = true;
  }
  expect(threw).toBe(true);
});

test("a raw DELETE on movements is refused by the database", async () => {
  let threw = false;
  try {
    await sql`delete from movements where item_id = ${itemId}`;
  } catch {
    threw = true;
  }
  expect(threw).toBe(true);
});

test("latestCountDates returns the most recent count date per item, omitting items never counted", async () => {
  const [durian] = await sql`
    insert into stock_items (name, unit, contents_measure, contents_size, supplier_id)
    values ('Durian', 'each', 'each', 1, null) returning id
  `;
  const durianId = Number(durian.id);
  await add([{ itemId, change: 5, kind: "count" }]);
  await add([{ itemId: durianId, change: 1, kind: "delivery" }]); // not a count, must be absent below
  const dates = await latestCountDates();
  expect(dates.get(itemId)).toBeInstanceOf(Date);
  expect(dates.has(durianId)).toBe(false);
});

test("add() persists draftId/lineNumber, and getByDraftId reads them back in order", async () => {
  const draftId = crypto.randomUUID();
  await sql`insert into drafts (id, source) values (${draftId}, 'count')`;
  await add([
    { itemId, change: 1, kind: "delivery", draftId, lineNumber: 1 },
    { itemId, change: 2, kind: "delivery", draftId, lineNumber: 0 },
  ]);
  const rows = await getByDraftId(draftId);
  expect(rows.map((r) => r.lineNumber)).toEqual([0, 1]);
});

test("latestMovementDates returns the latest created_at per item, any kind, for only the given ids", async () => {
  const [other] = await sql`
    insert into stock_items (name, unit, contents_measure, contents_size, supplier_id)
    values ('Mango', 'each', 'each', 1, null) returning id
  `;
  const otherId = Number(other.id);
  await add([{ itemId, change: 1, kind: "sale" }]);
  const dates = await latestMovementDates([itemId]);
  expect(dates.get(itemId)).toBeInstanceOf(Date);
  expect(dates.has(otherId)).toBe(false);
});

test("addMovementsAndConfirm inserts rows and marks the draft confirmed, atomically", async () => {
  const draftId = crypto.randomUUID();
  await sql`insert into drafts (id, source) values (${draftId}, 'count')`;
  const inserted = await addMovementsAndConfirm(
    [{ itemId, change: 3, kind: "delivery", draftId, lineNumber: 0 }],
    draftId,
  );
  expect(inserted).toHaveLength(1);
  const [row] = await sql`select status from drafts where id = ${draftId}`;
  expect(row?.status).toBe("confirmed");
});

test("addMovementsAndConfirm rejects a repeated (draft_id, line_number) with DraftAlreadyConfirmedError", async () => {
  const draftId = crypto.randomUUID();
  await sql`insert into drafts (id, source) values (${draftId}, 'count')`;
  await addMovementsAndConfirm([{ itemId, change: 1, kind: "delivery", draftId, lineNumber: 0 }], draftId);
  await expect(
    addMovementsAndConfirm([{ itemId, change: 1, kind: "delivery", draftId, lineNumber: 0 }], draftId),
  ).rejects.toThrow(DraftAlreadyConfirmedError);
});
