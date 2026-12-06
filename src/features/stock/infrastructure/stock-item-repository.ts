import { sql } from "~/shared/infrastructure/db";
import { findMatchingItem, type StockItemAlias } from "~/features/stock/domain/alias-matching";
import type { StockItem } from "~/features/stock/domain/types";

interface StockItemRow {
  id: string;
  name: string;
  unit: string;
  contents_measure: "g" | "ml" | "each";
  contents_size: string;
  pack_size: string | null;
  threshold_qty: string;
  target_qty: string;
  supplier_id: string | null;
}

function toStockItem(row: StockItemRow): StockItem {
  return {
    id: Number(row.id),
    name: row.name,
    unit: row.unit,
    contentsMeasure: row.contents_measure,
    contentsSize: Number(row.contents_size),
    packSize: row.pack_size === null ? null : Number(row.pack_size),
    thresholdQty: Number(row.threshold_qty),
    targetQty: Number(row.target_qty),
    supplierId: row.supplier_id === null ? null : Number(row.supplier_id),
  };
}

export async function list(): Promise<StockItem[]> {
  const rows = await sql`select * from stock_items`;
  return rows.map(toStockItem);
}

export async function findByAlias(name: string): Promise<StockItem | null> {
  const items = await list();
  const aliasRows = await sql`select stock_item_id, alias from stock_item_aliases`;
  const aliases: StockItemAlias[] = aliasRows.map(
    (row: { stock_item_id: string; alias: string }) => ({
      stockItemId: Number(row.stock_item_id),
      alias: row.alias,
    }),
  );
  const id = findMatchingItem(name, items, aliases);
  return items.find((item) => item.id === id) ?? null;
}

export async function listAliases(): Promise<Map<number, string[]>> {
  const rows = await sql`select stock_item_id, alias from stock_item_aliases order by id`;
  const byItem = new Map<number, string[]>();
  for (const row of rows as { stock_item_id: string; alias: string }[]) {
    const id = Number(row.stock_item_id);
    byItem.set(id, [...(byItem.get(id) ?? []), row.alias]);
  }
  return byItem;
}

export type StockItemPatch = Omit<StockItem, "id" | "supplierId">;

export async function updateItem(id: number, patch: StockItemPatch): Promise<void> {
  await sql`
    update stock_items set
      name = ${patch.name},
      unit = ${patch.unit},
      contents_measure = ${patch.contentsMeasure},
      contents_size = ${patch.contentsSize},
      pack_size = ${patch.packSize},
      threshold_qty = ${patch.thresholdQty},
      target_qty = ${patch.targetQty}
    where id = ${id}
  `;
}
