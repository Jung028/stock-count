import { sql } from "~/shared/infrastructure/db";
import { DEFAULT_SIZE_LABEL, type CatalogItem, type CupSize, type MenuItemInput } from "~/features/menu/domain/catalog";
import { portionOf, toStockUnits, type RecipeMeasure } from "~/features/menu/domain/units";
import type { RecipeLineWithItem } from "~/features/menu/domain/types";
import type { ContentsMeasure } from "~/features/stock/domain/types";

export async function listCatalog(): Promise<CatalogItem[]> {
  const items = await sql`select id, name, category, yield_ml from menu_items order by id desc`;
  const sizes = await sql`select id, menu_item_id, label, ml from menu_item_sizes order by sort_order, id`;
  const ingredients = await sql`
    select mi.menu_item_id, mi.stock_item_id, mi.amount, mi.measure, si.name, si.unit
    from menu_ingredients mi join stock_items si on si.id = mi.stock_item_id
    order by mi.sort_order, mi.id`;
  const extras = await sql`
    select mx.menu_item_id, mx.stock_item_id, mx.qty, si.name, si.unit
    from menu_item_extras mx join stock_items si on si.id = mx.stock_item_id
    order by mx.sort_order, mx.id`;
  const aliases = await sql`select menu_item_id, alias from menu_item_aliases order by id`;
  const sold = await sql`
    select sz.menu_item_id, sum(s.quantity) as quantity
    from sales s join menu_item_sizes sz on sz.id = s.menu_item_size_id
    where s.created_at >= now() - interval '7 days'
    group by sz.menu_item_id`;
  const soldById = new Map(sold.map((row: { menu_item_id: string; quantity: string }): [number, number] => [Number(row.menu_item_id), Number(row.quantity)]));
  return items.map((item: { id: string; name: string; category: string | null; yield_ml: string | null }) => {
    const id = Number(item.id);
    return {
      id,
      name: item.name,
      category: item.category,
      yieldMl: item.yield_ml === null ? null : Number(item.yield_ml),
      sizes: sizes
        .filter((size: { menu_item_id: string }) => Number(size.menu_item_id) === id)
        .map((size: { id: string; label: string; ml: string | null }) => ({ id: Number(size.id), label: size.label, ml: size.ml === null ? null : Number(size.ml) })),
      ingredients: ingredients
        .filter((line: { menu_item_id: string }) => Number(line.menu_item_id) === id)
        .map((line: { stock_item_id: string; amount: string; measure: RecipeMeasure; name: string; unit: string }) => ({
          stockItemId: Number(line.stock_item_id),
          name: line.name,
          unit: line.unit,
          amount: Number(line.amount),
          measure: line.measure,
        })),
      extras: extras
        .filter((line: { menu_item_id: string }) => Number(line.menu_item_id) === id)
        .map((line: { stock_item_id: string; qty: string; name: string; unit: string }) => ({
          stockItemId: Number(line.stock_item_id),
          name: line.name,
          unit: line.unit,
          qty: Number(line.qty),
        })),
      aliases: aliases.filter((row: { menu_item_id: string }) => Number(row.menu_item_id) === id).map((row: { alias: string }) => row.alias),
      soldLastWeek: soldById.get(id) ?? 0,
    };
  });
}

