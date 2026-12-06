import { expect, test } from "bun:test";
import { getLowStock } from "~/features/orders/application/get-low-stock";
import type { StockItem, OnHand } from "~/features/stock/domain/types";

const items: StockItem[] = [
  {
    id: 1,
    name: "Oat milk",
    unit: "carton",
    contentsMeasure: "ml",
    contentsSize: 1000,
    packSize: null,
    thresholdQty: 500,
    targetQty: 2000,
    supplierId: 1,
  },
  {
    id: 2,
    name: "Espresso beans",
    unit: "bag",
    contentsMeasure: "g",
    contentsSize: 1000,
    packSize: null,
    thresholdQty: 1000,
    targetQty: 5000,
    supplierId: null,
  },
];
const onHandRows: OnHand[] = [
  { itemId: 1, qty: 300, daysLeft: 10 }, // under threshold (500) -> included
  { itemId: 2, qty: 1000, daysLeft: null }, // exactly at threshold -> excluded
];
const noMarks = async () => new Map<number, Date>();
const noDeliveries = async () => new Map<number, Date>();

test("only items strictly under their threshold are included", async () => {
  const rows = await getLowStock(
    async () => items,
    async () => onHandRows,
    noMarks,
    noDeliveries,
  );
  expect(rows).toHaveLength(1);
  expect(rows[0]).toMatchObject({
    itemId: 1,
    name: "Oat milk",
    unit: "carton",
    qty: 300,
    thresholdQty: 500,
    daysLeft: 10,
    supplierId: 1,
    targetQty: 2000,
    onOrder: false,
  });
});

test("onOrder is true only when a mark exists with no later delivery", async () => {
  const now = new Date();
  const earlier = new Date(now.getTime() - 60_000);

  const rows = await getLowStock(
    async () => items,
    async () => onHandRows,
    async () => new Map([[1, now]]),
    async () => new Map([[1, earlier]]), // item 1's last delivery was BEFORE the mark
  );
  expect(rows.find((r) => r.itemId === 1)?.onOrder).toBe(true);
});

test("onOrder flips false once a delivery lands after the mark", async () => {
  const now = new Date();
  const later = new Date(now.getTime() + 60_000);

  const rows = await getLowStock(
    async () => items,
    async () => onHandRows,
    async () => new Map([[1, now]]),
    async () => new Map([[1, later]]), // delivery AFTER the mark -> order arrived
  );
  expect(rows.find((r) => r.itemId === 1)?.onOrder).toBe(false);
});
