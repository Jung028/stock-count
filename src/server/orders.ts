import { createServerFn } from "@tanstack/react-start";
import { findOrCreate, list as listSuppliers, setSchedule } from "~/features/orders/infrastructure/supplier-repository";
import { createOrder, listOrders, markOrderPlaced, type SavedOrderLine } from "~/features/orders/infrastructure/order-repository";
import { listInvoices } from "~/features/count/infrastructure/invoice-repository";
import { updateItem } from "~/features/stock/infrastructure/stock-item-repository";
import type { DeliverySchedule } from "~/features/orders/domain/delivery-schedule";
import { getSettings } from "~/shared/infrastructure/settings-repository";
import { loadStockRows } from "./internal/stock-rows";

export const suppliersServerFn = createServerFn({ method: "GET" }).handler(() => listSuppliers());

export const orderDataServerFn = createServerFn({ method: "GET" }).handler(async () => {
  const [suppliers, stock, orders, invoices, settings] = await Promise.all([listSuppliers(), loadStockRows(), listOrders(), listInvoices(), getSettings()]);
  return { suppliers, stock, orders, settings, invoiceSuppliers: [...new Set(invoices.map((invoice) => invoice.supplierName).filter((name): name is string => !!name))] };
});

function checkSchedule(schedule: DeliverySchedule): DeliverySchedule {
  if (schedule.mode === "days" && schedule.days.length === 0) throw new Error("Pick at least one delivery day");
  return {
    mode: schedule.mode,
    days: schedule.days.filter((day) => Number.isInteger(day) && day >= 0 && day <= 6),
    every: schedule.mode === "every" ? Math.max(1, Math.floor(schedule.every ?? 1)) : null,
    leadDays: Math.max(0, Math.min(7, Math.floor(schedule.leadDays))),
  };
}

export const saveScheduleServerFn = createServerFn({ method: "POST" })
  .validator((data: { name: string; schedule: DeliverySchedule }) => {
    if (!data.name.trim()) throw new Error("Add a supplier name");
    return { name: data.name.trim(), schedule: checkSchedule(data.schedule) };
  })
  .handler(async ({ data }) => {
    const supplier = await findOrCreate(data.name);
    await setSchedule(supplier.id, data.schedule);
  });

export const createOrderServerFn = createServerFn({ method: "POST" })
  .validator((data: { supplierName: string; deliveryDate: string | null; lines: SavedOrderLine[] }) => {
    if (!data.supplierName.trim()) throw new Error("Add a supplier name");
    const lines = data.lines.filter((line) => line.name.trim() !== "" && line.quantity > 0);
    if (lines.length === 0) throw new Error("Pick at least one item");
    return { ...data, supplierName: data.supplierName.trim(), lines };
  })
  .handler(async ({ data }) => {
    await findOrCreate(data.supplierName);
    return createOrder(data);
  });

export const markOrderedServerFn = createServerFn({ method: "POST" })
  .validator((id: string) => id)
  .handler(({ data }) => markOrderPlaced(data));

/** "Keep at least": sets the item's order level from the New order dialog. */
export const keepAtLeastServerFn = createServerFn({ method: "POST" })
  .validator((data: { id: number; level: number }) => data)
  .handler(async ({ data }) => {
    const row = (await loadStockRows()).find((item) => item.id === data.id);
    if (!row || !(data.level > 0)) return;
    await updateItem(row.id, {
      name: row.name,
      unit: row.unit,
      contentsMeasure: row.contentsMeasure,
      contentsSize: row.contentsSize,
      packSize: row.packSize,
      thresholdQty: data.level,
      targetQty: Math.max(data.level, row.targetQty),
    });
  });
