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

export interface NewStockItem {
  name: string;
  unit: string;
  contentsMeasure: StockItem["contentsMeasure"];
  contentsSize: number;
  thresholdQty: number;
  targetQty: number;
  supplierId: number | null;
}

export async function createItem(item: NewStockItem): Promise<StockItem> {
  const [row] = await sql`
    insert into stock_items (name, unit, contents_measure, contents_size, threshold_qty, target_qty, supplier_id)
    values (${item.name}, ${item.unit}, ${item.contentsMeasure}, ${item.contentsSize}, ${item.thresholdQty}, ${item.targetQty}, ${item.supplierId})
    returning *
  `;
  return toStockItem(row);
}

export async function listPhotos(): Promise<Map<number, string>> {
  const rows = await sql`select id, photo from stock_items where photo is not null`;
  return new Map(rows.map((row: { id: string; photo: string }): [number, string] => [Number(row.id), row.photo]));
}

export async function setPhoto(id: number, photo: string | null): Promise<void> {
  await sql`update stock_items set photo = ${photo} where id = ${id}`;
}

/** Saves another name for an item. A name already used by any item is left where it is (DR-05). */
export async function addAlias(id: number, alias: string, source: "count" | "invoice" | "menu" = "count"): Promise<void> {
  await sql`
    insert into stock_item_aliases (stock_item_id, alias, source) values (${id}, ${alias}, ${source})
    on conflict (lower(alias)) do nothing
  `;
}

export async function removeAlias(id: number, alias: string): Promise<void> {
  await sql`delete from stock_item_aliases where stock_item_id = ${id} and lower(alias) = lower(${alias})`;
}

/** Shows an other name everywhere: it becomes the item's name, and the old name becomes an other name. */
export async function makeMainName(id: number, alias: string): Promise<void> {
  await sql.begin(async (tx) => {
    const [item] = await tx`select name from stock_items where id = ${id}`;
    if (!item) return;
    await tx`delete from stock_item_aliases where stock_item_id = ${id} and lower(alias) = lower(${alias})`;
    await tx`update stock_items set name = ${alias} where id = ${id}`;
    await tx`
      insert into stock_item_aliases (stock_item_id, alias, source) values (${id}, ${item.name}, 'count')
      on conflict (lower(alias)) do nothing
    `;
  });
}
