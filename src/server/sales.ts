import { createServerFn } from "@tanstack/react-start";
import { getRecipeForSize } from "~/features/menu/infrastructure/menu-repository";
import { ingredientsForBatch, listCatalog } from "~/features/menu/infrastructure/menu-catalog-repository";
import { recordSale } from "~/features/sales/infrastructure/sale-repository";
import { logSale } from "~/features/sales/application/log-sale";
import { logBatch } from "~/features/sales/application/log-batch";
import { add } from "~/features/stock/infrastructure/movement-repository";
import { loadStockRows } from "./internal/stock-rows";

export const saleDataServerFn = createServerFn({ method: "GET" }).handler(async () => {
  const [catalog, stock] = await Promise.all([listCatalog(), loadStockRows()]);
  return {
    catalog,
    stock: stock.map((row) => ({ id: row.id, name: row.name, unit: row.unit, qty: row.qty, counted: row.counted, contentsMeasure: row.contentsMeasure, contentsSize: row.contentsSize })),
  };
});

export const logSaleServerFn = createServerFn({ method: "POST" })
  .validator((data: { menuItemSizeId: number; quantity: number }) => {
    if (!(data.quantity > 0)) throw new Error("Enter how many you sold.");
    return data;
  })
  .handler(async ({ data }) => (await logSale(data.menuItemSizeId, data.quantity, getRecipeForSize, recordSale, add)).length);

export const logBatchServerFn = createServerFn({ method: "POST" })
  .validator((data: { menuItemId: number; madeMl: number }) => data)
  .handler(async ({ data }) => (await logBatch(data.menuItemId, data.madeMl, ingredientsForBatch, add)).length);
