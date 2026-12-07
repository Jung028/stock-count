import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { sql, runMigrations } from "~/shared/infrastructure/db";
import { addAlias, createItem, listAliases, listPhotos, list, makeMainName, removeAlias, setPhoto } from "~/features/stock/infrastructure/stock-item-repository";
import { findOrCreate, list as listSuppliers, setSchedule } from "~/features/orders/infrastructure/supplier-repository";
import { createOrder, listOrders, markOrderPlaced } from "~/features/orders/infrastructure/order-repository";
import { latestOrderMarks } from "~/features/orders/infrastructure/order-mark-repository";
import {
  addCategory, deleteCupSize, deleteMenuItem, ingredientsForBatch, listCatalog, listCategories, listCupSizes, saveCupSize, saveMenuItem,
} from "~/features/menu/infrastructure/menu-catalog-repository";
import { getRecipeForSize } from "~/features/menu/infrastructure/menu-repository";
import { recordSale } from "~/features/sales/infrastructure/sale-repository";
import { getSettings, saveSettings } from "~/shared/infrastructure/settings-repository";
import { deleteInvoice, invoiceAdds, invoiceFile, listInvoices, setInvoiceHeader } from "~/features/count/infrastructure/invoice-repository";
import { save } from "~/features/count/infrastructure/draft-repository";
import { onHand } from "~/features/stock/infrastructure/movement-repository";
import { addCateringOrder, cateringRules, cateringStock, deleteCateringOrder, listCateringOrders, saveCateringRules, setCateringStock } from "~/features/catering/infrastructure/catering-repository";
import { clearAllData } from "~/shared/infrastructure/clear-all";

let milkId = 0;
let tinId = 0;

beforeAll(async () => {
  await runMigrations();
  milkId = (await createItem({ name: "Fresh milk", unit: "carton", contentsMeasure: "ml", contentsSize: 1000, thresholdQty: 10, targetQty: 20, supplierId: null })).id;
  tinId = (await createItem({ name: "Condensed milk", unit: "tin", contentsMeasure: "g", contentsSize: 395, thresholdQty: 0, targetQty: 0, supplierId: null })).id;
});

afterAll(async () => {
  await sql`drop table if exists catering_orders, catering_stock, settings, orders, cup_sizes, menu_categories, menu_ingredients, order_marks, sales, recipe_lines, menu_item_sizes, menu_items, movements, draft_lines, drafts, stock_item_aliases, stock_items, suppliers cascade`;
  await sql`drop view if exists stock_on_hand`;
});

describe("stock items", () => {
  test("createItem adds an item the list returns", async () => {
    expect((await list()).map((item) => item.name).sort()).toEqual(["Condensed milk", "Fresh milk"]);
  });
  test("a photo is saved and cleared", async () => {
    await setPhoto(milkId, "data:image/jpeg;base64,AAA");
    expect((await listPhotos()).get(milkId)).toBe("data:image/jpeg;base64,AAA");
    await setPhoto(milkId, null);
    expect((await listPhotos()).has(milkId)).toBe(false);
  });
  test("other names: add, make main (old name kept as an other name), remove", async () => {
    await addAlias(tinId, "COND MILK 395G");
    await makeMainName(tinId, "COND MILK 395G");
    expect((await list()).find((item) => item.id === tinId)?.name).toBe("COND MILK 395G");
    expect((await listAliases()).get(tinId)).toEqual(["Condensed milk"]);
    await makeMainName(tinId, "Condensed milk");
    await removeAlias(tinId, "cond milk 395g");
    expect((await listAliases()).get(tinId)).toBeUndefined();
  });
});

