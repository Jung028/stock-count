/**
 * Test data: a sample menu for the individual dishes of the test catering order
 * (EatFirst RIPPLSYD-RPPLG716551). Each dish gets a menu item with a sample recipe, linked to the
 * catering name. Re-runnable: dishes that already match a menu item, and stock items that already
 * exist, are left as they are.
 *
 * Run against the dev database with `bun run seed:catering`.
 */
import { sql } from "./db";
import { addCategory, linkCateringName, listCatalog, saveMenuItem } from "~/features/menu/infrastructure/menu-catalog-repository";
import { createItem } from "~/features/stock/infrastructure/stock-item-repository";
import { matchDish } from "~/features/catering/domain/needs";
import type { ContentsMeasure } from "~/features/stock/domain/types";
import type { RecipeMeasure } from "~/features/menu/domain/units";

/** A stock item: how it is counted, and what one of it holds. */
type Stock = { unit: string; measure: ContentsMeasure; size: number };

const STOCK: Record<string, Stock> = {
  "Jasmine Rice": { unit: "kg", measure: "g", size: 1000 },
  "Coconut Milk": { unit: "tin", measure: "ml", size: 400 },
  Sambal: { unit: "kg", measure: "g", size: 1000 },
  "Ikan Bilis": { unit: "kg", measure: "g", size: 1000 },
  "Roasted Peanuts": { unit: "kg", measure: "g", size: 1000 },
  Eggs: { unit: "dozen", measure: "each", size: 12 },
  Cucumber: { unit: "kg", measure: "g", size: 1000 },
  "Yellow Noodles": { unit: "kg", measure: "g", size: 1000 },
  "Laksa Paste": { unit: "kg", measure: "g", size: 1000 },
  "Tofu Puffs": { unit: "pack", measure: "g", size: 200 },
  "Bean Sprouts": { unit: "kg", measure: "g", size: 1000 },
  "Chicken Breast": { unit: "kg", measure: "g", size: 1000 },
  "Chicken Thigh": { unit: "kg", measure: "g", size: 1000 },
  "Peanut Sauce": { unit: "kg", measure: "g", size: 1000 },
  "Red Onion": { unit: "kg", measure: "g", size: 1000 },
  "Kecap Manis": { unit: "bottle", measure: "ml", size: 620 },
  "Beef Chuck": { unit: "kg", measure: "g", size: 1000 },
  "Rendang Paste": { unit: "kg", measure: "g", size: 1000 },
  "Curry Paste": { unit: "kg", measure: "g", size: 1000 },
  Potatoes: { unit: "kg", measure: "g", size: 1000 },
  Cabbage: { unit: "kg", measure: "g", size: 1000 },
  Carrots: { unit: "kg", measure: "g", size: 1000 },
  "Japanese Mayonnaise": { unit: "bottle", measure: "g", size: 500 },
  "Sesame Dressing": { unit: "bottle", measure: "ml", size: 300 },
  "Sesame Seeds": { unit: "pack", measure: "g", size: 200 },
  "Firm Tofu": { unit: "pack", measure: "g", size: 300 },
  "Coke No Sugar 375 ml": { unit: "can", measure: "each", size: 1 },
  "Diet Coke 375 ml": { unit: "can", measure: "each", size: 1 },
  "Bundaberg Ginger Beer 375 ml": { unit: "bottle", measure: "each", size: 1 },
  "Fanta 375 ml": { unit: "can", measure: "each", size: 1 },
};

type Line = [stock: keyof typeof STOCK, amount: number, measure: RecipeMeasure];

