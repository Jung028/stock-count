import { createServerFn } from "@tanstack/react-start";
import { readMenuText } from "~/features/menu/infrastructure/ai-menu-reader";
import { parseMenuText, type ParsedMenuItem } from "~/features/menu/domain/parse-menu-text";
import {
  addCategory, deleteCupSize, deleteMenuItem, listCatalog, listCategories, listCupSizes, saveCupSize, setMenuItemExtras, linkCateringName, unlinkCateringName,
} from "~/features/menu/infrastructure/menu-catalog-repository";
import { loadStockRows } from "./internal/stock-rows";
import { saveDraftMenu, type DraftMenuItem } from "./internal/save-draft-menu";

export type { DraftIngredient, DraftMenuItem } from "./internal/save-draft-menu";

export const menuDataServerFn = createServerFn({ method: "GET" }).handler(async () => {
  const [catalog, categories, cups, stock] = await Promise.all([listCatalog(), listCategories(), listCupSizes(), loadStockRows()]);
  return { catalog, categories, cups, stock: stock.map((row) => ({ id: row.id, name: row.name, unit: row.unit, qty: row.qty, otherNames: row.otherNames })) };
});

export const saveMenuServerFn = createServerFn({ method: "POST" })
  .validator((items: DraftMenuItem[]) => {
    for (const item of items) {
      if (item.ingredients.some((line) => line.name.trim() && !(line.amount >= 0))) throw new Error("Amounts can't be negative.");
    }
    return items;
  })
  .handler(({ data }) => saveDraftMenu(data));

export const deleteMenuItemServerFn = createServerFn({ method: "POST" })
  .validator((id: number) => id)
  .handler(({ data }) => deleteMenuItem(data));

export const addCategoryServerFn = createServerFn({ method: "POST" })
  .validator((name: string) => {
    if (!name.trim()) throw new Error("Add a category name");
    return name.trim();
  })
  .handler(({ data }) => addCategory(data));

export const saveCupServerFn = createServerFn({ method: "POST" })
  .validator((cup: { id: number | null; name: string; ml: number }) => {
    if (!cup.name.trim() || !(cup.ml > 0)) throw new Error("Add a name and the size");
    return { ...cup, name: cup.name.trim() };
  })
  .handler(async ({ data }) => {
    if ((await listCupSizes()).some((cup) => cup.id !== data.id && cup.name.toLowerCase() === data.name.toLowerCase())) throw new Error("That size already exists");
    await saveCupSize(data);
  });

export const deleteCupServerFn = createServerFn({ method: "POST" })
  .validator((id: number) => id)
  .handler(({ data }) => deleteCupSize(data));

export const categoriesServerFn = createServerFn({ method: "GET" }).handler(() => listCategories());

export const saveMenuExtrasServerFn = createServerFn({ method: "POST" })
  .validator((data: { menuItemId: number; extras: { stockItemId: number; qty: number }[] }) => {
    const extras = data.extras.filter((extra) => extra.stockItemId > 0);
    if (extras.some((extra) => !(extra.qty > 0))) throw new Error("Per serving must be more than 0.");
    if (new Set(extras.map((extra) => extra.stockItemId)).size !== extras.length) throw new Error("Each extra can be listed once.");
    return { menuItemId: data.menuItemId, extras };
  })
  .handler(({ data }) => setMenuItemExtras(data.menuItemId, data.extras));

const cateringName = (data: { menuItemId: number; name: string }) => {
  if (!data.name.trim()) throw new Error("Type the catering name.");
  if (!(data.menuItemId > 0)) throw new Error("Pick a menu item.");
  return data;
};

/** Links a catering platform's name for a dish to a menu item. A name linked elsewhere moves here. */
export const linkCateringNameServerFn = createServerFn({ method: "POST" })
  .validator(cateringName)
  .handler(({ data }) => linkCateringName(data.menuItemId, data.name));

export const unlinkCateringNameServerFn = createServerFn({ method: "POST" })
  .validator(cateringName)
  .handler(({ data }) => unlinkCateringName(data.menuItemId, data.name));

/** Reads spoken or pasted menu words with Claude, against the stock and menu names; the word rules take over when Claude can't. */
export const readMenuTextServerFn = createServerFn({ method: "POST" })
  .validator((text: string) => {
    if (!text.trim()) throw new Error("Say or paste your menu first.");
    return text;
  })
  .handler(async ({ data: text }): Promise<{ items: ParsedMenuItem[]; byAi: boolean }> => {
    const [catalog, stock] = await Promise.all([listCatalog(), loadStockRows()]);
    try {
      const items = await readMenuText(text, stock.map((row) => row.name), catalog.map((item) => item.name));
      return { items, byAi: true };
    } catch {
      return { items: parseMenuText(text), byAi: false };
    }
  });
