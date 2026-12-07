import type { ContentsMeasure } from "~/features/stock/domain/types";

/** How a recipe states an amount. "unit" means the stock item's own unit (one tin, one carton). */
export type RecipeMeasure = "unit" | "g" | "kg" | "ml" | "L" | "each";

export const RECIPE_MEASURES: RecipeMeasure[] = ["g", "kg", "ml", "L", "each", "unit"];

interface StockShape {
  contentsMeasure: ContentsMeasure;
  contentsSize: number;
}

/** Turns a recipe amount into stock units (tins, cartons). Null when the two cannot be compared. */
export function toStockUnits(amount: number, measure: RecipeMeasure, item: StockShape): number | null {
  if (measure === "unit") return amount;
  if (measure === "each") return item.contentsMeasure === "each" ? amount / (item.contentsSize || 1) : amount;
  const base = measure === "kg" || measure === "L" ? amount * 1000 : amount;
  const family = measure === "g" || measure === "kg" ? "g" : "ml";
  if (item.contentsMeasure !== family || !(item.contentsSize > 0)) return null;
  return base / item.contentsSize;
}

/** Why an amount cannot come off stock, in words for the person. */
export function cannotConvertReason(measure: RecipeMeasure, item: StockShape): string {
  if (item.contentsMeasure === "each") return `set how much is in one of these, in ${measure === "g" || measure === "kg" ? "g" : "ml"}`;
  return "units do not match";
}

/** Share of a batch: a size of `sizeMl` out of a recipe that makes `yieldMl`. */
export function portionOf(sizeMl: number | null, yieldMl: number | null): number {
  if (!yieldMl || !sizeMl) return 1;
  return sizeMl / yieldMl;
}

export function formatMl(ml: number): string {
  return ml >= 1000 ? `${+(ml / 1000).toFixed(2)} L` : `${+ml.toFixed(1)} ml`;
}