/** Catering name → the menu item it becomes, with one serving's recipe. */
const DISHES: { catering: string; name: string; category: string; recipe: Line[] }[] = [
  {
    catering: "Nasi Lemak (Individual Box)",
    name: "Nasi Lemak",
    category: "Catering",
    recipe: [["Jasmine Rice", 100, "g"], ["Coconut Milk", 40, "ml"], ["Sambal", 40, "g"], ["Ikan Bilis", 15, "g"], ["Roasted Peanuts", 15, "g"], ["Eggs", 1, "each"], ["Cucumber", 30, "g"]],
  },
  {
    catering: "Laksa Noodle Soup",
    name: "Laksa",
    category: "Catering",
    recipe: [["Yellow Noodles", 150, "g"], ["Laksa Paste", 40, "g"], ["Coconut Milk", 100, "ml"], ["Chicken Breast", 80, "g"], ["Tofu Puffs", 30, "g"], ["Bean Sprouts", 40, "g"], ["Eggs", 0.5, "each"]],
  },
  {
    catering: "Hainanese Chicken with Rice (Individual Box)",
    name: "Hainanese Chicken Rice",
    category: "Catering",
    recipe: [["Jasmine Rice", 100, "g"], ["Chicken Breast", 150, "g"], ["Cucumber", 30, "g"]],
  },
  {
    catering: "Chicken Satay and Rice",
    name: "Chicken Satay with Rice",
    category: "Catering",
    recipe: [["Chicken Thigh", 150, "g"], ["Peanut Sauce", 60, "g"], ["Jasmine Rice", 100, "g"], ["Cucumber", 30, "g"], ["Red Onion", 15, "g"]],
  },
  {
    catering: "Nasi Goreng (Individual Box)",
    name: "Nasi Goreng",
    category: "Catering",
    recipe: [["Jasmine Rice", 120, "g"], ["Chicken Thigh", 60, "g"], ["Eggs", 1, "each"], ["Sambal", 20, "g"], ["Kecap Manis", 15, "ml"], ["Red Onion", 15, "g"], ["Cucumber", 20, "g"]],
  },
  {
    catering: "Mee Goreng (Individual Bowl)",
    name: "Mee Goreng",
    category: "Catering",
    recipe: [["Yellow Noodles", 180, "g"], ["Chicken Thigh", 60, "g"], ["Eggs", 1, "each"], ["Bean Sprouts", 30, "g"], ["Kecap Manis", 15, "ml"], ["Sambal", 15, "g"], ["Tofu Puffs", 20, "g"]],
  },
  {
    catering: "Beef Rendang with Rice (Individual Box)",
    name: "Beef Rendang with Rice",
    category: "Catering",
    recipe: [["Beef Chuck", 150, "g"], ["Rendang Paste", 40, "g"], ["Coconut Milk", 60, "ml"], ["Jasmine Rice", 100, "g"], ["Cucumber", 20, "g"]],
  },
  {
    catering: "Malaysian Curry Chicken",
    name: "Malaysian Curry Chicken",
    category: "Catering",
    recipe: [["Chicken Thigh", 180, "g"], ["Curry Paste", 40, "g"], ["Coconut Milk", 80, "ml"], ["Potatoes", 80, "g"]],
  },
  {
    catering: "Japanese Slaw Salad",
    name: "Japanese Slaw Salad",
    category: "Catering",
    recipe: [["Cabbage", 120, "g"], ["Carrots", 30, "g"], ["Japanese Mayonnaise", 25, "g"], ["Sesame Dressing", 20, "ml"], ["Sesame Seeds", 3, "g"]],
  },
  { catering: "Coke No Sugar (375ML)", name: "Coke No Sugar 375 ml", category: "Drinks", recipe: [["Coke No Sugar 375 ml", 1, "unit"]] },
  { catering: "Diet Coke (375ML)", name: "Diet Coke 375 ml", category: "Drinks", recipe: [["Diet Coke 375 ml", 1, "unit"]] },
  { catering: "Bundaberg", name: "Bundaberg Ginger Beer 375 ml", category: "Drinks", recipe: [["Bundaberg Ginger Beer 375 ml", 1, "unit"]] },
  { catering: "Fanta (375ML)", name: "Fanta 375 ml", category: "Drinks", recipe: [["Fanta 375 ml", 1, "unit"]] },
  {
    catering: "Satay Tofu and Rice",
    name: "Satay Tofu with Rice",
    category: "Catering",
    recipe: [["Firm Tofu", 150, "g"], ["Peanut Sauce", 60, "g"], ["Jasmine Rice", 100, "g"], ["Cucumber", 30, "g"], ["Red Onion", 15, "g"]],
  },
];

/** The catering names of the test order's individual dishes. */
export const CATERING_TEST_DISHES = DISHES.map((dish) => dish.catering);

async function stockIds(): Promise<Map<string, number>> {
  const rows = await sql`select id, name from stock_items`;
  return new Map(rows.map((row: { id: string; name: string }): [string, number] => [row.name.toLowerCase(), Number(row.id)]));
}

/** Adds the sample menu. Returns which catering dishes got a new menu item and which already had one. */
export async function seedCateringMenu(): Promise<{ created: string[]; kept: string[]; newStock: string[] }> {
  const created: string[] = [];
  const kept: string[] = [];
  const newStock: string[] = [];
  const stock = await stockIds();

  async function stockId(name: string): Promise<number> {
    const known = stock.get(name.toLowerCase());
    if (known !== undefined) return known;
    const shape = STOCK[name]!;
    const item = await createItem({ name, unit: shape.unit, contentsMeasure: shape.measure, contentsSize: shape.size, thresholdQty: 0, targetQty: 0, supplierId: null });
    stock.set(name.toLowerCase(), item.id);
    newStock.push(name);
    return item.id;
  }

  for (const dish of DISHES) {
    const catalog = await listCatalog();
    if (matchDish(dish.catering, catalog) !== null) {
      kept.push(dish.catering);
      continue;
    }
    const sameName = catalog.find((item) => item.name.toLowerCase() === dish.name.toLowerCase());
    let id = sameName?.id;
    if (id === undefined) {
      const ingredients = [];
      for (const [name, amount, measure] of dish.recipe) ingredients.push({ stockItemId: await stockId(name), amount, measure });
      await addCategory(dish.category);
      id = await saveMenuItem({ id: null, name: dish.name, category: dish.category, yieldMl: null, sizes: [{ label: "Regular", ml: null }], ingredients });
      created.push(dish.catering);
    } else {
      kept.push(dish.catering);
    }
    await linkCateringName(id, dish.catering);
  }
  return { created, kept, newStock };
}

if (import.meta.main) {
  const summary = await seedCateringMenu();
  console.log(`New menu items: ${summary.created.length}`);
  for (const dish of summary.created) console.log(`  + ${dish}`);
  console.log(`Already on the menu, left as they are: ${summary.kept.join(", ") || "none"}`);
  console.log(`New stock items: ${summary.newStock.join(", ") || "none"}`);
  await sql.end();
}
