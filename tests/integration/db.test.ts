import { afterAll, beforeAll, expect, test } from "bun:test";
import { sql, runMigrations } from "~/shared/infrastructure/db";

beforeAll(async () => {
  await runMigrations();
});

afterAll(async () => {
  await sql`drop table if exists stock_item_aliases, stock_items, suppliers cascade`;
});

test("runMigrations creates the stock base tables", async () => {
  const rows = await sql`
    select table_name from information_schema.tables
    where table_schema = 'public'
      and table_name in ('suppliers', 'stock_items', 'stock_item_aliases')
  `;
  expect(rows.map((r: { table_name: string }) => r.table_name).sort()).toEqual([
    "stock_item_aliases",
    "stock_items",
    "suppliers",
  ]);
});

test("the shared client reads back an inserted supplier and stock item", async () => {
  const [supplier] = await sql`insert into suppliers (name) values ('Reuben Hills') returning id`;
  const [item] = await sql`
    insert into stock_items (name, unit, contents_measure, contents_size, supplier_id)
    values ('Oat milk', 'carton', 'ml', 1000, ${supplier.id})
    returning id, name, supplier_id
  `;
  expect(item.name).toBe("Oat milk");
  expect(item.supplier_id).toBe(supplier.id);
});
