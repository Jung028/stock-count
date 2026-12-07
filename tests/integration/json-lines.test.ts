import { afterAll, beforeAll, expect, test } from "bun:test";
import { sql, runMigrations } from "~/shared/infrastructure/db";
import { createOrder } from "~/features/orders/infrastructure/order-repository";
import { addCateringOrder, listCateringOrders } from "~/features/catering/infrastructure/catering-repository";

beforeAll(async () => {
  await runMigrations();
});

afterAll(async () => {
  await sql`delete from catering_orders`;
  await sql`delete from orders`;
});

test("order lines are stored as JSON arrays", async () => {
  const catering = await addCateringOrder({ orderRef: "J1", deliveryDate: "2026-12-10", lines: [{ dish: "Laksa", qty: 7, menuItemId: null }] });
  const supplier = await createOrder({ supplierName: "Asia Pantry", deliveryDate: null, lines: [{ name: "Rice", quantity: 2, unit: "bag", itemId: null }] });
  const [a] = await sql`select jsonb_typeof(lines) as t from catering_orders where id = ${catering}`;
  const [b] = await sql`select jsonb_typeof(lines) as t from orders where id = ${supplier.id}`;
  expect([a.t, b.t]).toEqual(["array", "array"]);
});

test("the migration turns string-encoded lines into arrays and is safe to run again", async () => {
  const id = crypto.randomUUID();
  await sql`insert into catering_orders (id, delivery_date, lines) values (${id}, '2026-12-11', to_jsonb(${'[{"dish":"Mee Goreng","qty":4}]'}::text))`;
  await runMigrations();
  await runMigrations();
  const [row] = await sql`select jsonb_typeof(lines) as t from catering_orders where id = ${id}`;
  expect(row.t).toBe("array");
  expect((await listCateringOrders()).find((order) => order.id === id)?.lines).toEqual([{ dish: "Mee Goreng", qty: 4, menuItemId: null }]);
});
