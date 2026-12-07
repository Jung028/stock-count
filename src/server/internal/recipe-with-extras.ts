import { getRecipeForSize } from "~/features/menu/infrastructure/menu-repository";
import { extrasForSize } from "~/features/menu/infrastructure/menu-catalog-repository";
import type { RecipeLineWithItem } from "~/features/menu/domain/types";

/** What one sale of this size takes off stock: its recipe plus the extras one serving uses. */
export async function recipeWithExtras(menuItemSizeId: number): Promise<RecipeLineWithItem[]> {
  const [recipe, extras] = await Promise.all([getRecipeForSize(menuItemSizeId), extrasForSize(menuItemSizeId)]);
  return [...recipe, ...extras];
}
