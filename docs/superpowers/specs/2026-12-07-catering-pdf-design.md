# Catering from an order PDF: design

Date: 2026-12-07 · Branch: feature/reference-ui · Replaces: 2026-12-02-catering-lids-design.md (packing rules)

## Intent

Catering orders arrive as PDFs (for example EatFirst / Cloud Canteen summaries). The owner wants to drop the PDF in and see straight away which **non-food extras** must be bought before the delivery date: containers, lids, cutlery, cracker packets, plastic bags. Food ingredients are out of scope for this page.

The rule is simple: for each dish in the order, multiply its quantity by the extras one serving uses, then total the results across the order. For example, 5 × Nasi Lemak needs 5 × (650 container + 650 lid + cutlery set + cracker packet).

## Plain-language walkthrough

1. **Add the extras in Stock.** The owner adds each extra once as an ordinary stock item, counted in "each". It is then counted, reordered and given a supplier like everything else.
2. **Tell each dish what it uses.** Each Menu item gets a **Packaging & extras** section, separate from the recipe. Each line names a stock item and how many one serving uses.
3. **Upload the order PDF** on the new **Catering** page. The app reads three things: the order date, the order number, and the summary list (dish and quantity). Customer names, phone numbers and the per-person label table are never saved.
4. **Get the buy list.** The page multiplies each dish by its extras, totals them per extra, compares with what is in stock, and shows "need · have · buy" under "Buy before <date>".
5. **Gaps are flagged.** A dish that matches no Menu item, or that has no extras set, is listed with a **Set up** button.
6. **Sales use extras too.** Logging a normal sale also takes that dish's extras out of stock.

## Goals
- One Catering page, replacing "Catering lids". The top of the page has **Upload order PDF** and **Connect WhatsApp**.
- Per-serving extras on each menu item, stored in their own table.
- The buy list is worked out from the uploaded orders and current stock levels.

## Non-goals
- WhatsApp integration. The button is a placeholder ("Coming soon").
- Food ingredient totals for catering orders.
- Placing the supplier order automatically. The page shows the shortfall; the existing New order flow does the ordering.

## Anti-goals
- Storing customer personal data from the PDF.
- Scaling extras by batch size or "Recipe makes". Extras are per serving, always.
- Taking stock out when a catering order is uploaded. Upload only plans; stock changes only through counts, sales and invoices.

## Approaches considered
- **A. Extras as recipe ingredients (amount 1, measure "each").** Works today, but it mixes packaging with food, gets scaled by the drink-recipe batch maths, and catering cannot tell which lines are packaging. Rejected.
- **B. A separate extras table per menu item, pointing at ordinary stock items.** **Chosen by the user.** It is clear and never scaled, and the extras are still counted and reordered as stock.
- **C. A separate extras catalogue that is not stock.** Rejected: it would duplicate counting, suppliers and reorder logic.

## Design

### Data
New migration `menu_item_extras`:
```
id bigint identity pk
menu_item_id bigint not null references menu_items(id) on delete cascade
stock_item_id bigint not null references stock_items(id)
qty numeric not null check (qty > 0)        -- per serving
sort_order integer not null default 0
unique (menu_item_id, stock_item_id)
```
Rework `catering_orders` for uploaded orders. The table is dev-only today, so drop it and recreate it:
```
id uuid pk
order_ref text not null default ''         -- e.g. "RIPPLSYD-RPPLG716551"
delivery_date date not null
lines jsonb not null                       -- [{"dish": string, "qty": number, "menuItemId": number|null}]
created_at timestamptz default now()
```
Drop `catering_stock` and the `cateringRules` settings key. Extras stock lives in `stock_items` and movements.

### Reading the PDF
- Reuse the existing AI document call pattern (`ai-invoice-reader.ts`): send the PDF as a `document` block to the same model with a catering prompt. The prompt returns `{"orderRef","date":"YYYY-MM-DD","lines":[{"dish","qty"}]}` from the **summary section only**, and nothing about customers.
- Fallback when AI is unavailable or fails: show an error and offer **Add manually**, a small form for date plus dish/qty rows. No regex PDF parsing in this version.
- Dish matching: a case-insensitive exact name match to `menu_items.name`, then a match through `stock_item_aliases`-style menu aliases if they exist, else unmatched. A **review step** after upload lets the owner fix the date, quantities and dish matches before saving.

### Totals (pure domain function, unit-tested)
`cateringNeeds(orders, extrasByMenuItem, onHand) → [{stockItemId, name, need, have, buy}]`, where:
- `need` = Σ over saved orders with delivery_date ≥ today of Σ over lines of `qty × extra.qty`;
- `buy` = max(0, need − have);
- results are grouped per order date ("Buy before <earliest date that needs it>");
- it also returns `unmatched` (dish names with no menu item) and `noExtras` (matched menu items with zero extras).

### Screens
- **Catering** (replaces "Catering lids" in More):
  - the header holds **Upload order PDF** and **Connect WhatsApp** (disabled, "Coming soon");
  - the **Buy before** list (the "need · have · buy" sketch from the brainstorming conversation);
  - the gap warnings with **Set up**, which opens that menu item's extras editor;
  - **Upcoming orders**: date, order ref, item count and Delete.
