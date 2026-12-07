import {
  createItem, findByAlias, list, listAliases, listPhotos,
} from "~/features/stock/infrastructure/stock-item-repository";
import { onHand, latestDeliveryDates } from "~/features/stock/infrastructure/movement-repository";
import { latestOrderMarks } from "~/features/orders/infrastructure/order-mark-repository";
import { findOrCreate, list as listSuppliers } from "~/features/orders/infrastructure/supplier-repository";
import { getSettings } from "~/shared/infrastructure/settings-repository";
import { stockStatus, type StatusTone } from "~/features/stock/ui/stock-status";
import type { ContentsMeasure } from "~/features/stock/domain/types";

// Server-only helpers. Only server-function handlers may import this file: the browser bundle strips
// those imports, but would keep a plain function exported from a src/server/*.ts file, and with it the database.

export interface StockRow {
  id: number;
  name: string;
  unit: string;
  contentsMeasure: ContentsMeasure;
  contentsSize: number;
  packSize: number | null;
  thresholdQty: number;
  targetQty: number;
  supplierId: number | null;
  supplierName: string | null;
  otherNames: string[];
  photo: string | null;
  qty: number;
  counted: boolean;
  onOrder: boolean;
  daysLeft: number | null;
  status: { tone: StatusTone; label: string };
}

/** Every stock item with what the screens need about it. */
export async function loadStockRows(): Promise<StockRow[]> {
  const [items, levels, aliases, photos, marks, deliveries, suppliers, settings] = await Promise.all([
    list(), onHand(), listAliases(), listPhotos(), latestOrderMarks(), latestDeliveryDates(), listSuppliers(), getSettings(),
  ]);
  const levelById = new Map(levels.map((row) => [row.itemId, row]));
  const supplierName = new Map(suppliers.map((supplier) => [supplier.id, supplier.name]));
  return items
    .map((item) => {
      const level = levelById.get(item.id);
      const mark = marks.get(item.id);
      const delivery = deliveries.get(item.id);
      const onOrder = mark !== undefined && (delivery === undefined || delivery < mark);
      const qty = level?.qty ?? 0;
      const daysLeft = level?.daysLeft ?? null;
      const counted = level !== undefined;
      return {
        ...item,
        supplierName: item.supplierId === null ? null : (supplierName.get(item.supplierId) ?? null),
        otherNames: aliases.get(item.id) ?? [],
        photo: photos.get(item.id) ?? null,
        qty,
        counted,
        onOrder,
        daysLeft,
        status: stockStatus({ qty, thresholdQty: item.thresholdQty, daysLeft, counted, onOrder, warnDays: settings.warnDays }),
      };
    })
    .sort((a, b) => (a.daysLeft ?? 99) - (b.daysLeft ?? 99) || a.name.localeCompare(b.name));
}

export interface NewItemInput {
  name: string;
  unit: string;
  contentsMeasure: ContentsMeasure;
  contentsSize: number;
  thresholdQty: number;
  targetQty: number;
  supplierName: string | null;
}

/** Adds an item, unless one already goes by that name; returns its id either way. */
export async function addStockItem(input: NewItemInput): Promise<number> {
  const name = input.name.trim();
  if (name === "") throw new Error("Add a name for this item.");
  const existing = await findByAlias(name);
  if (existing) return existing.id;
  const supplier = input.supplierName?.trim() ? await findOrCreate(input.supplierName.trim()) : null;
  const created = await createItem({
    name,
    unit: input.unit.trim() || "each",
    contentsMeasure: input.contentsMeasure,
    contentsSize: input.contentsMeasure === "each" ? 1 : input.contentsSize || 1,
    thresholdQty: Math.max(0, input.thresholdQty || 0),
    targetQty: Math.max(0, input.targetQty || input.thresholdQty || 0),
    supplierId: supplier?.id ?? null,
  });
  return created.id;
}

