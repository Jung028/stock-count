import { sql } from "./db";

/** Settings › Test data › Clear all data: empties every table so the app starts from nothing. */
export async function clearAllData(): Promise<void> {
  await sql`
    truncate movements, sales, recipe_lines, menu_item_aliases, menu_item_extras, menu_ingredients, menu_item_sizes, menu_items, menu_categories,
      cup_sizes, order_marks, orders, draft_lines, drafts, stock_item_aliases, stock_items, suppliers,
      settings, catering_orders
    restart identity cascade`;
}
