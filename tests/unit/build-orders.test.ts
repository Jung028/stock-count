import { expect, setSystemTime, test } from "bun:test";
import { buildOrders } from "~/features/orders/application/build-orders";
import type { LowStockRow, Supplier } from "~/features/orders/domain/types";

const suppliers: Supplier[] = [
  { id: 1, name: "Reuben Hills", deliveryDay: "Tuesday", leadDays: 2, messageTemplate: "Hi team, please deliver:" },
  { id: 2, name: "Five Senses", deliveryDay: "Thursday", leadDays: 1, messageTemplate: null },
];

const rows: LowStockRow[] = [
  { itemId: 1, name: "Oat milk", unit: "carton", qty: 300, thresholdQty: 500, targetQty: 2000, daysLeft: 10, supplierId: 1, onOrder: false },
  { itemId: 2, name: "Chai syrup", unit: "bottle", qty: 100, thresholdQty: 200, targetQty: 500, daysLeft: 5, supplierId: 1, onOrder: false },
  { itemId: 3, name: "Beans", unit: "bag", qty: 1, thresholdQty: 3, targetQty: 10, daysLeft: null, supplierId: 2, onOrder: false },
  { itemId: 4, name: "Already ordered", unit: "each", qty: 0, thresholdQty: 5, targetQty: 20, daysLeft: null, supplierId: 2, onOrder: true },
  { itemId: 5, name: "No supplier", unit: "each", qty: 0, thresholdQty: 5, targetQty: 20, daysLeft: null, supplierId: null, onOrder: false },
];

test("groups by supplier, fills to target, skips onOrder and supplierless items", async () => {
  const messages = await buildOrders(
    async () => rows,
    async () => suppliers,
  );
  expect(messages).toHaveLength(2);

  const reuben = messages.find((m) => m.supplierId === 1)!;
  expect(reuben.lines).toEqual([
    { itemId: 1, name: "Oat milk", unit: "carton", quantity: 1700 },
    { itemId: 2, name: "Chai syrup", unit: "bottle", quantity: 400 },
  ]);
  expect(reuben.text).toContain("Oat milk");
  expect(reuben.text).toContain("1700");

  const fiveSenses = messages.find((m) => m.supplierId === 2)!;
  expect(fiveSenses.lines).toEqual([{ itemId: 3, name: "Beans", unit: "bag", quantity: 9 }]);
});

test("a negative fill-to-target (misconfigured threshold above target) never goes below 0", async () => {
  const odd: LowStockRow = {
    itemId: 9,
    name: "Odd item",
    unit: "each",
    qty: 50,
    thresholdQty: 100,
    targetQty: 40,
    daysLeft: null,
    supplierId: 1,
    onOrder: false,
  };
  const messages = await buildOrders(
    async () => [odd],
    async () => suppliers,
  );
  expect(messages).toHaveLength(1);
  expect(messages[0]!.lines).toHaveLength(1);
  expect(messages[0]!.lines[0]!.quantity).toBe(0);
});

test("the message date is the shop's day in Sydney, not UTC's", async () => {
  setSystemTime(new Date("2026-12-06T22:00:00Z")); // 9am on 7 Dec in Sydney
  try {
    const [message] = await buildOrders(async () => rows, async () => suppliers);
    expect(message?.date).toBe("2026-12-07");
  } finally {
    setSystemTime();
  }
});
