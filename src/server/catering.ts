import { createServerFn } from "@tanstack/react-start";
import { addCateringOrder, deleteCateringOrder } from "~/features/catering/infrastructure/catering-repository";
import { readCateringPdf } from "~/features/catering/infrastructure/ai-catering-reader";
import { matchDish, type CateringLine, type CateringOrder } from "~/features/catering/domain/needs";
import { listCatalog, saveMenuItem } from "~/features/menu/infrastructure/menu-catalog-repository";
import { loadCateringData, type CateringData } from "./internal/catering-data";

export type { CateringData } from "./internal/catering-data";

export const cateringDataServerFn = createServerFn({ method: "GET" }).handler((): Promise<CateringData> => loadCateringData());

/** Catering › Add to menu: a menu item named exactly as the dish (category "Catering"). Returns the existing one when the name is taken. */
export const addCateringDishServerFn = createServerFn({ method: "POST" })
  .validator((name: string) => {
    if (!name.trim()) throw new Error("The dish needs a name");
    return name.trim();
  })
  .handler(async ({ data }) => {
    const existing = matchDish(data, await listCatalog());
    if (existing !== null) return existing;
    return saveMenuItem({ id: null, name: data, category: "Catering", yieldMl: null, sizes: [], ingredients: [], extras: [] });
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
      return { kind: "read", orderRef: reading.orderRef, date: reading.date, lines: reading.lines.map((line) => ({ ...line, menuItemId: null })) };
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
