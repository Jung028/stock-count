import { sql } from "~/shared/infrastructure/db";
import { ingredientsForSize } from "~/features/menu/infrastructure/menu-catalog-repository";
import type {
  MenuItem,
  MenuItemSize,
  MenuItemWithSizes,
  NewRecipeLine,
  RecipeLine,
  RecipeLineWithItem,
} from "~/features/menu/domain/types";

interface MenuItemRow {
  id: string;
  name: string;
}

interface MenuItemSizeRow {
  id: string;
  menu_item_id: string;
  label: string;
  sort_order: number;
}

interface RecipeLineRow {
  id: string;
  menu_item_size_id: string;
  stock_item_id: string;
  amount: string;
}

interface ListRow {
  menu_item_id: string;
  menu_item_name: string;
  size_id: string | null;
  size_label: string | null;
  size_sort_order: number | null;
  line_id: string | null;
  stock_item_id: string | null;
  amount: string | null;
  stock_item_name: string | null;
  unit: string | null;
}

function toMenuItem(row: MenuItemRow): MenuItem {
  return { id: Number(row.id), name: row.name };
}

function toMenuItemSize(row: MenuItemSizeRow): MenuItemSize {
  return {
    id: Number(row.id),
    menuItemId: Number(row.menu_item_id),
    label: row.label,
    sortOrder: row.sort_order,
  };
}

function toRecipeLine(row: RecipeLineRow): RecipeLine {
  return {
    id: Number(row.id),
    menuItemSizeId: Number(row.menu_item_size_id),
    stockItemId: Number(row.stock_item_id),
    amount: Number(row.amount),
  };
}

export async function addItem(name: string): Promise<MenuItem> {
  const [row] = await sql`insert into menu_items (name) values (${name}) returning *`;
  return toMenuItem(row);
}

export async function addSize(menuItemId: number, label: string, sortOrder: number): Promise<MenuItemSize> {
  const [row] = await sql`
    insert into menu_item_sizes (menu_item_id, label, sort_order)
    values (${menuItemId}, ${label}, ${sortOrder})
    returning *
  `;
  return toMenuItemSize(row);
}

export async function setRecipe(menuItemSizeId: number, lines: NewRecipeLine[]): Promise<RecipeLine[]> {
  return sql.begin(async (tx) => {
    await tx`delete from recipe_lines where menu_item_size_id = ${menuItemSizeId}`;
    if (lines.length === 0) return [];
    const inserted = await tx`
      insert into recipe_lines ${tx(
        lines.map((line) => ({
          menu_item_size_id: menuItemSizeId,
          stock_item_id: line.stockItemId,
          amount: line.amount,
        })),
      )}
      returning *
    `;
    return inserted.map(toRecipeLine);
  });
}

export async function listItems(): Promise<MenuItemWithSizes[]> {
  const rows: ListRow[] = await sql`
    select
      mi.id as menu_item_id, mi.name as menu_item_name,
      mis.id as size_id, mis.label as size_label, mis.sort_order as size_sort_order,
      rl.id as line_id, rl.stock_item_id, rl.amount,
      si.name as stock_item_name, si.unit
    from menu_items mi
    left join menu_item_sizes mis on mis.menu_item_id = mi.id
    left join recipe_lines rl on rl.menu_item_size_id = mis.id
    left join stock_items si on si.id = rl.stock_item_id
    order by mi.id, mis.sort_order, mis.id, rl.id
  `;

  const items = new Map<number, MenuItemWithSizes>();
  for (const row of rows) {
    const itemId = Number(row.menu_item_id);
    let item = items.get(itemId);
    if (!item) {
      item = { id: itemId, name: row.menu_item_name, sizes: [] };
      items.set(itemId, item);
    }

    if (row.size_id === null) continue;
    const sizeId = Number(row.size_id);
    let size = item.sizes.find((s) => s.id === sizeId);
    if (!size) {
      size = {
        id: sizeId,
        menuItemId: itemId,
        label: row.size_label as string,
        sortOrder: row.size_sort_order as number,
        recipe: [],
      };
      item.sizes.push(size);
    }

    if (row.line_id === null) continue;
    size.recipe.push({
      id: Number(row.line_id),
      menuItemSizeId: sizeId,
      stockItemId: Number(row.stock_item_id),
      amount: Number(row.amount),
      stockItemName: row.stock_item_name as string,
      unit: row.unit as string,
    });
  }

  return [...items.values()];
}

/** A size's own recipe lines; a size without any takes its share of the item's ingredient list. */
export async function getRecipeForSize(menuItemSizeId: number): Promise<RecipeLineWithItem[]> {
  const own = await ownRecipeForSize(menuItemSizeId);
  return own.length > 0 ? own : ingredientsForSize(menuItemSizeId);
}

async function ownRecipeForSize(menuItemSizeId: number): Promise<RecipeLineWithItem[]> {
  const rows = await sql`
    select rl.id as line_id, rl.stock_item_id, rl.amount, si.name as stock_item_name, si.unit
    from recipe_lines rl
    join stock_items si on si.id = rl.stock_item_id
    where rl.menu_item_size_id = ${menuItemSizeId}
    order by rl.id
  `;
  return rows.map((row: { line_id: string; stock_item_id: string; amount: string; stock_item_name: string; unit: string }) => ({
    id: Number(row.line_id),
    menuItemSizeId,
    stockItemId: Number(row.stock_item_id),
    amount: Number(row.amount),
    stockItemName: row.stock_item_name,
    unit: row.unit,
  }));
}

export async function sizeUsage(): Promise<{ label: string; menuItemCount: number }[]> {
  const rows = await sql`
    select (array_agg(label order by id))[1] as label, count(distinct menu_item_id)::int as menu_item_count
    from menu_item_sizes
    group by lower(label)
    order by lower(label)
  `;
  return rows.map((row: { label: string; menu_item_count: number }) => ({ label: row.label, menuItemCount: row.menu_item_count }));
}