describe("suppliers and orders", () => {
  test("findOrCreate matches any case, and a schedule is saved", async () => {
    const metro = await findOrCreate("Metro Dairy");
    expect((await findOrCreate("metro dairy")).id).toBe(metro.id);
    await setSchedule(metro.id, { mode: "days", days: [1, 3, 5], every: null, leadDays: 1 });
    expect((await listSuppliers())[0]?.schedule).toEqual({ mode: "days", days: [1, 3, 5], every: null, leadDays: 1 });
  });
  test("a saved order is listed, and placing it marks its stock items on order", async () => {
    const order = await createOrder({ supplierName: "Metro Dairy", deliveryDate: "2026-12-09", lines: [{ itemId: milkId, name: "Fresh milk", quantity: 18, unit: "carton" }, { itemId: null, name: "Straws", quantity: 2, unit: "box" }] });
    expect((await listOrders())[0]).toMatchObject({ supplierName: "Metro Dairy", deliveryDate: "2026-12-09", orderedAt: null });
    await markOrderPlaced(order.id);
    await markOrderPlaced(order.id); // twice is harmless
    expect((await listOrders())[0]?.orderedAt).not.toBeNull();
    expect((await latestOrderMarks()).has(milkId)).toBe(true);
    expect(await sql`select count(*)::int as n from order_marks`).toEqual([{ n: 1 }]);
  });
});

describe("menu", () => {
  let kopiId = 0;
  test("an item with a batch recipe and sizes is saved and listed", async () => {
    kopiId = await saveMenuItem({
      id: null, name: "Kopi", category: "Beverages", yieldMl: 5000,
      sizes: [{ label: "Cup", ml: 395 }],
      ingredients: [{ stockItemId: tinId, amount: 1000, measure: "g" }, { stockItemId: milkId, amount: 2, measure: "L" }],
    });
    const [kopi] = await listCatalog();
    expect(kopi).toMatchObject({ name: "Kopi", category: "Beverages", yieldMl: 5000, sizes: [{ label: "Cup", ml: 395 }] });
    expect(kopi?.ingredients.map((line) => [line.name, line.amount, line.measure])).toEqual([["Condensed milk", 1000, "g"], ["Fresh milk", 2, "L"]]);
    expect(await listCategories()).toEqual(["Beverages"]);
  });
  test("a size with no recipe of its own takes its share of the batch, in stock units", async () => {
    const [kopi] = await listCatalog();
    const recipe = await getRecipeForSize(kopi!.sizes[0]!.id);
    expect(recipe.find((line) => line.stockItemId === tinId)?.amount).toBeCloseTo((1000 * 395) / 5000 / 395); // 79 g of a 395 g tin
    expect(recipe.find((line) => line.stockItemId === milkId)?.amount).toBeCloseTo((2000 * 395) / 5000 / 1000);
  });
  test("a batch takes its share too", async () => {
    const lines = await ingredientsForBatch(kopiId, 2500);
    expect(lines.find((line) => line.stockItemId === tinId)?.amount).toBeCloseTo(500 / 395);
  });
  test("no sizes means one Regular size, and a removed size with sales is kept", async () => {
    const id = await saveMenuItem({ id: null, name: "Iced tea", category: null, yieldMl: null, sizes: [], ingredients: [] });
    const item = (await listCatalog()).find((entry) => entry.id === id)!;
    expect(item.sizes.map((size) => size.label)).toEqual(["Regular"]);
    await recordSale({ menuItemSizeId: item.sizes[0]!.id, quantity: 2 });
    await saveMenuItem({ id, name: "Iced tea", category: null, yieldMl: null, sizes: [{ label: "Large", ml: 500 }], ingredients: [] });
    expect((await listCatalog()).find((entry) => entry.id === id)!.sizes.map((size) => size.label).sort()).toEqual(["Large", "Regular"]);
    expect((await listCatalog()).find((entry) => entry.id === id)!.soldLastWeek).toBe(2);
    expect(await deleteMenuItem(id)).toBe(false);
    expect(await deleteMenuItem(kopiId)).toBe(true);
  });
  test("categories and cup sizes; renaming a cup renames the menu sizes that use it", async () => {
    await addCategory("Food");
    await addCategory("food");
    expect(await listCategories()).toEqual(["Beverages", "Food"]);
    await saveCupSize({ id: null, name: "Large", ml: 500 });
    const [large] = await listCupSizes();
    await saveCupSize({ id: large!.id, name: "Big", ml: 520 });
    expect(await listCupSizes()).toEqual([{ id: large!.id, name: "Big", ml: 520 }]);
    expect((await listCatalog()).flatMap((entry) => entry.sizes).some((size) => size.label === "Big" && size.ml === 520)).toBe(true);
    await deleteCupSize(large!.id);
    expect(await listCupSizes()).toEqual([]);
  });
});

