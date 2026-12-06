import type { StockItem, OnHand } from "~/features/stock/domain/types";
import type { LowStockRow } from "~/features/orders/domain/types";

export async function getLowStock(
  listStockItems: () => Promise<StockItem[]>,
  onHand: () => Promise<OnHand[]>,
): Promise<LowStockRow[]> {
  const items = await listStockItems();
  const rows = await onHand();
  const rowsByItemId = new Map(rows.map((row) => [row.itemId, row]));

  const result: LowStockRow[] = [];
  for (const item of items) {
    const row = rowsByItemId.get(item.id);
    const qty = row?.qty ?? 0;
    if (qty >= item.thresholdQty) continue;
    result.push({
      itemId: item.id,
      name: item.name,
      unit: item.unit,
      qty,
      thresholdQty: item.thresholdQty,
      daysLeft: row?.daysLeft ?? null,
    });
  }
  return result;
}
