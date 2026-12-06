# Days left (T-030) Implementation Plan

> **For agentic workers:** Execute inline (superpowers:executing-plans) — native, single-session, no subagent dispatch. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `OnHand.daysLeft` (stubbed `null` since T-011) is finally computed from real usage; a `/low-stock` screen lists items under their threshold with a real days-left number or "Unknown".

**Architecture:** A pure domain function for the division/edge-case logic; one new repository lookup for the trailing-window consumption rate, wired into the existing `onHand()`; a small new `orders` feature folder for the low-stock use case, following every prior use case's injected-function DI pattern.

**Tech Stack:** Bun, `Bun.sql`, TanStack Start/React 19, Tailwind v4 tokens from `src/styles.css`.

**Spec:** `docs/superpowers/specs/2026-12-07-days-left-design.md`

## Global Constraints
- The averaging window is a fixed 14 days (the spec's judgment call) — a single named constant, not scattered literals.
- `averageDailyUse`'s returned `Map` omits an item entirely when it has no `sale` movement ever (the "missing" case); it includes an item with value `0` when it has `sale` history but none in the window (the "zero" case). These are different states and must stay distinguishable at every layer up to `daysLeft`.
- `daysLeft` returns `null` for both the "zero" and "missing" cases — never `0`, never `Infinity`.
- Application code (`src/features/orders/application/get-low-stock.ts`) never imports from any `infrastructure/` folder directly — every repository call arrives as an injected function parameter, same as `recordCount`/`logSale`.
- Full gate (`bun run lint && bun run typecheck && bun test`) must stay clean after every task.

## Review Focus
- An item exactly at its threshold (`qty === thresholdQty`, not below) — FR-11's acceptance says "under their threshold", so this item must NOT appear in the low list; only `qty < thresholdQty` qualifies.
- A `sale` movement exactly at the 14-day boundary (`created_at` right at `now() - 14 days`) — the window's inclusivity must be decided and tested, not left to whatever Postgres's `>=` happens to do untested.
- An item with a negative `change` from a non-`sale` kind (a `correction`) inside the window — `averageDailyUse` must count only `kind = 'sale'` rows, not every negative movement, or a correction would be misread as consumption.
- Two different items both with sale history, one inside the window and one only outside it — `averageDailyUse`'s map must hold the right distinct value (a real average vs. `0`) per item, not conflate them.
- `/low-stock` with zero items currently under threshold — the screen must show an honest empty state, not a blank page that looks broken.

---

### Task 1: `daysLeft`, `averageDailyUse`, `onHand()` wiring

**Files:**
- Create: `src/features/stock/domain/days-left.ts`
- Modify: `src/features/stock/infrastructure/movement-repository.ts`
- Test: `tests/unit/days-left.test.ts`
- Test: `tests/integration/days-left.test.ts`

**Interfaces:**
- Produces (for Task 2): `daysLeft(onHandQty: number, averageDailyUse: number | undefined): number | null`; `averageDailyUse(windowDays: number): Promise<Map<number, number>>`; `onHand()`'s existing signature, now returning a real `daysLeft` per row.

- [ ] **Step 1: Write the failing unit test for `daysLeft`**

```ts
import { expect, test } from "bun:test";
import { daysLeft } from "~/features/stock/domain/days-left";

test("steady: a real average gives a real number of days", () => {
  expect(daysLeft(140, 10)).toBe(14);
});

test("zero: sale history exists but none in the window gives unknown, not 0 or Infinity", () => {
  expect(daysLeft(100, 0)).toBeNull();
});

test("missing: no sale history at all gives unknown", () => {
  expect(daysLeft(100, undefined)).toBeNull();
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test tests/unit/days-left.test.ts`
Expected: FAIL (module not found)

- [ ] **Step 3: Implement `daysLeft` in `src/features/stock/domain/days-left.ts`**

```ts
export function daysLeft(onHandQty: number, averageDailyUse: number | undefined): number | null
```
Returns `null` when `averageDailyUse` is `undefined` or `0`; otherwise `onHandQty / averageDailyUse`.

- [ ] **Step 4: Run test to verify it passes**

Run: `bun test tests/unit/days-left.test.ts`
Expected: PASS (3 tests)

- [ ] **Step 5: Write the failing integration test**

```ts
import { afterAll, beforeAll, expect, test } from "bun:test";
import { sql, runMigrations } from "~/shared/infrastructure/db";
import { add, averageDailyUse, onHand } from "~/features/stock/infrastructure/movement-repository";

let soldItemId: number;
let neverSoldItemId: number;

beforeAll(async () => {
  await runMigrations();
  const [supplier] = await sql`insert into suppliers (name) values ('Reuben Hills') returning id`;
  const [sold] = await sql`
    insert into stock_items (name, unit, contents_measure, contents_size, supplier_id)
    values ('Oat milk', 'carton', 'ml', 1000, ${supplier.id}) returning id
  `;
  const [neverSold] = await sql`
    insert into stock_items (name, unit, contents_measure, contents_size, supplier_id)
    values ('Chai syrup', 'bottle', 'ml', 750, ${supplier.id}) returning id
  `;
  soldItemId = Number(sold.id);
  neverSoldItemId = Number(neverSold.id);

  await add([{ itemId: soldItemId, change: 1000, kind: "delivery" }]);
  await add([{ itemId: neverSoldItemId, change: 500, kind: "delivery" }]);
  // 140 consumed inside the 14-day window -> average 10/day
  await add([{ itemId: soldItemId, change: -140, kind: "sale" }]);
  // a correction must not be counted as consumption
  await add([{ itemId: soldItemId, change: -50, kind: "correction" }]);
});

afterAll(async () => {
  await sql`drop table if exists movements, sales, drafts, draft_lines, stock_item_aliases, stock_items, suppliers cascade`;
});

test("averageDailyUse counts only sale movements inside the window, per item", async () => {
  const result = await averageDailyUse(14);
  expect(result.get(soldItemId)).toBe(10); // 140 / 14
  expect(result.has(neverSoldItemId)).toBe(false); // missing, not zero
});

test("onHand() reflects real daysLeft for a sold item and null for one never sold", async () => {
  const rows = await onHand();
  const sold = rows.find((r) => r.itemId === soldItemId);
  const neverSold = rows.find((r) => r.itemId === neverSoldItemId);
  expect(sold?.qty).toBe(1000 - 140 - 50);
  expect(sold?.daysLeft).toBe((1000 - 140 - 50) / 10);
  expect(neverSold?.daysLeft).toBeNull();
});

test("a sale movement older than the window is excluded, leaving the item at zero (not missing)", async () => {
  const [item] = await sql`
    insert into stock_items (name, unit, contents_measure, contents_size)
    values ('Vanilla syrup', 'bottle', 'ml', 750) returning id
  `;
  const itemId = Number(item.id);
  await add([{ itemId, change: 500, kind: "delivery" }]);
  const oldDate = new Date(Date.now() - 20 * 24 * 60 * 60 * 1000);
  await sql`insert into movements (item_id, change, kind, created_at) values (${itemId}, -100, 'sale', ${oldDate})`;

  const result = await averageDailyUse(14);
  expect(result.get(itemId)).toBe(0); // has history, just not recent -> zero, not missing

  const rows = await onHand();
  const row = rows.find((r) => r.itemId === itemId);
  expect(row?.daysLeft).toBeNull(); // zero average still means unknown at the OnHand level
});

test("a sale movement just inside the 14-day boundary still counts (not off-by-one excluded)", async () => {
  const [item] = await sql`
    insert into stock_items (name, unit, contents_measure, contents_size)
    values ('Caramel syrup', 'bottle', 'ml', 750) returning id
  `;
  const itemId = Number(item.id);
  // 13 days 23 hours old: deliberately close to the 14-day cutoff without racing
  // against the live clock the way an exact-equality instant would.
  const nearBoundaryDate = new Date(Date.now() - (13 * 24 + 23) * 60 * 60 * 1000);
  await sql`insert into movements (item_id, change, kind, created_at) values (${itemId}, -70, 'sale', ${nearBoundaryDate})`;

  const result = await averageDailyUse(14);
  expect(result.get(itemId)).toBe(5); // 70 / 14, not excluded as "too old"
});
```

- [ ] **Step 6: Run test to verify it fails**

Run: `bun test tests/integration/days-left.test.ts`
Expected: FAIL (`averageDailyUse` not exported)

- [ ] **Step 7: Implement `averageDailyUse` in `movement-repository.ts` and wire it into `onHand()`**

```ts
const DAYS_LEFT_WINDOW_DAYS = 14;

export async function averageDailyUse(windowDays: number): Promise<Map<number, number>>
```
Two queries, following this file's existing style (a small helper query, then a `Map` built in JS, same shape as `latestCountDates`/`latestMovementDates`): (1) `select distinct item_id from movements where kind = 'sale'` for the "has any history at all" set; (2) `select item_id, sum(-change) as consumed from movements where kind = 'sale' and created_at >= now() - (${windowDays} || ' days')::interval group by item_id` for the window's consumption (inclusive of the boundary — a row exactly at `now() - windowDays` counts as inside the window, matching Postgres's `>=`). For every item in set (1), the map's value is `(windowRow's consumed ?? 0) / windowDays`; an item not in set (1) is left out of the map entirely.

Modify `onHand()` to call `averageDailyUse(DAYS_LEFT_WINDOW_DAYS)` once, then map each row's `daysLeft` via the Task 1 `daysLeft(qty, averageDailyUse.get(itemId))` domain function instead of the current hardcoded `null`.

- [ ] **Step 8: Run test to verify it passes**

Run: `bun test tests/integration/days-left.test.ts`
Expected: PASS (4 tests)

- [ ] **Step 9: Run the full gate**

Run: `bun run lint && bun run typecheck && bun test`
Expected: all clean, 7 new tests on top of the prior count (3 unit + 4 integration)

- [ ] **Step 10: Commit**

```bash
git add src/features/stock/domain/days-left.ts src/features/stock/infrastructure/movement-repository.ts tests/unit/days-left.test.ts tests/integration/days-left.test.ts
git commit -m "feat(stock): compute real daysLeft from a 14-day sale-usage window"
```

---

### Task 2: `getLowStock` use case and `/low-stock` screen

**Files:**
- Create: `src/features/orders/domain/types.ts`
- Create: `src/features/orders/application/get-low-stock.ts`
- Create: `src/routes/low-stock.tsx`
- Modify: `src/routes/index.tsx` (add a link)
- Test: `tests/unit/get-low-stock.test.ts`

**Interfaces:**
- Consumes: `StockItemRepository.list()` (existing), `MovementRepository.onHand()` (Task 1's version, now with real `daysLeft`).
- Produces: `LowStockRow { itemId: number; name: string; unit: string; qty: number; thresholdQty: number; daysLeft: number | null }`; `getLowStock(listStockItems: () => Promise<StockItem[]>, onHand: () => Promise<OnHand[]>): Promise<LowStockRow[]>`.

- [ ] **Step 1: Write domain types in `src/features/orders/domain/types.ts`**

```ts
export interface LowStockRow {
  itemId: number;
  name: string;
  unit: string;
  qty: number;
  thresholdQty: number;
  daysLeft: number | null;
}
```

- [ ] **Step 2: Write the failing unit test for `getLowStock`**

```ts
import { expect, test } from "bun:test";
import { getLowStock } from "~/features/orders/application/get-low-stock";
import type { StockItem, OnHand } from "~/features/stock/domain/types";

const items: StockItem[] = [
  { id: 1, name: "Oat milk", unit: "carton", contentsMeasure: "ml", contentsSize: 1000, packSize: null, thresholdQty: 500, targetQty: 2000, supplierId: null },
  { id: 2, name: "Espresso beans", unit: "bag", contentsMeasure: "g", contentsSize: 1000, packSize: null, thresholdQty: 1000, targetQty: 5000, supplierId: null },
];
const onHandRows: OnHand[] = [
  { itemId: 1, qty: 300, daysLeft: 10 }, // under threshold (500) -> included
  { itemId: 2, qty: 1000, daysLeft: null }, // exactly at threshold -> excluded
];

test("only items strictly under their threshold are included", async () => {
  const rows = await getLowStock(async () => items, async () => onHandRows);
  expect(rows).toHaveLength(1);
  expect(rows[0]).toMatchObject({ itemId: 1, name: "Oat milk", qty: 300, thresholdQty: 500, daysLeft: 10 });
});
```

- [ ] **Step 3: Run test to verify it fails**

Run: `bun test tests/unit/get-low-stock.test.ts`
Expected: FAIL (module not found)

- [ ] **Step 4: Implement `getLowStock` in `src/features/orders/application/get-low-stock.ts`**

```ts
export async function getLowStock(
  listStockItems: () => Promise<StockItem[]>,
  onHand: () => Promise<OnHand[]>,
): Promise<LowStockRow[]>
```
Join the two lists on `itemId`/`id`, filter to `qty < thresholdQty` (strictly less than — Review Focus item 1), map to `LowStockRow`.

- [ ] **Step 5: Run test to verify it passes**

Run: `bun test tests/unit/get-low-stock.test.ts`
Expected: PASS (1 test)

- [ ] **Step 6: Build `src/routes/low-stock.tsx`**

A `createFileRoute("/low-stock")` component with a `loader` calling a `GET` server function that returns `getLowStock(listStockItems, onHand)`. Reuses established tokens/classes: header (eyebrow "LOW STOCK", title "Low stock", subtitle "Items under their threshold."), a list of `LowStockRow`s (name, `qty unit`, and `daysLeft === null ? "Unknown" : `${Math.floor(daysLeft)} days left``), an honest empty state ("Nothing is low right now.") when the list is empty (Review Focus item 5).

- [ ] **Step 7: Add the `/low-stock` link to `src/routes/index.tsx`**

Same `<Link>` pattern as the existing four links.

- [ ] **Step 8: Manual browser verification**

Seed a stock item with recent `sale` movements (via the real `/log-sale` flow or a direct insert) low enough to be under its threshold, confirm it appears in `/low-stock` with a real days-left number; confirm an item at or above threshold does not appear; confirm the empty state renders when nothing qualifies.

- [ ] **Step 9: Run the full gate**

Run: `bun run lint && bun run typecheck && bun test`
Expected: all clean, same count as after Task 1 plus 1 (no new automated tests for the UI itself, same established pattern as every prior route)

- [ ] **Step 10: Commit**

```bash
git add src/features/orders/ src/routes/low-stock.tsx src/routes/index.tsx tests/unit/get-low-stock.test.ts
git commit -m "feat(orders): add getLowStock use case and /low-stock screen"
```

---

## Done when
`averageDailyUse`/`daysLeft` are correct for steady, zero and missing history (7 new tests in Task 1 pass); `getLowStock` returns only strictly-under-threshold items (1 new test in Task 2 passes); `/low-stock` lists them with a real days-left number or "Unknown", verified live in a browser including the empty state; full gate clean; `docs/TASKS.md` T-030 moves to `done`, `docs/PROGRESS.md`/`docs/REQUIREMENTS.md`/`docs/CONTRACTS.md`/`docs/AGENT-ACTIONS-LOG.md` get their usual entries.
