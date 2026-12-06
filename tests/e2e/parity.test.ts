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
});
