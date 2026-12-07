# Catering order report: implementation plan

> Executed inline (superpowers:executing-plans), no subagents.

**Goal:** Tap an order to see its dishes, the total ingredients and the extras it needs, with what is on hand.
**Spec:** `docs/superpowers/specs/2026-12-07-catering-pdf-design.md` § Addendum (order report)

## Global Constraints
- The report is computed on the server, from live recipes and stock; nothing new is stored.
- Measure families: g (g, kg×1000), ml (ml, L×1000), each, unit (the stock unit). Rows are keyed by stock item and family.
- "Have" uses the stock item's contents: g/ml give qty × contents_size when the contents family matches, otherwise null ("—"); each gives qty × contents_size when the contents are each, otherwise qty; unit gives qty.
- `short` = max(0, need − have), or null when have is null.

## Review Focus
1. A dish whose menu item was deleted and re-added is matched again by name (`relinkOrders` test).
2. The same ingredient used by two dishes, in g in one and kg in the other, gives one row in g (`orderReport` test).
3. A batch recipe (yield 1000 ml, first size 250 ml) uses a quarter of the recipe per dish (`orderReport` test).
4. An ingredient in g whose stock item is counted in each gives have null, not a wrong number (`orderReport` test).
5. A dish that is matched but has no recipe and no extras is flagged "no-recipe" (`orderReport` test).

### Task 1: Domain: `relinkOrders` and `orderReport` (`src/features/catering/domain/report.ts`, test `tests/unit/catering-report.test.ts`)
- `relinkOrders(orders: CateringOrder[], menu: {id; name}[]): CateringOrder[]`
- `orderReport(order: CateringOrder, menu: ReportMenuItem[], stock: Map<number, StockShape & {qty: number; unit: string}>): OrderReport`, where:
  - `ReportMenuItem = {id, name, portion: number, ingredients: {stockItemId, name, amount, measure}[], extras: Extra[]}`
  - `OrderReport = {dishes: {dish, qty, status: "ok"|"not-on-menu"|"no-recipe"}[], ingredients: ReportRow[], extras: ReportRow[]}`
  - `ReportRow = {stockItemId, name, measure: "g"|"ml"|"each"|"unit", unit: string, need, have: number|null, short: number|null}`
- TDD: tests for the 5 Review Focus lines, plus "5 × Nasi Lemak with 150 g rice and 1 egg gives rice 750 g, egg 5". Commit `feat(catering): ingredient and extras report per order`.

### Task 2: Server and page
- `cateringDataServerFn` relinks the orders before computing needs, and returns `reports: Record<orderId, OrderReport>`. The portion comes from `portionOf(firstSize.ml, yieldMl)`.
- Page:
  - an order row becomes a button that opens a `Dialog` titled `<Weekday D Mon> · #ref`;
  - the dialog has sections Dishes, Ingredients needed and Packaging & extras;
  - each row reads `name  need X · have Y · short Z` (or "enough"; "—" when have is unknown);
  - the footer holds Delete;
  - amounts are formatted: g ≥ 1000 as kg, ml through `formatMl`, unit as `N <unit>`.
- Update P-15 to open the order and see "Nasi Lemak (Individual Box) × 5".
- Gate, browser check at desktop and 390 px, records (T-071 note, PROGRESS, log). Commit `feat(catering): tap an order to see what it needs`.
