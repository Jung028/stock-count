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
    supplierId: null,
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

test("only items strictly under their threshold are included", async () => {
  const rows = await getLowStock(
    async () => items,
    async () => onHandRows,
  );
  expect(rows).toHaveLength(1);
  expect(rows[0]).toMatchObject({ itemId: 1, name: "Oat milk", unit: "carton", qty: 300, thresholdQty: 500, daysLeft: 10 });
});
