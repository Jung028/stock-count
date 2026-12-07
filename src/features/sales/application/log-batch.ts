import type { RecipeLineWithItem } from "~/features/menu/domain/types";
import type { Movement, NewMovement } from "~/features/stock/domain/types";

export type GetBatchRecipe = (menuItemId: number, madeMl: number) => Promise<RecipeLineWithItem[]>;
export type AddMovements = (rows: NewMovement[]) => Promise<Movement[]>;

/** "Made a batch": takes the batch's ingredients off stock. A batch is not a sale, so no sale row is written. */
export async function logBatch(menuItemId: number, madeMl: number, getBatchRecipe: GetBatchRecipe, addMovements: AddMovements): Promise<Movement[]> {
  if (!(madeMl > 0)) throw new Error("Enter how much you made.");
  const lines = await getBatchRecipe(menuItemId, madeMl);
  if (lines.length === 0) return [];
  return addMovements(lines.map((line) => ({ itemId: line.stockItemId, change: -line.amount, kind: "sale" })));
}
