import { afterAll, beforeAll, expect, test } from "bun:test";
import { sql, runMigrations } from "~/shared/infrastructure/db";
import { listAliases, list, updateItem } from "~/features/stock/infrastructure/stock-item-repository";
import { setupFacts } from "~/features/home/infrastructure/setup-repository";
import { recentActivity } from "~/features/home/infrastructure/activity-repository";
import { listConfirmed } from "~/features/count/infrastructure/draft-repository";
import { salesByItem } from "~/features/sales/infrastructure/sale-repository";
import { sizeUsage } from "~/features/menu/infrastructure/menu-repository";

let oatId = 0;
let beansId = 0;

beforeAll(async () => {
  await runMigrations();
  const [supplier] = await sql`insert into suppliers (name) values ('Bonsoy') returning id`;
  [{ id: oatId }] = await sql`
    insert into stock_items (name, unit, contents_measure, contents_size, threshold_qty, target_qty, supplier_id)
    values ('Oat milk', 'carton', 'ml', 1000, 12, 24, ${supplier.id}) returning id`;
  [{ id: beansId }] = await sql`
    insert into stock_items (name, unit, contents_measure, contents_size) values ('Beans', 'bag', 'g', 1000) returning id`;
  await sql`insert into stock_item_aliases (stock_item_id, alias, source) values (${oatId}, 'OAT MLK 1L', 'invoice'), (${oatId}, 'Oaty', 'count')`;
});

afterAll(async () => {
  await sql`drop table if exists menu_item_aliases, menu_item_extras, order_marks, sales, recipe_lines, menu_item_sizes, menu_items, movements, draft_lines, drafts, stock_item_aliases, stock_items, suppliers cascade`;
  await sql`drop view if exists stock_on_hand`;
});

test("listAliases groups every other name under its item", async () => {
  const aliases = await listAliases();
  expect([...(aliases.get(Number(oatId)) ?? [])].sort()).toEqual(["OAT MLK 1L", "Oaty"]);
  expect(aliases.get(Number(beansId))).toBeUndefined();
});

test("updateItem saves name, unit, contents, pack size and order levels", async () => {
  await updateItem(Number(beansId), {
    name: "Espresso beans",
    unit: "bag",
    contentsMeasure: "g",
    contentsSize: 500,
    packSize: 6,
    thresholdQty: 4,
    targetQty: 10,
  });
  const item = (await list()).find((row) => row.id === Number(beansId));
  expect(item).toMatchObject({ name: "Espresso beans", contentsSize: 500, packSize: 6, thresholdQty: 4, targetQty: 10 });
});

test("setupFacts reports nothing done on an empty shop's activity", async () => {
  expect(await setupFacts()).toEqual({ counted: false, invoiced: false, menu: false, ordered: false });
});

test("setupFacts sees a confirmed count, a delivery, a menu item and an order mark", async () => {
  await sql`insert into movements (item_id, change, kind) values (${oatId}, 5, 'count'), (${oatId}, 2, 'delivery')`;
  await sql`insert into menu_items (name) values ('Flat white')`;
  await sql`insert into order_marks (item_id) values (${oatId})`;
  expect(await setupFacts()).toEqual({ counted: true, invoiced: true, menu: true, ordered: true });
});

test("recentActivity lists stock changes newest first, with item names", async () => {
  const activity = await recentActivity(10);
  expect(activity[0]).toMatchObject({ kind: "delivery", itemName: "Oat milk", change: 2 });
  expect(activity.map((row) => row.kind)).toContain("count");
});

test("listConfirmed returns only confirmed drafts of the asked source, with line counts", async () => {
  const id = crypto.randomUUID();
  await sql`insert into drafts (id, status, source, confirmed_at) values (${id}, 'confirmed', 'invoice', now())`;
  await sql`insert into draft_lines (draft_id, name, quantity, resolution) values (${id}, 'Oat milk', 2, 'confirmed'), (${id}, 'Beans', 1, 'confirmed')`;
  await sql`insert into drafts (id, status, source) values (${crypto.randomUUID()}, 'open', 'invoice')`;
  const invoices = await listConfirmed("invoice");
  expect(invoices).toHaveLength(1);
  expect(invoices[0]).toMatchObject({ id, lineCount: 2 });
  expect(await listConfirmed("count")).toHaveLength(0);
});

test("salesByItem totals quantity per menu item in the window, best seller first", async () => {
  const [latte] = await sql`insert into menu_items (name) values ('Latte') returning id`;
  const [small] = await sql`insert into menu_item_sizes (menu_item_id, label) values (${latte.id}, 'Small') returning id`;
  const [large] = await sql`insert into menu_item_sizes (menu_item_id, label) values (${latte.id}, 'Large') returning id`;
  await sql`insert into sales (id, menu_item_size_id, quantity) values (${crypto.randomUUID()}, ${small.id}, 3), (${crypto.randomUUID()}, ${large.id}, 2)`;
  await sql`insert into sales (id, menu_item_size_id, quantity, created_at) values (${crypto.randomUUID()}, ${small.id}, 50, now() - interval '30 days')`;
  expect(await salesByItem(7)).toEqual([{ menuItemId: Number(latte.id), name: "Latte", quantity: 5 }]);
});

test("sizeUsage lists each size label once, with how many menu items use it", async () => {
  const [mocha] = await sql`insert into menu_items (name) values ('Mocha') returning id`;
  await sql`insert into menu_item_sizes (menu_item_id, label) values (${mocha.id}, 'small')`;
  expect(await sizeUsage()).toEqual([
    { label: "Large", menuItemCount: 1 },
    { label: "Small", menuItemCount: 2 },
  ]);
});
