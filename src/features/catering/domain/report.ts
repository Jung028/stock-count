import type { RecipeMeasure } from "~/features/menu/domain/units";
import type { ContentsMeasure } from "~/features/stock/domain/types";
import { matchDish, type CateringOrder, type Extra } from "./needs";

/** A menu item as the order report needs it. `portion` is the share of the recipe one dish uses (1, or a size's share of a batch). */
export type ReportMenuItem = {
  id: number;
  name: string;
  portion: number;
  ingredients: { stockItemId: number; name: string; amount: number; measure: RecipeMeasure }[];
  extras: Extra[];
};

export type ReportStock = Map<number, { qty: number; unit: string; contentsMeasure: ContentsMeasure; contentsSize: number }>;

export type ReportMeasure = "g" | "ml" | "each" | "unit";

/** One stock item's total for an order, in the recipe's measure. `have` is null when stock can't be put in that measure. */
export type ReportRow = { stockItemId: number; name: string; measure: ReportMeasure; unit: string; need: number; have: number | null; short: number | null };

export type DishStatus = "ok" | "not-on-menu" | "no-recipe";

export type OrderReport = { dishes: { dish: string; qty: number; status: DishStatus }[]; ingredients: ReportRow[]; extras: ReportRow[] };

/** Lines whose menu item is gone (or never matched) are matched again by dish name. */
export function relinkOrders(orders: CateringOrder[], menu: { id: number; name: string }[]): CateringOrder[] {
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

/** Everything one catering order takes: recipe ingredients and extras, times each dish's qty, summed per stock item. */
export function orderReport(order: CateringOrder, menu: ReportMenuItem[], stock: ReportStock): OrderReport {
  const byId = new Map(menu.map((item) => [item.id, item]));
  const ingredients = new Map<string, ReportRow>();
  const extras = new Map<string, ReportRow>();

  function add(rows: Map<string, ReportRow>, stockItemId: number, name: string, measure: ReportMeasure, amount: number) {
    const key = `${stockItemId}:${measure}`;
    const row = rows.get(key) ?? { stockItemId, name, measure, unit: stock.get(stockItemId)?.unit ?? "", need: 0, have: null, short: null };
    row.need += amount;
    rows.set(key, row);
  }

  const dishes = order.lines.map((line) => {
    const item = line.menuItemId === null ? undefined : byId.get(line.menuItemId);
    if (!item) return { dish: line.dish, qty: line.qty, status: "not-on-menu" as const };
    for (const ingredient of item.ingredients) {
      const { measure, factor } = family(ingredient.measure);
      add(ingredients, ingredient.stockItemId, ingredient.name, measure, ingredient.amount * factor * item.portion * line.qty);
    }
    for (const extra of item.extras) add(extras, extra.stockItemId, extra.name, "each", extra.qty * line.qty);
    const status: DishStatus = item.ingredients.length === 0 && item.extras.length === 0 ? "no-recipe" : "ok";
    return { dish: line.dish, qty: line.qty, status };
  });

  const finish = (rows: Map<string, ReportRow>) =>
    [...rows.values()].map((row) => {
      const item = stock.get(row.stockItemId);
      const have = item ? onHandIn(row.measure, item) : null;
      return { ...row, have, short: have === null ? null : Math.max(0, row.need - have) };
    });

  return { dishes, ingredients: finish(ingredients), extras: finish(extras) };
}
