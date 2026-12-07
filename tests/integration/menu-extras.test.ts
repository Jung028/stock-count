import { afterAll, beforeAll, expect, test } from "bun:test";
import { sql, runMigrations } from "~/shared/infrastructure/db";
import { extrasForSize, listCatalog, saveMenuItem } from "~/features/menu/infrastructure/menu-catalog-repository";
import { recipeWithExtras } from "~/server/internal/recipe-with-extras";
import { recordSale } from "~/features/sales/infrastructure/sale-repository";
import { logSale } from "~/features/sales/application/log-sale";
import { add, onHand } from "~/features/stock/infrastructure/movement-repository";

let container: number;
let lid: number;

async function stockItem(name: string): Promise<number> {
  const [row] = await sql`insert into stock_items (name, unit, contents_measure, contents_size) values (${name}, 'each', 'each', 1) returning id`;
  return Number(row.id);
}

beforeAll(async () => {
  await runMigrations();
  container = await stockItem("650 container");
  lid = await stockItem("650 lid");
});

afterAll(async () => {
  await sql`drop table if exists menu_item_aliases, menu_item_extras, menu_ingredients, menu_categories, movements, sales, recipe_lines, menu_item_sizes, menu_items, stock_item_aliases, stock_items, suppliers cascade`;
});

const base = { category: null, yieldMl: null, sizes: [], ingredients: [] };

test("saveMenuItem with extras lists them on the catalog item", async () => {
  const id = await saveMenuItem({ ...base, id: null, name: "Nasi Lemak", extras: [{ stockItemId: container, qty: 1 }, { stockItemId: lid, qty: 1 }] });
  const item = (await listCatalog()).find((row) => row.id === id)!;
  expect(item.extras.map((extra) => extra.name)).toEqual(["650 container", "650 lid"]);
  expect(item.extras.map((extra) => extra.qty)).toEqual([1, 1]);
});

test("saving without extras keeps them", async () => {
  const id = await saveMenuItem({ ...base, id: null, name: "Nasi Goreng", extras: [{ stockItemId: container, qty: 2 }] });
  await saveMenuItem({ ...base, id, name: "Nasi Goreng" });
  const item = (await listCatalog()).find((row) => row.id === id)!;
  expect(item.extras.map((extra) => [extra.stockItemId, extra.qty])).toEqual([[container, 2]]);
});

test("saving with extras: [] clears them", async () => {
  const id = await saveMenuItem({ ...base, id: null, name: "Laksa", extras: [{ stockItemId: lid, qty: 1 }] });
  await saveMenuItem({ ...base, id, name: "Laksa", extras: [] });
  const item = (await listCatalog()).find((row) => row.id === id)!;
  expect(item.extras).toEqual([]);
});

test("extrasForSize returns per-serving qty regardless of size ml", async () => {
  const id = await saveMenuItem({ ...base, id: null, name: "Iced tea", yieldMl: 1000, sizes: [{ label: "Cup", ml: 250 }], extras: [{ stockItemId: lid, qty: 1 }] });
  const [size] = await sql`select id from menu_item_sizes where menu_item_id = ${id}`;
  const lines = await extrasForSize(Number(size.id));
  expect(lines.map((line) => [line.stockItemId, line.amount])).toEqual([[lid, 1]]);
});

test("a sale takes extras off stock", async () => {
  const id = await saveMenuItem({ ...base, id: null, name: "Mee Goreng", extras: [{ stockItemId: container, qty: 1 }] });
  const [size] = await sql`select id from menu_item_sizes where menu_item_id = ${id}`;
  await add([{ itemId: container, change: 10, kind: "delivery" }]);
  await logSale(Number(size.id), 3, recipeWithExtras, recordSale, add);
  expect((await onHand()).find((row) => row.itemId === container)?.qty).toBe(7);
});

test("extras of an item counted in packs come off as pieces", async () => {
  const [row] = await sql`insert into stock_items (name, unit, contents_measure, contents_size) values ('Lid sleeve', 'sleeve', 'each', 50) returning id`;
  const sleeve = Number(row.id);
  const id = await saveMenuItem({ ...base, id: null, name: "Satay", extras: [{ stockItemId: sleeve, qty: 1 }] });
  const [size] = await sql`select id from menu_item_sizes where menu_item_id = ${id}`;
  const lines = await extrasForSize(Number(size.id));
  expect(lines.map((line) => line.amount)).toEqual([0.02]);
});
