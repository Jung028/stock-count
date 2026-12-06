import type { LowStockRow, OrderMessage } from "~/features/orders/domain/types";

export interface NavBadgeCounts {
  stock: number;
  orders: number;
}

export function navBadgeCounts(low: LowStockRow[], orders: OrderMessage[]): NavBadgeCounts {
  return { stock: low.filter((row) => !row.onOrder).length, orders: orders.length };
}
