import { createServerFn } from "@tanstack/react-start";
import {
  addCateringOrder, cateringRules, cateringStock, deleteCateringOrder, listCateringOrders, saveCateringRules, setCateringStock,
} from "~/features/catering/infrastructure/catering-repository";
import { PACK_ITEMS, defaultPackRules, type PackOrder, type PackRules } from "~/features/catering/domain/packing";

export const cateringDataServerFn = createServerFn({ method: "GET" }).handler(async () => {
  const [orders, stock, rules] = await Promise.all([listCateringOrders(), cateringStock(), cateringRules()]);
  return { orders, stock, rules: rules ?? defaultPackRules() };
});

export const addCateringOrderServerFn = createServerFn({ method: "POST" })
  .validator((order: Omit<PackOrder, "id">) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(order.deliveryDate)) throw new Error("Pick the delivery day");
    const lines = order.lines.filter((line) => line.dish.trim() && line.qty > 0).map((line) => ({ ...line, dish: line.dish.trim() }));
    if (lines.length === 0) throw new Error("Add a dish to confirm");
    return { ...order, lines };
  })
  .handler(({ data }) => addCateringOrder(data));

export const deleteCateringOrderServerFn = createServerFn({ method: "POST" })
  .validator((id: string) => id)
  .handler(({ data }) => deleteCateringOrder(data));

export const setCateringStockServerFn = createServerFn({ method: "POST" })
  .validator((data: { item: string; qty: number }) => {
    if (!PACK_ITEMS.some((item) => item.id === data.item)) throw new Error("Unknown packing item");
    return { item: data.item, qty: Math.max(0, Math.floor(Number(data.qty) || 0)) };
  })
  .handler(({ data }) => setCateringStock(data.item, data.qty));

export const saveCateringRulesServerFn = createServerFn({ method: "POST" })
  .validator((rules: PackRules) => rules)
  .handler(({ data }) => saveCateringRules(data));
