import { createServerFn } from "@tanstack/react-start";
import { addCateringOrder, deleteCateringOrder, listCateringOrders } from "~/features/catering/infrastructure/catering-repository";
import { readCateringPdf } from "~/features/catering/infrastructure/ai-catering-reader";
import { cateringNeeds, matchDish, type CateringLine, type CateringOrder, type NeedsResult } from "~/features/catering/domain/needs";
import { listCatalog } from "~/features/menu/infrastructure/menu-catalog-repository";
import { loadStockRows } from "./internal/stock-rows";
import { localToday } from "./internal/local-today";

export type CateringData = { orders: CateringOrder[]; result: NeedsResult; menu: { id: number; name: string }[] };

export const cateringDataServerFn = createServerFn({ method: "GET" }).handler(async (): Promise<CateringData> => {
  const [orders, catalog, stock] = await Promise.all([listCateringOrders(), listCatalog(), loadStockRows()]);
  const onHand = new Map(stock.map((row) => [row.id, row.qty]));
  return {
    orders,
    result: cateringNeeds(orders, catalog, onHand, localToday()),
    menu: catalog.map((item) => ({ id: item.id, name: item.name })),
  };
});

export type CateringReadOutcome =
  | { kind: "read"; orderRef: string; date: string; lines: CateringLine[] }
  | { kind: "error"; message: string };

export const readCateringPdfServerFn = createServerFn({ method: "POST" })
  .validator((data: { file: string }) => data)
  .handler(async ({ data }): Promise<CateringReadOutcome> => {
    try {
      const base64 = data.file.slice(data.file.indexOf(",") + 1);
      const reading = await readCateringPdf(Buffer.from(base64, "base64"));
      const menu = await listCatalog();
      return { kind: "read", orderRef: reading.orderRef, date: reading.date, lines: reading.lines.map((line) => ({ ...line, menuItemId: matchDish(line.dish, menu) })) };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      return { kind: "error", message: message.includes("ANTHROPIC_API_KEY") ? "Reading files needs the AI key, which this app does not have yet." : message };
    }
  });

export const saveCateringOrderServerFn = createServerFn({ method: "POST" })
  .validator((order: Omit<CateringOrder, "id" | "createdAt">) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(order.deliveryDate)) throw new Error("Pick the delivery day");
    const lines = order.lines
      .map((line) => ({ dish: line.dish.trim(), qty: Number(line.qty), menuItemId: line.menuItemId ?? null }))
      .filter((line) => line.dish !== "" && line.qty > 0);
    if (lines.length === 0) throw new Error("Add a dish to save");
    return { orderRef: order.orderRef.trim(), deliveryDate: order.deliveryDate, lines };
  })
  .handler(({ data }) => addCateringOrder(data));

export const deleteCateringOrderServerFn = createServerFn({ method: "POST" })
  .validator((id: string) => id)
  .handler(({ data }) => deleteCateringOrder(data));
