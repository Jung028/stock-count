# Catering from an Order PDF: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: use superpowers:executing-plans. The user asked for native inline execution with no subagents. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace "Catering lids" with a Catering page. You upload an order PDF, and the page lists the per-dish extras (containers, lids, cutlery…) to buy before the delivery date.

**Architecture:**
- A new `menu_item_extras` table links menu items to stock items, with a per-serving quantity.
- Uploaded orders are saved in a reshaped `catering_orders`.
- A pure domain function multiplies order lines by extras and compares the totals with stock on hand.
- The PDF is read by the same Anthropic document call the invoice reader uses.

**Tech Stack:** TanStack Start server functions, Bun.sql (Postgres), React 19, Tailwind v4, bun test, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-07-catering-pdf-design.md`

## Global Constraints
- `src/server/*.ts` exports only `createServerFn` values and types. Helpers go in `src/server/internal/`.
- `runMigrations` re-runs every `.sql` file on every start, with no tracking. New migration SQL must be idempotent and must not delete data on re-run.
  - **Ruling:** reshape `catering_orders` with `alter … if exists / if not exists` instead of the spec's "drop and recreate". A drop would wipe orders on every start.
- Extras are per serving and never scaled by `yield_ml` or a size's ml.
- Uploading an order never writes movements.
- Never store customer names, phones or the per-person label table from the PDF. Never commit `docs/Test Data/catering/*.pdf`.
- "Connect WhatsApp" is a disabled button with the text "Coming soon".
- Commits use the form `type(scope): summary` and end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Gate after each task: `bun run typecheck`, `bun run lint`, `bun run test`, and `bun run build` all pass.

## Review Focus
1. **The same dish appears on two orders, or twice in one PDF.** Its needs add up and nothing is overwritten. Tested in Task 2 (`sums the same extra across dishes and orders`).
2. **A dish name differs from the menu name only by case or spacing** ("nasi lemak (individual box)"). It still matches. Tested in Task 2 (`matchDish ignores case and extra spaces`).
3. **An order whose date has passed.** It is left out of the needs but stays listed until deleted. Tested in Task 2 (`ignores orders before today`).
4. **The AI reply is wrapped in prose or code fences, or quantities come back as strings ("5").** It still parses, and a non-positive qty line is dropped. Tested in Task 3.
5. **A menu item is saved from the import flow, which sends no `extras`.** Its existing extras are kept. Tested in Task 1 (`saving without extras keeps them`).

---

### Task 1: Extras table and Menu catalog

**Files:**
- Create: `supabase/migrations/20261209000000_catering_extras.sql`
- Modify:
  - `src/features/menu/domain/catalog.ts`
  - `src/features/menu/infrastructure/menu-catalog-repository.ts`
  - `src/shared/infrastructure/clear-all.ts`
- Test: `tests/integration/menu-extras.test.ts`

**Interfaces:**
- Produces:
  - `CatalogItem.extras: { stockItemId: number; name: string; unit: string; qty: number }[]`
  - `MenuItemInput.extras?: { stockItemId: number; qty: number }[]`. When the key is absent, the existing extras are kept.
  - `extrasForSize(menuItemSizeId: number): Promise<RecipeLineWithItem[]>` in `menu-catalog-repository.ts`. Each line has `amount = qty` (unscaled) and `id` negative, as `scaled` produces.

- [ ] **Step 1: Write the migration.** It does the following:
  - `create table if not exists menu_item_extras(id bigint generated always as identity primary key, menu_item_id bigint not null references menu_items(id) on delete cascade, stock_item_id bigint not null references stock_items(id), qty numeric not null check (qty > 0), sort_order integer not null default 0)` plus `create unique index if not exists menu_item_extras_pair_idx on menu_item_extras(menu_item_id, stock_item_id)`.
  - `alter table catering_orders drop column if exists source, drop column if exists attendees, drop column if exists reference, add column if not exists order_ref text not null default ''`.
  - `drop table if exists catering_stock` and `delete from settings where key = 'cateringRules'`.
  - In `20261208000000_reference_ui.sql`, delete the `catering_stock` create and drop the `source` column and its check from the `catering_orders` create, so later runs don't recreate it.
- [ ] **Step 2: Write the failing tests** in `tests/integration/menu-extras.test.ts`. Use the `log-sale.test.ts` setup style (runMigrations, seed stock, drop tables in afterAll, adding `menu_item_extras, menu_ingredients` to the drop list).
  - `saveMenuItem with extras lists them on the catalog item`: save "Nasi Lemak" with `extras: [{stockItemId: container, qty: 1}, {stockItemId: lid, qty: 1}]`. Expect `listCatalog()` to have `extras` with names `["650 container", "650 lid"]` and qty `1`, in order.
  - `saving without extras keeps them`: save again without the `extras` key. The extras are unchanged.
  - `saving with extras: [] clears them`.
  - `extrasForSize returns per-serving qty regardless of size ml`: an item with `yieldMl: 1000` and a size of `ml: 250`. `extrasForSize(size)` gives an amount of `1`, not `0.25`.
- [ ] **Step 3: Run** `bun test tests/integration/menu-extras.test.ts`. Expect FAIL (`extras` undefined).
- [ ] **Step 4: Implement.**
  - In `listCatalog`, select the extras joined to `stock_items` and order by `sort_order, id`.
  - In `saveMenuItem`, when `input.extras !== undefined`, delete and reinsert the extras inside the same transaction.
  - Add `extrasForSize`.
  - Add `menu_item_extras` to the truncate list in `clear-all.ts`, and remove `catering_stock` from it.
- [ ] **Step 5: Run** the test file and expect PASS. Then run the full gate.
- [ ] **Step 6: Commit** with the message `feat(menu): per-serving extras for each menu item`.

### Task 2: Catering needs (pure domain)

**Files:**
- Create: `src/features/catering/domain/needs.ts`
- Delete:
  - `src/features/catering/domain/packing.ts`
  - `tests/unit/catering-packing.test.ts`
  - `parse-order.ts`, `types.ts`, `tests/unit/catering-lids.test.ts` and `tests/fixtures/catering-po-*`, if `grep` shows nothing else imports them
- Test: `tests/unit/catering-needs.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export type CateringLine = { dish: string; qty: number; menuItemId: number | null };
  export type CateringOrder = { id: string; orderRef: string; deliveryDate: string; lines: CateringLine[]; createdAt: string };
  export type Extra = { stockItemId: number; name: string; unit: string; qty: number };
  export type Need = { stockItemId: number; name: string; unit: string; need: number; have: number; buy: number; by: string };
  export type NeedsResult = { needs: Need[]; unmatched: string[]; noExtras: { menuItemId: number; name: string }[] };
  export function matchDish(dish: string, menu: { id: number; name: string }[]): number | null;
  export function cateringNeeds(orders: CateringOrder[], menu: { id: number; name: string; extras: Extra[] }[], onHand: Map<number, number>, today: string): NeedsResult;
  ```
  - `by` is the earliest `deliveryDate` among the orders that need that extra.
  - `needs` are sorted by `by`, then by name.
  - `unmatched` and `noExtras` are de-duplicated.

- [ ] **Step 1: Write the failing tests:**
  - `multiplies dish qty by per-serving extras`: 5 × Nasi Lemak (container 1, lid 1), with 20 containers on hand. Expect container `need 5, have 20, buy 0` and lid `need 5, have 0, buy 5`.
  - `sums the same extra across dishes and orders`: Nasi Lemak 5 and Nasi Goreng 15 (both use the container), plus a second order of Nasi Lemak 3. Expect container need `23`, with `by` the earlier date.
  - `ignores orders before today`: an order dated `2026-12-06` with today `2026-12-07` is not counted.
  - `lists unmatched dishes and dishes with no extras`: "Bundaberg" has `menuItemId` null, so it goes to `unmatched`. A matched item with `extras: []` goes to `noExtras`.
  - `matchDish ignores case and extra spaces`: `matchDish("  nasi  lemak (individual box) ", [{id: 1, name: "Nasi Lemak (Individual Box)"}])` returns `1`, and an unknown dish returns `null`.
- [ ] **Step 2: Run** `bun test tests/unit/catering-needs.test.ts`. Expect FAIL.
- [ ] **Step 3: Implement** `needs.ts`. The match key is `trim`, collapse whitespace, and lowercase. `buy = max(0, need − have)`.
- [ ] **Step 4: Run** the tests and expect PASS. Delete the old packing code and tests; at this point the old `catering-page.tsx` and `src/server/catering.ts` won't compile. Leave them for Task 4, which rewrites both. **Ruling:** the gate runs at the end of Task 4 for Tasks 2 to 4.
- [ ] **Step 5: Commit** with the message `feat(catering): work out extras to buy from orders`.

### Task 3: Read a catering PDF

**Files:**
- Create: `src/features/catering/infrastructure/ai-catering-reader.ts`
- Test: `tests/unit/ai-catering-reader.test.ts`

**Interfaces:**
- Produces:
  - `parseCateringReading(text: string): { orderRef: string; date: string; lines: { dish: string; qty: number }[] }`
  - `readCateringPdf(pdf: Uint8Array): Promise<same>`
  - It reuses the request shape of `ai-invoice-reader.ts` (`claude-haiku-4-5`, a `document` block, `ANTHROPIC_API_KEY`).
- Prompt (exact copy): `This is a catering order (a PDF). Read only the order header and the order summary list, never customer names, phone numbers or per-person labels. Reply with only a JSON object of the exact shape: {"orderRef": string, "date": "YYYY-MM-DD", "lines": [{"dish": string, "qty": number}]}. "date" is the delivery date. "lines" is one entry per dish in the summary with its total quantity. Reply with only the JSON object.`

- [ ] **Step 1: Write the failing tests** for `parseCateringReading`:
  - `reads JSON inside prose or code fences`: ```` ```json {"orderRef":"RIPPLSYD-RPPLG716551","date":"2026-12-08","lines":[{"dish":"Nasi Lemak (Individual Box)","qty":5}]} ``` ```` gives that object.
  - `coerces string qty and drops non-positive lines`: `qty: "5"` becomes `5`, and `qty: 0` is dropped.
  - `throws when date is missing or not YYYY-MM-DD`.
  - `orderRef defaults to ""` when it is absent.
- [ ] **Step 2: Run.** Expect FAIL.
- [ ] **Step 3: Implement both functions**, with `max_tokens` set to 2048.
- [ ] **Step 4: Run** and expect PASS.
- [ ] **Step 5: Commit** with the message `feat(catering): read the summary and date from an order PDF`.

### Task 4: Catering storage and server functions

**Files:**
- Rewrite:
  - `src/features/catering/infrastructure/catering-repository.ts`
  - `src/server/catering.ts`
- Modify: `tests/integration/reference-ui-writes.test.ts` (the catering test)
- Temporary: in `src/components/catering/catering-page.tsx`, a minimal stub that compiles. Task 7 replaces it.

**Interfaces:**
- Consumes: Task 1 `listCatalog` (with `extras`), Task 2 `cateringNeeds` / `matchDish` / `CateringOrder`, Task 3 `readCateringPdf`.
- Produces:
  - Repository functions:
    - `listCateringOrders(): Promise<CateringOrder[]>`, ordered by `delivery_date`, then `created_at`;
    - `addCateringOrder(order: Omit<CateringOrder, "id" | "createdAt">): Promise<string>`;
    - `deleteCateringOrder(id: string): Promise<void>`.
  - Server functions:
    - `cateringDataServerFn` (GET) returns `{ orders: CateringOrder[]; result: NeedsResult; menu: { id: number; name: string }[] }`. `today` is the server's local date and `onHand` comes from `loadStockRows()`.
    - `readCateringPdfServerFn({ file: dataUrl })` returns `{ kind: "read"; orderRef; date; lines: CateringLine[] } | { kind: "error"; message }`. The lines are pre-matched with `matchDish`. When the key is missing, the message is "Reading files needs the AI key, which this app does not have yet."
    - `saveCateringOrderServerFn(order)`. It rejects a date that is not `YYYY-MM-DD` ("Pick the delivery day"), drops blank or non-positive lines, and rejects an empty order ("Add a dish to save").
    - `deleteCateringOrderServerFn(id)`.

- [ ] **Step 1: Rewrite the integration test** `catering orders`. Add an order `{orderRef: "RPPLG716551", deliveryDate: "2026-12-10", lines: [{dish: "Nasi Lemak", qty: 5, menuItemId: null}]}`. List it back equal to the input, then delete it, and the list is `[]`.
- [ ] **Step 2: Run.** Expect FAIL.
- [ ] **Step 3: Implement** the repository and server functions. Replace `catering-page.tsx` with a stub that renders "Catering", so the app compiles.
- [ ] **Step 4: Run the full gate** and expect it to pass.
- [ ] **Step 5: Commit** with the message `feat(catering): save uploaded orders and serve the buy list`.

### Task 5: Logging a sale takes extras out of stock

**Files:**
- Modify: `src/server/sales.ts`
- Test: append to `tests/integration/menu-extras.test.ts`

**Interfaces:**
- Consumes: Task 1 `extrasForSize`.

- [ ] **Step 1: Write the failing test** `a sale takes extras off stock`. The item has extra container qty 1 and 10 containers on hand. Run `logSale(size, 3, recipeWithExtras, recordSale, add)` and expect 7 containers left.
- [ ] **Step 2: Run.** Expect FAIL.
- [ ] **Step 3: Implement** `recipeWithExtras(menuItemSizeId: number): Promise<RecipeLineWithItem[]>` in `src/server/internal/recipe-with-extras.ts`. It returns `[...getRecipeForSize(id), ...extrasForSize(id)]`. Pass it to `logSale` in `logSaleServerFn`. `logSale` itself does not change.
- [ ] **Step 4: Run** and expect PASS. Run the gate.
- [ ] **Step 5: Commit** with the message `feat(sales): selling a dish uses its extras`.

### Task 6: Menu › Packaging & extras section

**Files:**
- Modify: `src/routes/menu.tsx` (the item editor, under the Ingredients block near line 230), and wherever it builds `MenuItemInput`.

**Interfaces:**
- Consumes: `CatalogItem.extras`, `MenuItemInput.extras`, and the stock list already loaded on the Menu page (or `saleDataServerFn`'s stock shape).
- UI:
  - The heading is "Packaging & extras" with the helper text "Per serving. Used for catering orders and taken off stock when you log a sale."
  - Each row has a stock item `<select>` (aria-label "Extra item"), a number input (aria-label "Per serving", min 1, step 1, default 1) and a remove button (aria-label "Remove extra").
  - Below the rows is "+ Add extra".
  - The editor always sends `extras` on save.
  - The editor opens directly when the URL has `?item=<id>&extras=1`. Task 7 links to it.

- [ ] **Step 1: Implement the section.** It uses the same row styling as Ingredients.
- [ ] **Step 2: Run the gate.**
- [ ] **Step 3: Verify in the browser** (Playwright, at desktop and 390×844).
  - Add stock items "650 container" and "650 lid".
  - Give "Nasi Lemak (Individual Box)" one of each.
  - Save, reopen, and check both rows persisted.
- [ ] **Step 4: Commit** with the message `feat(menu): edit packaging and extras per serving`.

### Task 7: The Catering page

**Files:**
- Rewrite: `src/components/catering/catering-page.tsx`
- Modify:
  - `src/routes/more.tsx`: the title becomes "Catering" and the icon stays `truck`
  - `tests/e2e/parity.test.ts`: P-15

**Interfaces:**
- Consumes: Task 4 server functions.
- UI, from top to bottom:
  - The header row holds **Upload order PDF**, a file input (`accept="application/pdf"`) read as a data URL, and **Connect WhatsApp** (disabled, with a "Coming soon" hint).
  - **Review** (shown after a read, or after **Add manually**):
    - an editable date, an order ref, and dish/qty rows, each with a match select (menu items, plus "Not on menu");
    - **Save order** and **Cancel**;
    - a read error shows its message and an **Add manually** button.
  - **Buy before** groups `result.needs` by `by`, with the heading `Buy before <Weekday D Mon>`. Each row reads `<name>  need N · have N · buy N`, or "ok" when `buy` is 0, and rows with `buy > 0` are highlighted.
  - **Needs setting up**:
    - `unmatched` dishes show "Not on your menu" and an **Add to menu** link (`/menu`);
    - `noExtras` items show "No extras set" and a **Set up** link (`/menu?item=<id>&extras=1`).
  - **Upcoming orders** lists date, ref, total items and **Delete**.
  - The empty state reads "Upload a catering order PDF to see what packaging to buy."

- [ ] **Step 1: Implement the page.**
- [ ] **Step 2: Update P-15.** In `/more?sub=catering`:
  - the heading is "Catering";
  - the "Upload order PDF" and "Connect WhatsApp" buttons are visible;
  - "Add manually" opens the review;
  - adding "Nasi Lemak (Individual Box)" × 5 and saving lists the order under Upcoming orders.
- [ ] **Step 3: Run the gate**, including `bun run test`, which runs e2e.
- [ ] **Step 4: Verify in the browser** at desktop and 390×844:
  - upload `docs/Test Data/catering/EatFirst-Summary-RIPPLSYD-RPPLG-716551.pdf`;
  - the review shows date 2026-12-08 and 14 dishes;
  - after saving, Buy before lists 650 container/lid needs of 5 for Nasi Lemak;
  - no customer names appear anywhere.
  - If the AI key is unavailable, verify the error path and the manual path instead, and report the upload as unverified.
- [ ] **Step 5: Commit** with the message `feat(catering): upload an order PDF and see packaging to buy`.

### Task 8: Records

**Files:**
- Modify:
  - `docs/TASKS.md`: add row T-071 "Catering from an order PDF (per-dish extras)" on `feature/reference-ui`, depending on T-070, with status done, plus a details section
  - `docs/PROGRESS.md`
  - `docs/AGENT-ACTIONS-LOG.md` (append only)
  - `docs/CONTRACTS.md` (change-log row: `menu_item_extras`, the `catering_orders` reshape, `catering_stock` dropped, new catering server functions, and sales using extras)
  - `docs/superpowers/specs/2026-12-02-catering-lids-design.md`: a "Superseded by 2026-12-07-catering-pdf-design.md" line at the top

- [ ] **Step 1: Update the records.**
- [ ] **Step 2: Commit** with the message `docs(T-071): record catering from an order PDF`.
