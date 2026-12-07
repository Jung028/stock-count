import type { RecipeMeasure } from "./units";

export interface CatalogIngredient {
  stockItemId: number;
  name: string;
  /** The stock item's own unit, shown when the measure is "unit". */
  unit: string;
  amount: number;
  measure: RecipeMeasure;
}

export interface CatalogExtra {
  stockItemId: number;
  name: string;
  unit: string;
  /** How many one serving uses. */
  qty: number;
}

export interface CatalogSize {
  id: number;
  label: string;
  ml: number | null;
}

/** A menu item as the Menu screen shows it: one ingredient list, optional batch size, sizes with ml. */
export interface CatalogItem {
  id: number;
  name: string;
  category: string | null;
  yieldMl: number | null;
  sizes: CatalogSize[];
  ingredients: CatalogIngredient[];
  /** Packaging and other non-food stock one serving uses, never scaled. */
  extras: CatalogExtra[];
  /** Other names for this item, as catering platforms write it. */
  aliases: string[];
  soldLastWeek: number;
}

export interface MenuItemInput {
  id: number | null;
  name: string;
  category: string | null;
  yieldMl: number | null;
  sizes: { label: string; ml: number | null }[];
  ingredients: { stockItemId: number; amount: number; measure: RecipeMeasure }[];
  /** Left out: the item's extras stay as they are. */
  extras?: { stockItemId: number; qty: number }[];
}

export interface CupSize {
  id: number;
  name: string;
  ml: number;
}

/** The size a menu item gets when it has no sizes of its own, so every sale still has a size to point at. */
export const DEFAULT_SIZE_LABEL = "Regular";
