import { afterAll, beforeAll, expect, test } from "bun:test";
import { sql, runMigrations } from "~/shared/infrastructure/db";
import { listItems, addItem, addSize, setRecipe } from "~/features/menu/infrastructure/menu-repository";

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
});

afterAll(async () => {
  await sql`drop table if exists menu_item_aliases, menu_item_extras, recipe_lines, menu_item_sizes, menu_items, stock_item_aliases, stock_items, suppliers cascade`;
});

test("addItem, addSize, setRecipe, listItems round-trip a full menu item", async () => {
  const item = await addItem("Flat white");
  const size = await addSize(item.id, "Regular", 0);
  await setRecipe(size.id, [{ stockItemId, amount: 200 }]);

  const items = await listItems();
  const found = items.find((i) => i.id === item.id);
  expect(found?.name).toBe("Flat white");
  expect(found?.sizes[0]?.label).toBe("Regular");
  expect(found?.sizes[0]?.recipe[0]).toMatchObject({ stockItemId, amount: 200, stockItemName: "Oat milk" });
});

test("setRecipe replaces the line set, not merges it", async () => {
  const item = await addItem("Long black");
  const size = await addSize(item.id, "Regular", 0);
  await setRecipe(size.id, [{ stockItemId, amount: 100 }]);
  await setRecipe(size.id, [{ stockItemId, amount: 50 }]);

  const items = await listItems();
  const found = items.find((i) => i.id === item.id);
  expect(found?.sizes[0]?.recipe).toHaveLength(1);
  expect(found?.sizes[0]?.recipe[0]?.amount).toBe(50);
});

test("an amount of 0 is rejected by the database", async () => {
  const item = await addItem("Babyccino");
  const size = await addSize(item.id, "Regular", 0);
  await expect(setRecipe(size.id, [{ stockItemId, amount: 0 }])).rejects.toThrow();
});

test("a menu item with no sizes still appears in listItems", async () => {
  const item = await addItem("Drip coffee");
  const items = await listItems();
  const found = items.find((i) => i.id === item.id);
  expect(found?.sizes).toEqual([]);
});

test("addSize on a non-existent menu item is rejected by the database", async () => {
  await expect(addSize(999999, "Regular", 0)).rejects.toThrow();
});
