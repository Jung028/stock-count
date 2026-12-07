import { formatMl } from "~/features/menu/domain/units";
import type { RecipeMeasure } from "~/features/menu/domain/units";
import type { ContentsMeasure } from "~/features/stock/domain/types";
import { matchDish, type CateringOrder, type Extra } from "./needs";

/** A menu item as the order report needs it. `portion` is the share of the recipe one dish uses (1, or a size's share of a batch). */
export type ReportMenuItem = {
  id: number;
  name: string;
  /** Catering names that also mean this item. */
  aliases?: string[];
  portion: number;
  ingredients: { stockItemId: number; name: string; amount: number; measure: RecipeMeasure }[];
  extras: Extra[];
};

export type ReportStock = Map<number, { qty: number; unit: string; contentsMeasure: ContentsMeasure; contentsSize: number }>;

export type ReportMeasure = "g" | "ml" | "each" | "unit";

/** One stock item's total for an order, in the recipe's measure. `have` is null when stock can't be put in that measure. */
export type ReportRow = { stockItemId: number; name: string; measure: ReportMeasure; unit: string; need: number; have: number | null; short: number | null };

export type DishStatus = "ok" | "not-on-menu" | "no-recipe";

export type OrderReport = { dishes: { dish: string; qty: number; status: DishStatus; rows: ReportRow[] }[]; ingredients: ReportRow[]; extras: ReportRow[] };

/** Lines whose menu item is gone (or never matched) are matched again by dish name. */
export function relinkOrders(orders: CateringOrder[], menu: { id: number; name: string; aliases?: string[] }[]): CateringOrder[] {
  const ids = new Set(menu.map((item) => item.id));
  return orders.map((order) => ({
    ...order,
    lines: order.lines.map((line) => (line.menuItemId !== null && ids.has(line.menuItemId) ? line : { ...line, menuItemId: matchDish(line.dish, menu) })),
  }));
}

function family(measure: RecipeMeasure): { measure: ReportMeasure; factor: number } {
  if (measure === "kg") return { measure: "g", factor: 1000 };
  if (measure === "L") return { measure: "ml", factor: 1000 };
  return { measure, factor: 1 };
}

function onHandIn(measure: ReportMeasure, item: ReportStock extends Map<number, infer V> ? V : never): number | null {
  if (measure === "unit") return item.qty;
  if (measure === "each") return item.contentsMeasure === "each" ? item.qty * (item.contentsSize || 1) : item.qty;
  return item.contentsMeasure === measure ? item.qty * item.contentsSize : null;
}

type Totals = Map<string, ReportRow>;

function addTo(rows: Totals, stock: ReportStock, stockItemId: number, name: string, measure: ReportMeasure, amount: number): string {
  const key = `${stockItemId}:${measure}`;
  const row = rows.get(key) ?? { stockItemId, name, measure, unit: stock.get(stockItemId)?.unit ?? "", need: 0, have: null, short: null };
  row.need += amount;
  rows.set(key, row);
  return key;
}

/** Adds what `qty` of a menu item uses: recipe ingredients into `ingredients`, extras into `extras`. Returns the keys it touched. */
function addDish(item: ReportMenuItem, qty: number, stock: ReportStock, ingredients: Totals, extras: Totals): string[] {
  const keys: string[] = [];
  for (const ingredient of item.ingredients) {
    const { measure, factor } = family(ingredient.measure);
    keys.push(addTo(ingredients, stock, ingredient.stockItemId, ingredient.name, measure, ingredient.amount * factor * item.portion * qty));
  }
  for (const extra of item.extras) keys.push(addTo(extras, stock, extra.stockItemId, extra.name, "each", extra.qty * qty));
  return keys;
}

function finish(rows: Totals, stock: ReportStock): ReportRow[] {
  return [...rows.values()].map((row) => {
    const item = stock.get(row.stockItemId);
    const have = item ? onHandIn(row.measure, item) : null;
    return { ...row, have, short: have === null ? null : Math.max(0, row.need - have) };
  });
}

/** Everything one catering order takes: per dish, and in total (recipe ingredients and extras × qty, summed per stock item). */
export function orderReport(order: CateringOrder, menu: ReportMenuItem[], stock: ReportStock): OrderReport {
  const byId = new Map(menu.map((item) => [item.id, item]));
  const ingredients: Totals = new Map();
  const extras: Totals = new Map();

  const dishes = order.lines.map((line) => {
    const item = line.menuItemId === null ? undefined : byId.get(line.menuItemId);
    if (!item) return { dish: line.dish, qty: line.qty, status: "not-on-menu" as const, rows: [] };
    addDish(item, line.qty, stock, ingredients, extras);
    const own: Totals = new Map();
    const ownExtras: Totals = new Map();
    addDish(item, line.qty, stock, own, ownExtras);
    const status: DishStatus = item.ingredients.length === 0 && item.extras.length === 0 ? "no-recipe" : "ok";
    return { dish: line.dish, qty: line.qty, status, rows: [...finish(own, stock), ...finish(ownExtras, stock)] };
  });

  return { dishes, ingredients: finish(ingredients, stock), extras: finish(extras, stock) };
}

/** What to buy for every order dated today or later: one row per stock item, with the earliest date it is needed by. */
export function toBuy(orders: CateringOrder[], menu: ReportMenuItem[], stock: ReportStock, today: string): (ReportRow & { by: string })[] {
  const byId = new Map(menu.map((item) => [item.id, item]));
  const totals: Totals = new Map();
  const by = new Map<string, string>();
  for (const order of orders) {
    if (order.deliveryDate < today) continue;
    for (const line of order.lines) {
      const item = line.menuItemId === null ? undefined : byId.get(line.menuItemId);
      if (!item) continue;
      for (const key of addDish(item, line.qty, stock, totals, totals)) {
        const earliest = by.get(key);
        if (earliest === undefined || order.deliveryDate < earliest) by.set(key, order.deliveryDate);
      }
    }
  }
  return finish(totals, stock)
    .map((row) => ({ ...row, by: by.get(`${row.stockItemId}:${row.measure}`)! }))
    .sort((a, b) => a.by.localeCompare(b.by) || a.name.localeCompare(b.name));
}

/** What Home's card lists: rows still to buy, or whose stock can't be checked, by date then name. */
export function stillToBuy<T extends ReportRow & { by: string }>(rows: T[]): T[] {
  return rows.filter((row) => row.short === null || row.short > 0).sort((a, b) => a.by.localeCompare(b.by) || a.name.localeCompare(b.name));
}

/** "3.26 kg", "400 g", "1.3 L", "2 tin": an amount in the row's own measure. */
export function formatAmount(value: number, row: Pick<ReportRow, "measure" | "unit">): string {
  const n = (x: number) => String(+x.toFixed(2));
  if (row.measure === "g") return value >= 1000 ? `${n(value / 1000)} kg` : `${n(value)} g`;
  if (row.measure === "ml") return formatMl(value);
  if (row.measure === "unit") return `${n(value)} ${row.unit}`;
  return n(value);
}
