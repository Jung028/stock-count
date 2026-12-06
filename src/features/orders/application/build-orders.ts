import { toSydneyDateString } from "~/features/count/application/record-invoice";
import type { LowStockRow, OrderLine, OrderMessage, Supplier } from "~/features/orders/domain/types";

function buildText(supplier: Supplier, date: string, lines: OrderLine[]): string {
  const header = supplier.messageTemplate ?? "Please deliver:";
  const itemLines = lines.map((line) => `- ${line.name}: ${line.quantity} ${line.unit}`);
  return [header, date, ...itemLines].join("\n");
}

export async function buildOrders(
  getLowStock: () => Promise<LowStockRow[]>,
  listSuppliers: () => Promise<Supplier[]>,
): Promise<OrderMessage[]> {
  const rows = await getLowStock();
  const suppliers = await listSuppliers();
  const suppliersById = new Map(suppliers.map((supplier) => [supplier.id, supplier]));
  // The shop's own day, not UTC: before 11am in Sydney UTC is still yesterday.
  const date = toSydneyDateString(new Date());

  const linesBySupplierId = new Map<number, OrderLine[]>();
  for (const row of rows) {
    if (row.onOrder || row.supplierId === null) continue;
    const lines = linesBySupplierId.get(row.supplierId) ?? [];
    lines.push({
      itemId: row.itemId,
      name: row.name,
      unit: row.unit,
      quantity: Math.max(0, row.targetQty - row.qty),
    });
    linesBySupplierId.set(row.supplierId, lines);
  }

  const result: OrderMessage[] = [];
  for (const [supplierId, lines] of linesBySupplierId) {
    const supplier = suppliersById.get(supplierId);
    if (!supplier) continue;
    result.push({
      supplierId,
      supplierName: supplier.name,
      date,
      lines,
      text: buildText(supplier, date, lines),
    });
  }
  return result;
}
