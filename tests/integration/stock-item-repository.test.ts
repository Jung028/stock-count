import { afterAll, beforeAll, expect, test } from "bun:test";
import { sql, runMigrations } from "~/shared/infrastructure/db";
import { findByAlias, list } from "~/features/stock/infrastructure/stock-item-repository";

beforeAll(async () => {
  await runMigrations();
  const [supplier] = await sql`insert into suppliers (name) values ('Reuben Hills') returning id`;
  const [item] = await sql`
    insert into stock_items (name, unit, contents_measure, contents_size, supplier_id)
    values ('Oat milk', 'carton', 'ml', 1000, ${supplier.id})
    returning id
  `;
  await sql`
    insert into stock_item_aliases (stock_item_id, alias, source)
    values (${item.id}, 'Oaty', 'count')
  `;
});

afterAll(async () => {
  await sql`drop table if exists movements, stock_item_aliases, stock_items, suppliers cascade`;
  await sql`drop view if exists stock_on_hand`;
});

test("list() returns the seeded item", async () => {
  const items = await list();
  expect(items.some((item) => item.name === "Oat milk")).toBe(true);
});

test("findByAlias() matches the item's own name", async () => {
  const found = await findByAlias("oat. milk");
  expect(found?.name).toBe("Oat milk");
});

test("findByAlias() matches a saved alias, not just the item's own name", async () => {
  const found = await findByAlias("oaty");
  expect(found?.name).toBe("Oat milk");
});

test("findByAlias() returns null for an unknown name", async () => {
  const found = await findByAlias("durian");
  expect(found).toBeNull();
});