/** Adds or changes a menu item. Sizes are matched by name; a size that has sales is never deleted. */
export async function saveMenuItem(input: MenuItemInput): Promise<number> {
  return sql.begin(async (tx) => {
    let id = input.id;
    if (id === null) {
      const [row] = await tx`insert into menu_items (name, category, yield_ml) values (${input.name}, ${input.category}, ${input.yieldMl}) returning id`;
      id = Number(row.id);
    } else {
      await tx`update menu_items set name = ${input.name}, category = ${input.category}, yield_ml = ${input.yieldMl} where id = ${id}`;
    }
    if (input.category) await tx`insert into menu_categories (name) values (${input.category}) on conflict (lower(name)) do nothing`;

    const wanted = input.sizes.length > 0 ? input.sizes : [{ label: DEFAULT_SIZE_LABEL, ml: null }];
    const existing = await tx`select id, label from menu_item_sizes where menu_item_id = ${id}`;
    const keptIds: number[] = [];
    for (const [index, size] of wanted.entries()) {
      const match = existing.find((row: { label: string }) => row.label.toLowerCase() === size.label.toLowerCase());
      if (match) {
        await tx`update menu_item_sizes set label = ${size.label}, ml = ${size.ml}, sort_order = ${index} where id = ${match.id}`;
        keptIds.push(Number(match.id));
      } else {
        const [row] = await tx`insert into menu_item_sizes (menu_item_id, label, ml, sort_order) values (${id}, ${size.label}, ${size.ml}, ${index}) returning id`;
        keptIds.push(Number(row.id));
      }
    }
    for (const row of existing as { id: string }[]) {
      if (keptIds.includes(Number(row.id))) continue;
      const [used] = await tx`select 1 from sales where menu_item_size_id = ${row.id} limit 1`;
      if (!used) await tx`delete from menu_item_sizes where id = ${row.id}`;
    }

    await tx`delete from menu_ingredients where menu_item_id = ${id}`;
    for (const [index, line] of input.ingredients.entries()) {
      await tx`
        insert into menu_ingredients (menu_item_id, stock_item_id, amount, measure, sort_order)
        values (${id}, ${line.stockItemId}, ${line.amount}, ${line.measure}, ${index})`;
    }

    if (input.extras !== undefined) {
      await tx`delete from menu_item_extras where menu_item_id = ${id}`;
      for (const [index, extra] of input.extras.entries()) {
        await tx`
          insert into menu_item_extras (menu_item_id, stock_item_id, qty, sort_order)
          values (${id}, ${extra.stockItemId}, ${extra.qty}, ${index})
          on conflict (menu_item_id, stock_item_id) do update set qty = excluded.qty`;
      }
    }
    return id;
  });
}

/** Deletes a menu item unless it has sales. Returns false when it was kept. */
export async function deleteMenuItem(id: number): Promise<boolean> {
  const [used] = await sql`select 1 from sales s join menu_item_sizes sz on sz.id = s.menu_item_size_id where sz.menu_item_id = ${id} limit 1`;
  if (used) return false;
  await sql`delete from menu_items where id = ${id}`;
  return true;
}

export async function listCategories(): Promise<string[]> {
  const rows = await sql`
    select name from menu_categories
    union select category as name from menu_items where category is not null
    order by name`;
  return [...new Set(rows.map((row: { name: string }) => row.name) as string[])];
}

export async function addCategory(name: string): Promise<void> {
  await sql`insert into menu_categories (name) values (${name}) on conflict (lower(name)) do nothing`;
}

export async function listCupSizes(): Promise<CupSize[]> {
  const rows = await sql`select id, name, ml from cup_sizes order by ml, name`;
  return rows.map((row: { id: string; name: string; ml: string }) => ({ id: Number(row.id), name: row.name, ml: Number(row.ml) }));
}

/** Adds or changes a cup size. A changed size also changes every menu size with its old name (future sales only). */
export async function saveCupSize(cup: { id: number | null; name: string; ml: number }): Promise<void> {
  await sql.begin(async (tx) => {
    if (cup.id === null) {
      await tx`insert into cup_sizes (name, ml) values (${cup.name}, ${cup.ml})`;
      return;
    }
    const [old] = await tx`select name from cup_sizes where id = ${cup.id}`;
    await tx`update cup_sizes set name = ${cup.name}, ml = ${cup.ml} where id = ${cup.id}`;
    if (old) await tx`update menu_item_sizes set label = ${cup.name}, ml = ${cup.ml} where lower(label) = lower(${old.name})`;
  });
}

export async function deleteCupSize(id: number): Promise<void> {
  await sql`delete from cup_sizes where id = ${id}`;
}

interface IngredientRow {
  stock_item_id: string;
  amount: string;
  measure: RecipeMeasure;
  name: string;
  unit: string;
  contents_measure: ContentsMeasure;
  contents_size: string;
}

async function ingredientsOf(menuItemId: number): Promise<IngredientRow[]> {
  return sql`
    select mi.stock_item_id, mi.amount, mi.measure, si.name, si.unit, si.contents_measure, si.contents_size
    from menu_ingredients mi join stock_items si on si.id = mi.stock_item_id
    where mi.menu_item_id = ${menuItemId}
    order by mi.sort_order, mi.id`;
}

