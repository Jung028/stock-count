import { afterAll, beforeAll, expect, test } from "bun:test";
import { runMigrations, sql } from "~/shared/infrastructure/db";
import { listCatalog, saveMenuItem, linkCateringName } from "~/features/menu/infrastructure/menu-catalog-repository";
import { matchDish } from "~/features/catering/domain/needs";
import { CATERING_TEST_DISHES, seedCateringMenu } from "~/shared/infrastructure/seed-catering-menu";

beforeAll(async () => {
  await runMigrations();
  // An item the person already made for one of the dishes: the seed must leave it alone.
  const own = await saveMenuItem({ id: null, name: "Chicken Rice", category: null, yieldMl: null, sizes: [], ingredients: [] });
  await linkCateringName(own, "Hainanese Chicken with Rice (Individual Box)");
});

afterAll(async () => {
  await sql`drop table if exists menu_item_aliases, menu_item_extras, menu_ingredients, menu_categories, sales, menu_item_sizes, menu_items, movements, stock_item_aliases, stock_items cascade`;
});

test("every individual dish of the test order matches a menu item with a recipe", async () => {
  const summary = await seedCateringMenu();
  expect(CATERING_TEST_DISHES).toHaveLength(14);
  expect(summary.kept).toEqual(["Hainanese Chicken with Rice (Individual Box)"]);
  expect(summary.created).toHaveLength(13);
  const catalog = await listCatalog();
  for (const dish of CATERING_TEST_DISHES) {
    const id = matchDish(dish, catalog);
    expect(id, dish).not.toBeNull();
    const item = catalog.find((entry) => entry.id === id)!;
    if (item.name !== "Chicken Rice") expect(item.ingredients.length, dish).toBeGreaterThan(0);
  }
  const chickenRice = catalog.find((entry) => entry.name === "Chicken Rice")!;
  expect(chickenRice.ingredients).toEqual([]);
});

test("running it again adds nothing", async () => {
  const [before] = await sql`select (select count(*) from menu_items)::int as menu, (select count(*) from stock_items)::int as stock`;
  const summary = await seedCateringMenu();
  const [after] = await sql`select (select count(*) from menu_items)::int as menu, (select count(*) from stock_items)::int as stock`;
  expect(summary.created).toEqual([]);
  expect(after).toEqual(before);
});
