import { afterAll, beforeAll, expect, test } from "bun:test";
import { sql, runMigrations } from "~/shared/infrastructure/db";
import { add, latestDeliveryDates } from "~/features/stock/infrastructure/movement-repository";
import { markOrdered, latestOrderMarks } from "~/features/orders/infrastructure/order-mark-repository";

let itemId: number;

beforeAll(async () => {
  await runMigrations();
  const [item] = await sql`
    insert into stock_items (name, unit, contents_measure, contents_size, threshold_qty, target_qty)
    values ('Oat milk', 'carton', 'ml', 1000, 500, 2000) returning id
  `;
  itemId = Number(item.id);
});

afterAll(async () => {
  await sql`drop table if exists order_marks, movements, sales, drafts, draft_lines, stock_item_aliases, stock_items, suppliers cascade`;
});

test("latestDeliveryDates only counts delivery-kind movements", async () => {
  await add([{ itemId, change: 100, kind: "sale" }]); // not a delivery
  let dates = await latestDeliveryDates();
  expect(dates.has(itemId)).toBe(false);

  await add([{ itemId, change: 500, kind: "delivery" }]);
  dates = await latestDeliveryDates();
  expect(dates.has(itemId)).toBe(true);
});

test("markOrdered records a mark latestOrderMarks can see", async () => {
  await markOrdered(itemId);
  const marks = await latestOrderMarks();
  expect(marks.has(itemId)).toBe(true);
});
