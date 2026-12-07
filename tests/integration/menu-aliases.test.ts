import { afterAll, beforeAll, expect, test } from "bun:test";
import { sql, runMigrations } from "~/shared/infrastructure/db";
import { deleteMenuItem, linkCateringName, listCatalog, saveMenuItem, unlinkCateringName } from "~/features/menu/infrastructure/menu-catalog-repository";

const base = { category: null, yieldMl: null, sizes: [], ingredients: [] };
let chicken: number;
let laksa: number;

beforeAll(async () => {
  await runMigrations();
  chicken = await saveMenuItem({ ...base, id: null, name: "Hainanese Chicken Rice" });
  laksa = await saveMenuItem({ ...base, id: null, name: "Laksa" });
});

afterAll(async () => {
  await sql`drop table if exists menu_item_aliases, menu_item_extras, menu_ingredients, menu_categories, sales, menu_item_sizes, menu_items cascade`;
});

const aliasesOf = async (id: number) => (await listCatalog()).find((item) => item.id === id)?.aliases;

test("linking a catering name lists it on the menu item, tidied", async () => {
  await linkCateringName(chicken, "  Hainanese Chicken with Rice   (Individual Box) ");
  expect(await aliasesOf(chicken)).toEqual(["Hainanese Chicken with Rice (Individual Box)"]);
});

test("linking a name already linked elsewhere moves it", async () => {
  await linkCateringName(laksa, "hainanese chicken with rice (individual box)");
  expect(await aliasesOf(chicken)).toEqual([]);
  expect(await aliasesOf(laksa)).toEqual(["hainanese chicken with rice (individual box)"]);
});

test("unlinking removes only that name", async () => {
  await linkCateringName(laksa, "Laksa Noodle Soup");
  await unlinkCateringName(laksa, "LAKSA NOODLE SOUP");
  expect(await aliasesOf(laksa)).toEqual(["hainanese chicken with rice (individual box)"]);
});

test("deleting a menu item removes its catering names", async () => {
  const id = await saveMenuItem({ ...base, id: null, name: "Mee Goreng" });
  await linkCateringName(id, "Mee Goreng (Individual Bowl)");
  await deleteMenuItem(id);
  const [row] = await sql`select count(*)::int as n from menu_item_aliases where lower(alias) = 'mee goreng (individual bowl)'`;
  expect(row.n).toBe(0);
});
