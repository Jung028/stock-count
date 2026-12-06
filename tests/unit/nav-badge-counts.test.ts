import { expect, test } from "bun:test";
import { navBadgeCounts } from "~/components/nav-badge-counts";
import type { LowStockRow, OrderMessage } from "~/features/orders/domain/types";

function row(itemId: number, onOrder: boolean): LowStockRow {
  return { itemId, name: `Item ${itemId}`, unit: "each", qty: 1, thresholdQty: 5, daysLeft: null, supplierId: 1, targetQty: 10, onOrder };
}

function message(supplierId: number): OrderMessage {
  return { supplierId, supplierName: `Supplier ${supplierId}`, date: "2026-12-07", lines: [], text: "" };
}

test("Stock counts only low items not already on order; Orders counts supplier messages", () => {
  expect(navBadgeCounts([row(1, false), row(2, true), row(3, false)], [message(1), message(2)])).toEqual({
    stock: 2,
    orders: 2,
  });
});

test("nothing low and nothing to order gives zero badges", () => {
  expect(navBadgeCounts([], [])).toEqual({ stock: 0, orders: 0 });
});
