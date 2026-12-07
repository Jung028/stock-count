import { addCategory, listCupSizes, saveCupSize, saveMenuItem } from "~/features/menu/infrastructure/menu-catalog-repository";
import { addAlias, findByAlias } from "~/features/stock/infrastructure/stock-item-repository";
import type { RecipeMeasure } from "~/features/menu/domain/units";
import { addStockItem } from "./stock-rows";

// Server-only: import it from server-function handlers only (see stock-rows.ts).

export interface DraftIngredient {
  name: string;
  amount: number;
  measure: RecipeMeasure;
  stockItemId: number | null;
  /** The written name, saved as another name for the item it was linked to. */
  linkedFrom: string | null;
}

export interface DraftMenuItem {
  id: number | null;
  name: string;
  category: string | null;
  yieldMl: number | null;
  sizes: { label: string; ml: number | null }[];
  ingredients: DraftIngredient[];
}

/** Saves menu items. Ingredients not in stock yet become stock items (not counted yet). Returns how many were added. */
export async function saveDraftMenu(items: DraftMenuItem[]): Promise<{ saved: number; newStock: number }> {
  let newStock = 0;
  let saved = 0;
  for (const item of items) {
    const name = item.name.trim();
    if (!name) continue;
    const ingredients = [];
    for (const line of item.ingredients) {
      const written = line.name.trim();
      if (!written) continue;
      let id = line.stockItemId ?? (await findByAlias(written))?.id ?? null;
      if (id === null) {
        const measure = line.measure === "kg" ? "g" : line.measure === "L" ? "ml" : line.measure;
        const contentsMeasure = measure === "g" || measure === "ml" ? measure : "each";
        id = await addStockItem({ name: written, unit: contentsMeasure === "each" ? "each" : contentsMeasure, contentsMeasure, contentsSize: 1, thresholdQty: 0, targetQty: 0, supplierName: null });
        newStock++;
      }
      if (line.linkedFrom?.trim()) await addAlias(id, line.linkedFrom.trim(), "menu");
      ingredients.push({ stockItemId: id, amount: line.amount, measure: line.measure });
    }
    if (item.category?.trim()) await addCategory(item.category.trim());
    for (const size of item.sizes) {
      if (size.ml !== null && !(await listCupSizes()).some((cup) => cup.name.toLowerCase() === size.label.toLowerCase())) {
        await saveCupSize({ id: null, name: size.label, ml: size.ml });
      }
    }
    await saveMenuItem({ id: item.id, name, category: item.category?.trim() || null, yieldMl: item.yieldMl, sizes: item.sizes.filter((size) => size.label.trim()), ingredients });
    saved++;
  }
  return { saved, newStock };
}