function scaled(rows: IngredientRow[], factor: number, menuItemSizeId: number): RecipeLineWithItem[] {
  return rows.flatMap((row, index) => {
    const units = toStockUnits(Number(row.amount) * factor, row.measure, {
      contentsMeasure: row.contents_measure,
      contentsSize: Number(row.contents_size),
    });
    if (units === null || !(units > 0)) return [];
    return [{ id: -(index + 1), menuItemSizeId, stockItemId: Number(row.stock_item_id), amount: units, stockItemName: row.name, unit: row.unit }];
  });
}

/** The item's ingredient list for one size, in stock units: the size's share of the batch, or one recipe per drink. */
export async function ingredientsForSize(menuItemSizeId: number): Promise<RecipeLineWithItem[]> {
  const [size] = await sql`
    select sz.menu_item_id, sz.ml, mi.yield_ml
    from menu_item_sizes sz join menu_items mi on mi.id = sz.menu_item_id
    where sz.id = ${menuItemSizeId}`;
  if (!size) return [];
  const factor = portionOf(size.ml === null ? null : Number(size.ml), size.yield_ml === null ? null : Number(size.yield_ml));
  return scaled(await ingredientsOf(Number(size.menu_item_id)), factor, menuItemSizeId);
}

/** What a batch of `madeMl` takes off stock. */
export async function ingredientsForBatch(menuItemId: number, madeMl: number): Promise<RecipeLineWithItem[]> {
  const [item] = await sql`select yield_ml from menu_items where id = ${menuItemId}`;
  if (!item || item.yield_ml === null) return [];
  return scaled(await ingredientsOf(menuItemId), madeMl / Number(item.yield_ml), 0);
}

/** The extras one serving of this size uses, in stock units (pieces turned into packs). Per serving: never scaled by ml. */
export async function extrasForSize(menuItemSizeId: number): Promise<RecipeLineWithItem[]> {
  const rows = await sql`
    select mx.stock_item_id, mx.qty, si.name, si.unit, si.contents_measure, si.contents_size
    from menu_item_sizes sz
    join menu_item_extras mx on mx.menu_item_id = sz.menu_item_id
    join stock_items si on si.id = mx.stock_item_id
    where sz.id = ${menuItemSizeId}
    order by mx.sort_order, mx.id`;
  return rows.map((row: { stock_item_id: string; qty: string; name: string; unit: string; contents_measure: ContentsMeasure; contents_size: string }, index: number) => ({
    id: -(index + 1),
    menuItemSizeId,
    stockItemId: Number(row.stock_item_id),
    // qty is pieces; an item counted in packs of N pieces loses qty / N packs.
    amount: toStockUnits(Number(row.qty), "each", { contentsMeasure: row.contents_measure, contentsSize: Number(row.contents_size) }) ?? Number(row.qty),
    stockItemName: row.name,
    unit: row.unit,
  }));
}

/** Replaces a menu item's extras (what one serving uses besides its recipe). */
export async function setMenuItemExtras(menuItemId: number, extras: { stockItemId: number; qty: number }[]): Promise<void> {
  await sql.begin(async (tx) => {
    await tx`delete from menu_item_extras where menu_item_id = ${menuItemId}`;
    for (const [index, extra] of extras.entries()) {
      await tx`
        insert into menu_item_extras (menu_item_id, stock_item_id, qty, sort_order)
        values (${menuItemId}, ${extra.stockItemId}, ${extra.qty}, ${index})
        on conflict (menu_item_id, stock_item_id) do update set qty = excluded.qty`;
    }
  });
}

function tidyName(name: string): string {
  return name.trim().replace(/\s+/g, " ");
}

/** Links a catering name to a menu item. A name already linked to another item moves here. */
export async function linkCateringName(menuItemId: number, name: string): Promise<void> {
  await sql`
    insert into menu_item_aliases (menu_item_id, alias) values (${menuItemId}, ${tidyName(name)})
    on conflict (lower(alias)) do update set menu_item_id = excluded.menu_item_id, alias = excluded.alias`;
}

export async function unlinkCateringName(menuItemId: number, name: string): Promise<void> {
  await sql`delete from menu_item_aliases where menu_item_id = ${menuItemId} and lower(alias) = lower(${tidyName(name)})`;
}