describe("settings, invoices, catering", () => {
  test("settings default, then save", async () => {
    expect(await getSettings()).toEqual({ businessName: "", warnDays: 3, messageStyle: "Friendly" });
    await saveSettings({ businessName: "Kopi & Co · Sydney", warnDays: 5, messageStyle: "Short" });
    expect(await getSettings()).toEqual({ businessName: "Kopi & Co · Sydney", warnDays: 5, messageStyle: "Short" });
  });
  test("an invoice keeps its header, total and file; deleting can take its stock back out", async () => {
    const id = crypto.randomUUID();
    await save({ id, source: "invoice", date: "2026-12-07", lines: [{ stockItemId: milkId, name: "Fresh milk", quantity: 2, cartonSize: 6, packSize: 1, resolution: "confirmed", skipped: false, price: 12.5, unit: "case" }] });
    await setInvoiceHeader(id, { supplierName: "Metro Dairy", invoiceNo: "INV-1", file: "data:image/png;base64,BBB" });
    await sql`update drafts set status = 'confirmed', confirmed_at = now() where id = ${id}`;
    await sql`insert into movements (item_id, change, kind, draft_id, line_number) values (${milkId}, 12, 'delivery', ${id}, 0)`;
    expect((await listInvoices())[0]).toMatchObject({ supplierName: "Metro Dairy", invoiceNo: "INV-1", total: 25, lineCount: 1, hasFile: true });
    expect(await invoiceFile(id)).toBe("data:image/png;base64,BBB");
    expect(await invoiceAdds(id)).toEqual([{ itemName: "Fresh milk", unit: "carton", qty: 12 }]);
    const before = (await onHand()).find((row) => row.itemId === milkId)?.qty ?? 0;
    await deleteInvoice(id, true);
    expect((await onHand()).find((row) => row.itemId === milkId)?.qty ?? 0).toBe(before - 12);
    expect(await listInvoices()).toEqual([]);
  });
  test("catering orders and stock", async () => {
    await addCateringOrder({ source: "buffet", deliveryDate: "2026-12-10", attendees: 20, reference: "Sample", lines: [{ dish: "Beef rendang", qty: 20, options: ["Extra Mixed Veg"] }] });
    const [order] = await listCateringOrders();
    expect(order).toMatchObject({ source: "buffet", deliveryDate: "2026-12-10", attendees: 20, lines: [{ dish: "Beef rendang", qty: 20, options: ["Extra Mixed Veg"] }] });
    expect(await cateringRules()).toBeNull();
    await saveCateringRules({ "buffet:beef rendang": { source: "buffet", label: "Beef rendang", lines: [], guess: false, ignore: [] } });
    expect(Object.keys((await cateringRules())!)).toEqual(["buffet:beef rendang"]);
    await setCateringStock("TRAY", 7.6);
    expect(await cateringStock()).toEqual({ TRAY: 7 });
    await deleteCateringOrder(order!.id);
    expect(await listCateringOrders()).toEqual([]);
  });
  test("clear all data empties everything", async () => {
    await clearAllData();
    expect(await list()).toEqual([]);
    expect(await getSettings()).toEqual({ businessName: "", warnDays: 3, messageStyle: "Friendly" });
  });
});
