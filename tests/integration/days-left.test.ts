import { afterAll, beforeAll, expect, test } from "bun:test";
import { sql, runMigrations } from "~/shared/infrastructure/db";
import { add, averageDailyUse, onHand } from "~/features/stock/infrastructure/movement-repository";

let soldItemId: number;
let neverSoldItemId: number;

beforeAll(async () => {
  await runMigrations();
  const [supplier] = await sql`insert into suppliers (name) values ('Reuben Hills') returning id`;
  const [sold] = await sql`
    insert into stock_items (name, unit, contents_measure, contents_size, supplier_id)
    values ('Oat milk', 'carton', 'ml', 1000, ${supplier.id}) returning id
  `;
  const [neverSold] = await sql`
    insert into stock_items (name, unit, contents_measure, contents_size, supplier_id)
    values ('Chai syrup', 'bottle', 'ml', 750, ${supplier.id}) returning id
  `;
  soldItemId = Number(sold.id);
  neverSoldItemId = Number(neverSold.id);

  await add([{ itemId: soldItemId, change: 1000, kind: "delivery" }]);
  await add([{ itemId: neverSoldItemId, change: 500, kind: "delivery" }]);
  // 140 consumed inside the 14-day window -> average 10/day
  await add([{ itemId: soldItemId, change: -140, kind: "sale" }]);
  // a correction must not be counted as consumption
  await add([{ itemId: soldItemId, change: -50, kind: "correction" }]);
});

afterAll(async () => {
  await sql`drop table if exists movements, sales, drafts, draft_lines, stock_item_aliases, stock_items, suppliers cascade`;
});

test("averageDailyUse counts only sale movements inside the window, per item", async () => {
  const result = await averageDailyUse(14);
  expect(result.get(soldItemId)).toBe(10); // 140 / 14
  expect(result.has(neverSoldItemId)).toBe(false); // missing, not zero
});

test("onHand() reflects real daysLeft for a sold item and null for one never sold", async () => {
  const rows = await onHand();
  const sold = rows.find((r) => r.itemId === soldItemId);
  const neverSold = rows.find((r) => r.itemId === neverSoldItemId);
  expect(sold?.qty).toBe(1000 - 140 - 50);
  expect(sold?.daysLeft).toBe((1000 - 140 - 50) / 10);
  expect(neverSold?.daysLeft).toBeNull();
});

test("a sale movement older than the window is excluded, leaving the item at zero (not missing)", async () => {
  const [item] = await sql`
    insert into stock_items (name, unit, contents_measure, contents_size)
    values ('Vanilla syrup', 'bottle', 'ml', 750) returning id
  `;
  const itemId = Number(item.id);
  await add([{ itemId, change: 500, kind: "delivery" }]);
  const oldDate = new Date(Date.now() - 20 * 24 * 60 * 60 * 1000);
  await sql`insert into movements (item_id, change, kind, created_at) values (${itemId}, -100, 'sale', ${oldDate})`;

  const result = await averageDailyUse(14);
  expect(result.get(itemId)).toBe(0); // has history, just not recent -> zero, not missing

  const rows = await onHand();
  const row = rows.find((r) => r.itemId === itemId);
  expect(row?.daysLeft).toBeNull(); // zero average still means unknown at the OnHand level
});

test("a sale movement just inside the 14-day boundary still counts (not off-by-one excluded)", async () => {
  const [item] = await sql`
    insert into stock_items (name, unit, contents_measure, contents_size)
    values ('Caramel syrup', 'bottle', 'ml', 750) returning id
  `;
  const itemId = Number(item.id);
  // 13 days 23 hours old: deliberately close to the 14-day cutoff without racing
  // against the live clock the way an exact-equality instant would.
  const nearBoundaryDate = new Date(Date.now() - (13 * 24 + 23) * 60 * 60 * 1000);
  await sql`insert into movements (item_id, change, kind, created_at) values (${itemId}, -70, 'sale', ${nearBoundaryDate})`;

  const result = await averageDailyUse(14);
  expect(result.get(itemId)).toBe(5); // 70 / 14, not excluded as "too old"
});
