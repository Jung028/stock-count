import { listCateringOrders } from "~/features/catering/infrastructure/catering-repository";
import type { CateringOrder } from "~/features/catering/domain/needs";
import { relinkOrders, stillToBuy, toBuy, type ReportMenuItem, type ReportRow, type ReportStock } from "~/features/catering/domain/report";
import { portionOf } from "~/features/menu/domain/units";
import { listCatalog } from "~/features/menu/infrastructure/menu-catalog-repository";
import { loadStockRows } from "./stock-rows";
import { localToday } from "./local-today";

/** What the Catering page works from: it matches dishes and adds up totals itself, so the review updates as you type. */
export type CateringData = {
  orders: CateringOrder[];
  menu: ReportMenuItem[];
  stock: [number, ReportStock extends Map<number, infer V> ? V : never][];
  today: string;
};

export async function loadCateringData(): Promise<CateringData> {
  const [saved, catalog, stock] = await Promise.all([listCateringOrders(), listCatalog(), loadStockRows()]);
  return {
    orders: relinkOrders(saved, catalog),
    menu: catalog.map((item) => ({
      id: item.id,
      name: item.name,
      aliases: item.aliases,
      portion: portionOf(item.sizes[0]?.ml ?? null, item.yieldMl),
      ingredients: item.ingredients.map(({ stockItemId, name, amount, measure }) => ({ stockItemId, name, amount, measure })),
      extras: item.extras,
    })),
    stock: stock.map((row) => [row.id, { qty: row.qty, unit: row.unit, contentsMeasure: row.contentsMeasure, contentsSize: row.contentsSize }]),
    today: localToday(),
  };
}

/** Home's card: every stock item still to buy for upcoming catering orders, soonest first. */
export async function cateringStillToBuy(): Promise<(ReportRow & { by: string })[]> {
  const data = await loadCateringData();
  return stillToBuy(toBuy(data.orders, data.menu, new Map(data.stock), data.today));
}
