import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from "bun:test";
import type { SQL } from "bun";
import type { Browser, Page } from "playwright-core";
import { chromeInstalled, freshDatabase, newPage, openBrowser, seed, startApp, visit, type App } from "./harness";

// One step per interaction in docs/PARITY.md, in the same order. Each step does what a person does in the
// prototype and checks the app answers the same way.

setDefaultTimeout(60_000);
const run = chromeInstalled() ? describe : describe.skip;
if (!chromeInstalled()) console.warn("Parity test skipped: Google Chrome is not installed.");

let db: SQL;
let app: App;
let browser: Browser;
let page: Page;

run("parity with the Voice Stock Prototype", () => {
  beforeAll(async () => {
    db = await freshDatabase();
    await seed(db);
    app = await startApp();
    browser = await openBrowser();
    page = await newPage(browser);
  }, 180_000);

  afterAll(async () => {
    await browser?.close();
    await app?.stop();
    await db?.close();
  });

  test("P-01 sidebar shows the five tabs with badges; tapping a tab opens its screen", async () => {
    await visit(page, "/");
    const nav = page.locator("aside");
    for (const label of ["Home", "Stock", "Menu", "Orders", "More"]) await expect(nav.getByRole("link", { name: new RegExp(label) }).count()).resolves.toBe(1);
    await expect(nav.getByRole("link", { name: /Stock/ }).innerText()).resolves.toMatch(/\d/);
    await nav.getByRole("link", { name: /Stock/ }).click();
    await page.getByRole("heading", { name: "Stock" }).waitFor();
    expect(page.url()).toEndWith("/stock");
  });

  const dialog = () => page.getByRole("dialog").last();
  const toast = (text: string | RegExp) => page.getByRole("status").filter({ hasText: text }).first().waitFor();
  const button = (name: string | RegExp) => page.getByRole("button", { name }).first();

  test("P-02 count by voice: heard, reviewed, confirmed, shown on Stock", async () => {
    await visit(page, "/");
    await button("Start counting").click();
    await dialog().getByRole("button", { name: /Audio/ }).click();
    await page.evaluate(() => ((window as unknown as { __speech: string }).__speech = "kopi powder, sixteen packs"));
    await button("Record").click();
    await expect(dialog().locator("[data-live-words]").innerText()).resolves.toBe("“kopi powder, sixteen packs”");
    await button("Stop").click();
    await dialog().getByText("Sure").waitFor();
    await button(/Review 1 lines/).click();
    await dialog().getByRole("heading", { name: "Review count" }).waitFor();
    await button("Confirm 1 line").click();
    await toast(/Stock updated/);
    await page.waitForURL(/\/stock$/);
    await expect(page.locator('[data-stock-row="Kopi powder"]').innerText()).resolves.toContain("16 pack");
  });

  test("P-03 Stock › Add item: a new item typed in joins the list", async () => {
    await button("Add item").click();
    await dialog().getByRole("heading", { name: "Add stock" }).waitFor();
    await dialog().getByLabel("Item name").first().fill("Oat milk");
    await dialog().getByLabel(/Quantity for/).first().fill("4");
    await button(/Confirm 1 line/).click();
    await toast(/Stock updated/);
    await page.locator('[data-stock-row="Oat milk"]').waitFor();
  });

  test("P-04 Stock › Edit item: another name is saved and shown", async () => {
    await page.getByRole("button", { name: "Edit Green onions" }).click();
    await dialog().getByLabel("Add another name").fill("SPRING ONION");
    await dialog().getByRole("button", { name: "Add", exact: true }).click();
    await dialog().locator('[data-other-name="SPRING ONION"]').waitFor();
    await button("Save item").click();
    await toast("Item saved");
    await page.locator('[data-stock-row="Green onions"]', { hasText: "Also called: SPRING ONION" }).waitFor();
  });

  test("P-05 Home › Add invoice: test invoice checked and confirmed", async () => {
    await visit(page, "/");
    await button("Add invoice").click();
    await button("Load test invoice (temporary)").click();
    await dialog().getByRole("heading", { name: "Check invoice" }).waitFor({ timeout: 20_000 });
    await expect(dialog().getByPlaceholder("Supplier name").inputValue()).resolves.toBe("Asia Pantry");
    await button("Confirm invoice").click();
    const anyway = page.getByRole("button", { name: "Confirm anyway" });
    if (await anyway.isVisible().catch(() => false)) await anyway.click();
    await toast("Invoice saved");
    await page.locator('[data-invoice-row="Asia Pantry"]').waitFor();
  });

  test("P-06 More › Invoices › Delete: both choices offered, invoice removed", async () => {
    await page.locator('[data-invoice-row="Asia Pantry"]').getByRole("button", { name: "Delete" }).click();
    await dialog().getByRole("heading", { name: "Delete this invoice?" }).waitFor();
    await dialog().getByText("Delete the invoice only").waitFor();
    await dialog().getByText("Delete and take these amounts out of stock").click();
    await dialog().getByRole("button", { name: "Delete invoice" }).click();
    await toast("Invoice deleted");
    await page.getByText("No invoices yet. Tap Upload invoice.").waitFor();
  });

  test("P-07 Menu › Import menu: the test menu is added", async () => {
    await visit(page, "/menu");
    await button("Import menu").click();
    await button("Load test menu (temporary)").click();
    await dialog().getByRole("heading", { name: "Draft menu" }).waitFor({ timeout: 10_000 });
    await button(/Add 1 item to menu/).click();
    await page.waitForURL(/\/menu$/);
    await page.locator('[data-menu-row="Kopi"]').waitFor();
  });

  test("P-07b Menu › Import menu › Say it: listens until Stop, then reads the words into a draft", async () => {
    await visit(page, "/menu");
    await button("Import menu").click();
    await dialog().getByRole("group").getByRole("button", { name: "Say it" }).click();
    await page.evaluate(() => ((window as unknown as { __speech: string }).__speech = "Teh tarik: black tea eight grams, condensed milk thirty grams"));
    await button("Record").click();
    await expect(dialog().locator("[data-live-words]").innerText()).resolves.toContain("Teh tarik: black tea eight grams");
    await button("Stop").click();
    await dialog().getByRole("heading", { name: "Draft menu" }).waitFor({ timeout: 10_000 });
    await dialog().getByText("Teh tarik", { exact: true }).waitFor();
    await dialog().getByText(/2 ingredients/).waitFor();
    await dialog().getByRole("button", { name: "Close" }).first().click();
  });

  test("P-08 Menu › item: sold, sizes, ingredients and Edit recipe", async () => {
    await page.locator('[data-menu-row="Kopi"]').click();
    await dialog().getByText("Sold last week").waitFor();
    await dialog().getByText("Cup · 395 ml").waitFor();
    await dialog().getByText(/Condensed milk 1000 g/).waitFor();
    await dialog().getByRole("button", { name: "Edit recipe" }).click();
    await dialog().getByRole("heading", { name: "Edit recipe" }).waitFor();
    await dialog().getByRole("button", { name: "Cancel" }).click();
  });

  test("P-09 Menu › Log sale: stock is taken off", async () => {
    await button("Log sale").click();
    await dialog().getByRole("heading", { name: "Log a sale" }).waitFor();
    await dialog().getByRole("button", { name: "Log sale" }).click();
    await toast(/Logged 1 × Kopi/);
  });

  test("P-10 Orders › Order from a supplier: order created with the prototype's message", async () => {
    await visit(page, "/orders");
    await button("Order from Metro Dairy").click();
    await dialog().getByRole("heading", { name: "New order" }).waitFor();
    const add = dialog().getByRole("button", { name: "Add", exact: true }).first();
    if (await add.isVisible().catch(() => false)) await add.click();
    await button("Create order").click();
    await toast("Order created");
    await expect(page.locator('[data-order-card="Metro Dairy"] [data-order-message]').innerText()).resolves.toMatch(/^Hi Metro Dairy, order for us:\n- Fresh milk: \d+ carton[\s\S]*Thanks!$/);
  });

  test("P-11 Orders › Copy and Mark ordered", async () => {
    const card = page.locator('[data-order-card="Metro Dairy"]');
    await card.getByRole("button", { name: "Copy" }).click();
    await toast("Message copied");
    await card.getByRole("button", { name: "Mark ordered" }).click();
    await toast("Marked as ordered");
    await card.getByText("Ordered").first().waitFor();
  });

  test("P-12 More › Suppliers › Set days", async () => {
    await visit(page, "/more?sub=suppliers");
    await page.getByRole("button", { name: "Set days" }).first().click();
    await dialog().getByRole("heading", { name: "Delivery days" }).waitFor();
    await dialog().getByRole("button", { name: /Save/ }).last().click();
    await toast("Delivery days saved");
    await page.getByText(/Mon, Wed, Fri/).first().waitFor();
  });

  test("P-13 More › Cup sizes › Add size", async () => {
    await visit(page, "/more?sub=cups");
    await button("Add size").click();
    await dialog().getByLabel("Name").fill("Large");
    await dialog().getByPlaceholder("e.g. 400").fill("400");
    await button("Save size").click();
    await toast("Size saved. Future sales use it.");
    await page.getByText("400 ml · not used yet").waitFor();
  });

  test("P-14 More › Settings › Save: Home shows the business name", async () => {
    await visit(page, "/more?sub=settings");
    await page.getByLabel("Business name").fill("Kopi & Co · Sydney");
    await button("Save changes").click();
    await toast("Saved");
    await visit(page, "/");
    await page.getByText("Kopi & Co · Sydney").first().waitFor();
  });

  test("P-15 More › Catering: an order added by hand is listed, and tapping it shows what it needs", async () => {
    const [dish] = await db`insert into menu_items (name, category) values ('Nasi Lemak (Individual Box)', 'Catering') returning id`;
    await db`insert into menu_item_sizes (menu_item_id, label, sort_order) values (${dish.id}, 'Regular', 0)`;
    await db`insert into menu_ingredients (menu_item_id, stock_item_id, amount, measure) select ${dish.id}, id, 1, 'unit' from stock_items where name = 'Condensed milk'`;
    await visit(page, "/more?sub=catering");
    await page.getByRole("heading", { name: "Catering" }).waitFor();
    await expect(button("Connect WhatsApp").isDisabled()).resolves.toBe(true);
    await button("Upload order PDF").waitFor();
    await button("Add manually").click();
    await page.locator('input[type="date"]').fill("2099-12-08");
    await page.getByRole("textbox", { name: "Order number" }).fill("P15");
    await page.getByRole("textbox", { name: "Dish" }).first().fill("Nasi Lemak (Individual Box)");
    await page.getByRole("spinbutton", { name: "Qty" }).first().fill("5");
    // A second dish under the catering platform's own name, linked to the menu item while checking the order.
    await button("Add dish").click();
    await page.getByRole("textbox", { name: "Dish" }).nth(1).fill("NL Box");
    await page.getByRole("spinbutton", { name: "Qty" }).nth(1).fill("2");
    await button("What NL Box uses").click();
    await page.getByRole("combobox", { name: "Link NL Box to a menu item" }).selectOption({ label: "Nasi Lemak (Individual Box)" });
    await toast("NL Box linked to Nasi Lemak (Individual Box)");
    await page.getByRole("list", { name: "NL Box uses" }).getByText("Condensed milk × 2 tin").waitFor();
    await button("Save order").click();
    await toast("Order saved");
    await expect(page.locator('[data-catering-order="P15"]').innerText()).resolves.toMatch(/7 items/);
    await page.getByRole("region", { name: "Needs setting up" }).getByText("No extras set").waitFor();
    await expect(page.getByRole("region", { name: "To buy" }).locator('[data-report-row="Condensed milk"]').innerText()).resolves.toMatch(/need 7 tin/);
    await page.locator('[data-catering-order="P15"]').click();
    await dialog().getByRole("button", { name: /Nasi Lemak \(Individual Box\) × 5/ }).click();
    await dialog().getByRole("list", { name: "Nasi Lemak (Individual Box) uses" }).getByText("Condensed milk × 5 tin").waitFor();
    await expect(dialog().getByLabel("Total for this order").locator('[data-report-row="Condensed milk"]').innerText()).resolves.toMatch(/need 7 tin/);
    await dialog().getByRole("button", { name: "Close" }).first().click();
    // Home lists what is still to buy for catering, and links to the full list.
    await visit(page, "/");
    const toBuy = page.getByRole("region", { name: "To buy for catering" });
    await expect(toBuy.locator('[data-home-buy="Condensed milk"]').innerText()).resolves.toMatch(/buy 2.2 tin/);
    await toBuy.locator('[data-home-buy="Condensed milk"]').click();
    await page.getByRole("region", { name: "To buy" }).waitFor();
  });

  test("P-16 Home › Scan as you go: demo reads, flags are fixed, count is saved", async () => {
    await visit(page, "/");
    await button("Scan as you go (new draft)").click();
    await button("Record the shelf (demo)").click();
    await button("Stop and read").click();
    await dialog().locator("[data-scan-line='102']").waitFor({ timeout: 15_000 });
    await dialog().getByRole("button", { name: "Condensed milk (Carnation)" }).click();
    await dialog().getByRole("button", { name: "It is Coconut cream" }).click();
    await dialog().getByRole("button", { name: "Yes, 15 is right" }).click();
    await button("Confirm stock count").click();
    await dialog().getByText("Saved in one step.").waitFor();
    await dialog().getByRole("button", { name: "Close" }).first().click();
  });

  test("P-17 phone: bottom tab bar instead of the sidebar", async () => {
    const phone = await newPage(browser, 390, 844);
    await visit(phone, "/");
    await phone.getByRole("navigation", { name: "Main" }).waitFor();
    await expect(phone.locator("aside").isVisible()).resolves.toBe(false);
    await phone.context().close();
  });

  test("P-18 More › Settings › Clear all data", async () => {
    await visit(page, "/more?sub=settings");
    await button("Clear all data").click();
    await toast("All data cleared");
    await visit(page, "/stock");
    await page.getByText("No stock yet.").waitFor();
  });
});
