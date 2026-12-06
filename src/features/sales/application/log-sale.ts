import type { RecipeLineWithItem } from "~/features/menu/domain/types";
import type { Movement, NewMovement } from "~/features/stock/domain/types";
import type { NewSale, Sale } from "~/features/sales/domain/types";

export type GetRecipeForSize = (menuItemSizeId: number) => Promise<RecipeLineWithItem[]>;
export type RecordSale = (sale: NewSale) => Promise<Sale>;
export type AddMovements = (rows: NewMovement[]) => Promise<Movement[]>;

export async function logSale(
  menuItemSizeId: number,
  quantity: number,
  getRecipeForSize: GetRecipeForSize,
  recordSale: RecordSale,
  addMovements: AddMovements,
): Promise<Movement[]> {
  const recipe = await getRecipeForSize(menuItemSizeId);
  const sale = await recordSale({ menuItemSizeId, quantity });

  if (recipe.length === 0) return [];

  const rows: NewMovement[] = recipe.map((line) => ({
    itemId: line.stockItemId,
    change: -(line.amount * quantity),
    kind: "sale",
    saleId: sale.id,
  }));

  return addMovements(rows);
}