- **Menu item → Packaging & extras**: a section under Ingredients with a stock item picker, a per-serving number and remove; "+ Add extra".

### Log a sale
`logSale` also writes movements for the item's extras (`-(extra.qty × quantity)`, kind `sale`). This applies to every size of the menu item.

## Constraints
- Server files export only server functions and types; helpers go in `src/server/internal/`.
- Follow AGENTS.md records: TASKS, PROGRESS, AGENT-ACTIONS-LOG and CONTRACTS.
- Verify in the browser, on desktop and phone viewports, with the sample PDF `docs/Test Data/catering/EatFirst-Summary-RIPPLSYD-RPPLG-716551.pdf`. Do not commit that PDF, because it holds customer data.

## Continuous testing
- **Automated hooks:** a hook fires every time the AI saves a change (PostToolUse on Write/Edit).
- **Continuous testing:** that hook runs the build, the test suite and the type checker.
- **Autonomous correction:** if a test fails, the AI sees the failure output immediately and fixes its own mistake, so the user always comes back to a green state.

## Calls made by the builder (mine, not the user's)
- No "Packaging" category on stock items. Any stock item can be an extra, and the picker lists all items.
- Uploading never changes stock; past-dated orders drop out of the totals.
- No regex fallback for reading PDFs. Manual entry covers failures.
- A review step comes before saving an uploaded order.

## Addendum (2026-12-07): order report

Approved by the user after the first build.

1. Tapping an order under **Upcoming orders** opens a popup with:
   - the order's dishes (each flagged "Not on your menu" or "No recipe" when that applies);
   - **Ingredients needed**: each dish's recipe × qty, summed per ingredient across the order;
   - **Packaging & extras**: extras × qty, summed.
   - **Delete** moves into this popup.
2. Each ingredient row shows the total in the recipe's own measure (g/kg merge as g, ml/L as ml, each, or the stock unit), plus what is on hand converted to that measure and how much is short.
3. One catering dish is one serving. For a batch recipe (`yield_ml`), it is the item's first size's share of the batch (`portionOf`).
4. The "Buy before" list stays packaging only.
5. If an order line's `menuItemId` no longer exists, the line is matched again by dish name (`matchDish`). This way, deleting and re-adding a dish doesn't break saved orders.

Approach: a pure domain function builds the report on the server for each order; the page only displays it. The alternatives were computing it in the browser, which needs the whole catalog and stock sent to it, or saving reports, which go stale as soon as recipes change. Both were rejected.

## Addendum 2 (2026-12-07): per-dish breakdown, To buy list, one-tap Add to menu

Approved by the user, after their screenshots of the review screen and the order popup.

1. **Review after an upload:** each row is dish, qty and ▾. The menu-link dropdown is removed; dishes match the menu by name automatically (`matchDish`). Tapping ▾ lists what the dish uses (extras and recipe ingredients) × qty, and the list updates as qty changes. An unmatched dish shows "Not on your menu" with **Add to menu**.
2. **Order popup:** the same expandable dish list, followed by one **Total for this order** list.
3. **To buy** (top of the page) replaces "Buy before". It covers every stock item, packaging and ingredients together, across all orders dated today or later: `need · have · buy`, with the earliest date each item is needed by. (This reverses the earlier call to keep it packaging only.)
4. **Add to menu** creates a menu item named exactly as the dish, in category "Catering", in one tap. On the page it then opens that item's Menu popup so extras can be added. On the review screen it stays put, so the review isn't lost.
5. **Storage fix:** JSON lines in `catering_orders` and `orders` were saved as a JSON string (`"[...]"`) instead of an array. Writes now bind the array properly, and an idempotent migration converts existing rows.

Approach: the server sends the orders, a report-ready menu (recipe, extras, portion) and stock levels. The page works out matching, per-dish rows, order totals and To buy with the pure functions in `catering/domain/report.ts`, because the review must update as quantities change, before anything is saved.

## Addendum 3 (2026-12-07): catering names linked to menu items

Approved by the user. Catering platforms name dishes differently from the menu, so the two are linked through a relationship table.

1. **New table** `menu_item_aliases(id, menu_item_id → menu_items on delete cascade, alias text)`, unique on `lower(alias)`. One menu item can have many catering names; each name belongs to one menu item. Names are stored trimmed, with runs of spaces collapsed.
2. **Matching** (`matchDish`) compares the dish name with the menu item's name and with each of its catering names, ignoring case and spacing.
3. **A dish not on the menu** (in the order review, the order popup and Needs setting up) offers **Link to menu item** (a picker; saves the dish name as a catering name of the chosen item) and **Add as new** (the existing one-tap Add to menu).
4. **The Menu item popup** gets a **Catering names** section: the list, ✕ to unlink a name, and **+ Add name**.
5. Linking a name already linked elsewhere moves it (no error). Deleting a menu item removes its names. Saved orders match again on the next load (`relinkOrders`).
