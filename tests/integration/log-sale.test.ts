import { afterAll, beforeAll, expect, test } from "bun:test";
import { sql, runMigrations } from "~/shared/infrastructure/db";
import { addItem, addSize, setRecipe, getRecipeForSize } from "~/features/menu/infrastructure/menu-repository";
import { recordSale } from "~/features/sales/infrastructure/sale-repository";
import { logSale } from "~/features/sales/application/log-sale";
import { add, onHand } from "~/features/stock/infrastructure/movement-repository";

let stockItemId: number;

beforeAll(async () => {
  await runMigrations();
  const [supplier] = await sql`insert into suppliers (name) values ('Reuben Hills') returning id`;
  const [item] = await sql`
    insert into stock_items (name, unit, contents_measure, contents_size, supplier_id)
    values ('Oat milk', 'carton', 'ml', 1000, ${supplier.id})
    returning id
  `;
  stockItemId = Number(item.id);
  await add([{ itemId: stockItemId, change: 1000, kind: "delivery" }]);
});

afterAll(async () => {
  await sql`drop table if exists menu_item_aliases, menu_item_extras, movements, sales, recipe_lines, menu_item_sizes, menu_items, stock_item_aliases, stock_items, suppliers cascade`;
});

test("logSale lowers stock on hand by recipe amount times quantity", async () => {
  const item = await addItem("Flat white");
  const size = await addSize(item.id, "Regular", 0);
  await setRecipe(size.id, [{ stockItemId, amount: 200 }]);

  await logSale(size.id, 3, getRecipeForSize, recordSale, add);

  const rows = await onHand();
  const row = rows.find((r) => r.itemId === stockItemId);
  expect(row?.qty).toBe(1000 - 600);
});

test("getRecipeForSize returns only the named size's lines", async () => {
  const item = await addItem("Long black");
  const sizeA = await addSize(item.id, "Small", 0);
  const sizeB = await addSize(item.id, "Large", 1);
  await setRecipe(sizeA.id, [{ stockItemId, amount: 50 }]);
  await setRecipe(sizeB.id, [{ stockItemId, amount: 100 }]);

  const recipeA = await getRecipeForSize(sizeA.id);
  expect(recipeA).toHaveLength(1);
  expect(recipeA[0]?.amount).toBe(50);
});

test("logging the same sale twice is additive, not merged", async () => {
  const item = await addItem("Cappuccino");
  const size = await addSize(item.id, "Regular", 0);
  await setRecipe(size.id, [{ stockItemId, amount: 10 }]);

  const before = (await onHand()).find((r) => r.itemId === stockItemId)?.qty ?? 0;
  await logSale(size.id, 1, getRecipeForSize, recordSale, add);
  await logSale(size.id, 1, getRecipeForSize, recordSale, add);
  const after = (await onHand()).find((r) => r.itemId === stockItemId)?.qty ?? 0;

  expect(before - after).toBe(20);
});

test("a quantity of 0 is rejected by the database", async () => {
  const item = await addItem("Mocha");
  const size = await addSize(item.id, "Regular", 0);
  await setRecipe(size.id, [{ stockItemId, amount: 10 }]);

  await expect(logSale(size.id, 0, getRecipeForSize, recordSale, add)).rejects.toThrow();
});
