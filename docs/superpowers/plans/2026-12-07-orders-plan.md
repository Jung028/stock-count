# Suppliers and order messages (T-031) Implementation Plan

> **For agentic workers:** Execute inline (superpowers:executing-plans) — native, single-session, no subagent dispatch. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build one copy-ready order message per supplier from the low-stock list, and let a manager mark a supplier's items as already ordered so they drop out of the next message until a real delivery arrives.

**Architecture:** A new `order_marks` add-only table and a parallel `latestDeliveryDates` lookup (same shape as the existing `latestCountDates`) feed an `onOrder` flag into T-030's `getLowStock`; a new `buildOrders` use case groups the not-yet-ordered, has-a-supplier rows by supplier into `OrderMessage`s; a new `/orders` screen shows them with Copy and Mark ordered buttons.

**Tech Stack:** Bun, `Bun.sql`, TanStack Start/React 19, Tailwind v4 tokens from `src/styles.css`.

**Spec:** `docs/superpowers/specs/2026-12-07-orders-design.md`

## Global Constraints
- `order_marks` is add-only: no update or delete function is ever written for it, matching `movements`' own philosophy.
- "On order" clears only on a `kind = 'delivery'` movement dated after the mark — never on a `sale` or any other movement kind.
- An item with `supplierId: null` never appears in an `OrderMessage` (nothing to address it to), but keeps appearing on `/low-stock` unaffected.
- Order quantity is `targetQty - qty`, never pack/carton-converted.
- Application code (`get-low-stock.ts`, a new `build-orders.ts`) never imports from any `infrastructure/` folder directly — every repository call arrives as an injected function parameter.
- Full gate (`bun run lint && bun run typecheck && bun test`) must stay clean after every task.

## Review Focus
- A supplier with two low items — `buildOrders` must produce exactly one `OrderMessage` for that supplier with two lines, not two separate messages.
- An item marked ordered, then a `delivery` movement recorded for it *before* the mark (a late-arriving correction, not a real new delivery) — `onOrder` must stay true, since the delivery it's waiting for hasn't actually arrived after the mark.
- An item at exactly its `targetQty` that's also under `thresholdQty` (a configuration oddity: `targetQty < thresholdQty`) — the order quantity `targetQty - qty` could come out zero or negative; it must never show a negative quantity to order.
- Two low items with different suppliers — `buildOrders` must not merge them into one message.
- `/orders` with zero suppliers qualifying (everything either fine or already on order) — must show an honest empty state, not a blank page.

---

### Task 1: Suppliers, order marks, and `onOrder` on the low-stock list

**Files:**
- Create: `supabase/migrations/20261207020000_orders.sql`
- Create: `src/features/orders/domain/types.ts` (extend existing `LowStockRow`; add `Supplier`)
- Create: `src/features/orders/infrastructure/supplier-repository.ts`
- Create: `src/features/orders/infrastructure/order-mark-repository.ts`
- Modify: `src/features/stock/infrastructure/movement-repository.ts` (add `latestDeliveryDates`)
- Modify: `src/features/orders/application/get-low-stock.ts`
- Test: `tests/unit/get-low-stock.test.ts` (extend)
- Test: `tests/integration/orders.test.ts`

**Interfaces:**
- Produces (for Task 2): `Supplier { id, name, deliveryDay: string | null, leadDays: number | null, messageTemplate: string | null }`; `list(): Promise<Supplier[]>`, `get(id: number): Promise<Supplier | null>`; `markOrdered(itemId: number): Promise<void>`, `latestOrderMarks(): Promise<Map<number, Date>>`; `latestDeliveryDates(): Promise<Map<number, Date>>`; `LowStockRow` now carries `supplierId: number | null`, `targetQty: number`, `onOrder: boolean`.

- [ ] **Step 1: Write the migration**

```sql
alter table suppliers add column if not exists delivery_day text;
alter table suppliers add column if not exists lead_days integer;
alter table suppliers add column if not exists message_template text;

create table if not exists order_marks (
  id bigint generated always as identity primary key,
  item_id bigint not null references stock_items (id),
  created_at timestamptz not null default now()
);
```

- [ ] **Step 2: Extend `src/features/orders/domain/types.ts`**

```ts
export interface Supplier {
  id: number;
  name: string;
  deliveryDay: string | null;
  leadDays: number | null;
  messageTemplate: string | null;
}

export interface LowStockRow {
  itemId: number;
  name: string;
  unit: string;
  qty: number;
  thresholdQty: number;
  daysLeft: number | null;
  supplierId: number | null;
  targetQty: number;
  onOrder: boolean;
}
```

- [ ] **Step 3: Write the failing test for `latestDeliveryDates` and the extended `getLowStock`**

Add to `tests/integration/orders.test.ts` (new file):
```ts
import { afterAll, beforeAll, expect, test } from "bun:test";
import { sql, runMigrations } from "~/shared/infrastructure/db";
import { add, latestDeliveryDates } from "~/features/stock/infrastructure/movement-repository";
import { markOrdered, latestOrderMarks } from "~/features/orders/infrastructure/order-mark-repository";

let itemId: number;

beforeAll(async () => {
  await runMigrations();
  const [item] = await sql`
    insert into stock_items (name, unit, contents_measure, contents_size, threshold_qty, target_qty)
    values ('Oat milk', 'carton', 'ml', 1000, 500, 2000) returning id
  `;
  itemId = Number(item.id);
});

afterAll(async () => {
  await sql`drop table if exists order_marks, movements, sales, drafts, draft_lines, stock_item_aliases, stock_items, suppliers cascade`;
});

test("latestDeliveryDates only counts delivery-kind movements", async () => {
  await add([{ itemId, change: 100, kind: "sale" }]); // not a delivery
  let dates = await latestDeliveryDates();
  expect(dates.has(itemId)).toBe(false);

  await add([{ itemId, change: 500, kind: "delivery" }]);
  dates = await latestDeliveryDates();
  expect(dates.has(itemId)).toBe(true);
});

test("markOrdered records a mark latestOrderMarks can see", async () => {
  await markOrdered(itemId);
  const marks = await latestOrderMarks();
  expect(marks.has(itemId)).toBe(true);
});
```

- [ ] **Step 4: Run test to verify it fails**

Run: `bun test tests/integration/orders.test.ts`
Expected: FAIL (modules not found)

- [ ] **Step 5: Implement `latestDeliveryDates` in `movement-repository.ts`**

Same shape as the existing `latestCountDates`, filtered to `kind = 'delivery'`. Apply the explicit-row-type annotation pattern already used for `averageDailyUse` in this file (an un-annotated `sql` result's `.map()` infers `unknown`, which broke `tsc` last task) — annotate the query's row type and the `Map` constructor's generic explicitly.

- [ ] **Step 6: Implement `supplier-repository.ts` and `order-mark-repository.ts`**

```ts
// supplier-repository.ts
export async function list(): Promise<Supplier[]>
export async function get(id: number): Promise<Supplier | null>

// order-mark-repository.ts
export async function markOrdered(itemId: number): Promise<void>
export async function latestOrderMarks(): Promise<Map<number, Date>>
```
`list`/`get` select from `suppliers`, mapping `delivery_day`/`lead_days`/`message_template` (snake_case columns) to the camelCase `Supplier` fields. `markOrdered` is a plain insert; `latestOrderMarks` mirrors `latestCountDates`'s `max(created_at) group by item_id` shape, against `order_marks`.

- [ ] **Step 7: Run test to verify it passes**

Run: `bun test tests/integration/orders.test.ts`
Expected: PASS (2 tests)

- [ ] **Step 8: Extend `getLowStock`'s unit test for `onOrder`**

Add to `tests/unit/get-low-stock.test.ts`:
```ts
test("onOrder is true only when a mark exists with no later delivery", async () => {
  const now = new Date();
  const earlier = new Date(now.getTime() - 60_000);
  const later = new Date(now.getTime() + 60_000);

  const rows = await getLowStock(
    async () => items, // item 1 and item 2 from the existing fixture
    async () => onHandRows,
    async () => new Map([[1, now]]), // latestOrderMarks: item 1 marked
    async () => new Map([[1, earlier]]), // latestDeliveryDates: item 1's last delivery was BEFORE the mark
  );
  expect(rows.find((r) => r.itemId === 1)?.onOrder).toBe(true);
});

test("onOrder flips false once a delivery lands after the mark", async () => {
  const now = new Date();
  const earlier = new Date(now.getTime() - 60_000);
  const later = new Date(now.getTime() + 60_000);

  const rows = await getLowStock(
    async () => items,
    async () => onHandRows,
    async () => new Map([[1, now]]),
    async () => new Map([[1, later]]), // delivery AFTER the mark -> order arrived
  );
  expect(rows.find((r) => r.itemId === 1)?.onOrder).toBe(false);
});
```

- [ ] **Step 9: Run test to verify it fails**

Run: `bun test tests/unit/get-low-stock.test.ts`
Expected: FAIL (`getLowStock` takes only 2 args currently)

- [ ] **Step 10: Extend `getLowStock`'s signature and `LowStockRow` construction**

```ts
export async function getLowStock(
  listStockItems: () => Promise<StockItem[]>,
  onHand: () => Promise<OnHand[]>,
  latestOrderMarks: () => Promise<Map<number, Date>>,
  latestDeliveryDates: () => Promise<Map<number, Date>>,
): Promise<LowStockRow[]>
```
For each qualifying item, `onOrder` is `true` iff `latestOrderMarks` has an entry for that item AND (there is no entry in `latestDeliveryDates` for it, OR that delivery date is earlier than the mark date). Also set `supplierId: item.supplierId` and `targetQty: item.targetQty` on each row.

- [ ] **Step 11: Update `low-stock.tsx`'s server function to pass the two new dependencies**

`getLowStockServerFn` now calls `getLowStock(list, onHand, latestOrderMarks, latestDeliveryDates)`. Add an "On order" badge next to a row where `row.onOrder` is true.

- [ ] **Step 12: Run both test files to verify they pass**

Run: `bun test tests/unit/get-low-stock.test.ts tests/integration/orders.test.ts`
Expected: PASS (3 unit + 2 integration = 5 tests)

- [ ] **Step 13: Run the full gate**

Run: `bun run lint && bun run typecheck && bun test`
Expected: all clean

- [ ] **Step 14: Commit**

```bash
git add supabase/migrations/20261207020000_orders.sql src/features/orders/ src/features/stock/infrastructure/movement-repository.ts src/routes/low-stock.tsx tests/unit/get-low-stock.test.ts tests/integration/orders.test.ts
git commit -m "feat(orders): add suppliers, order marks, and onOrder on the low-stock list"
```

---

### Task 2: `buildOrders` use case and `/orders` screen

**Files:**
- Create: `src/features/orders/application/build-orders.ts`
- Create: `src/routes/orders.tsx`
- Modify: `src/routes/index.tsx` (add a link)
- Test: `tests/unit/build-orders.test.ts`

**Interfaces:**
- Consumes: `getLowStock` (Task 1's extended version), `SupplierRepository.list`, `OrderMarkRepository.markOrdered`.
- Produces: `OrderLine { itemId: number; name: string; unit: string; quantity: number }`; `OrderMessage { supplierId: number; supplierName: string; date: string; lines: OrderLine[]; text: string }`; `buildOrders(getLowStock: () => Promise<LowStockRow[]>, listSuppliers: () => Promise<Supplier[]>): Promise<OrderMessage[]>`.

- [ ] **Step 1: Write the failing unit test**

```ts
import { expect, test } from "bun:test";
import { buildOrders } from "~/features/orders/application/build-orders";
import type { LowStockRow, Supplier } from "~/features/orders/domain/types";

const suppliers: Supplier[] = [
  { id: 1, name: "Reuben Hills", deliveryDay: "Tuesday", leadDays: 2, messageTemplate: "Hi team, please deliver:" },
  { id: 2, name: "Five Senses", deliveryDay: "Thursday", leadDays: 1, messageTemplate: null },
];

const rows: LowStockRow[] = [
  { itemId: 1, name: "Oat milk", unit: "carton", qty: 300, thresholdQty: 500, targetQty: 2000, daysLeft: 10, supplierId: 1, onOrder: false },
  { itemId: 2, name: "Chai syrup", unit: "bottle", qty: 100, thresholdQty: 200, targetQty: 500, daysLeft: 5, supplierId: 1, onOrder: false },
  { itemId: 3, name: "Beans", unit: "bag", qty: 1, thresholdQty: 3, targetQty: 10, daysLeft: null, supplierId: 2, onOrder: false },
  { itemId: 4, name: "Already ordered", unit: "each", qty: 0, thresholdQty: 5, targetQty: 20, daysLeft: null, supplierId: 2, onOrder: true },
  { itemId: 5, name: "No supplier", unit: "each", qty: 0, thresholdQty: 5, targetQty: 20, daysLeft: null, supplierId: null, onOrder: false },
];

test("groups by supplier, fills to target, skips onOrder and supplierless items", async () => {
  const messages = await buildOrders(
    async () => rows,
    async () => suppliers,
  );
  expect(messages).toHaveLength(2);

  const reuben = messages.find((m) => m.supplierId === 1)!;
  expect(reuben.lines).toEqual([
    { itemId: 1, name: "Oat milk", unit: "carton", quantity: 1700 },
    { itemId: 2, name: "Chai syrup", unit: "bottle", quantity: 400 },
  ]);
  expect(reuben.text).toContain("Oat milk");
  expect(reuben.text).toContain("1700");

  const fiveSenses = messages.find((m) => m.supplierId === 2)!;
  expect(fiveSenses.lines).toEqual([{ itemId: 3, name: "Beans", unit: "bag", quantity: 9 }]);
});

test("a negative fill-to-target (misconfigured threshold above target) never goes below 0", async () => {
  const odd: LowStockRow = {
    itemId: 9, name: "Odd item", unit: "each", qty: 50, thresholdQty: 100, targetQty: 40, daysLeft: null, supplierId: 1, onOrder: false,
  };
  const messages = await buildOrders(
    async () => [odd],
    async () => suppliers,
  );
  expect(messages[0].lines[0].quantity).toBe(0);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test tests/unit/build-orders.test.ts`
Expected: FAIL (module not found)

- [ ] **Step 3: Implement `buildOrders` in `src/features/orders/application/build-orders.ts`**

```ts
export async function buildOrders(
  getLowStock: () => Promise<LowStockRow[]>,
  listSuppliers: () => Promise<Supplier[]>,
): Promise<OrderMessage[]>
```
Filter out `onOrder` and `supplierId === null` rows; group the rest by `supplierId`; quantity per line is `Math.max(0, targetQty - qty)`; `text` is built from the supplier's `messageTemplate` (or a plain default header if `null`), today's date (`new Date().toISOString().slice(0, 10)`), and one line per item (`"- {name}: {quantity} {unit}"`).

- [ ] **Step 4: Run test to verify it passes**

Run: `bun test tests/unit/build-orders.test.ts`
Expected: PASS (2 tests)

- [ ] **Step 5: Build `src/routes/orders.tsx`**

A `createFileRoute("/orders")` component with a `loader` calling a `GET` server function wrapping `buildOrders(() => getLowStock(list, onHand, latestOrderMarks, latestDeliveryDates), supplierList)`. One card per `OrderMessage`: supplier name, `deliveryDay`/`leadDays` shown if present, the message `text` in a `<pre>` or styled block, a "Copy" button (`navigator.clipboard.writeText(text)`, a brief "Copied" confirmation), and a "Mark ordered" button that calls a `POST` server function running `markOrdered` for every line's `itemId` in that card, then reloads (`router.invalidate()`). An honest empty state ("Nothing to order right now.") when there are zero messages (Review Focus item 5).

- [ ] **Step 6: Add the `/orders` link to `src/routes/index.tsx`**

- [ ] **Step 7: Manual browser verification**

Seed two stock items under threshold with different suppliers (plus delivery_day/lead_days/message_template on the suppliers), confirm `/orders` shows two separate cards with correct quantities and text; click Copy and confirm the clipboard read-back matches; click Mark ordered on one card, reload `/orders` and confirm that supplier's items no longer appear; reload `/low-stock` and confirm those items now show "On order"; then seed a real `delivery` movement for one of them and confirm it drops the "On order" badge and reappears in a rebuilt order if still low.

- [ ] **Step 8: Run the full gate**

Run: `bun run lint && bun run typecheck && bun test`
Expected: all clean

- [ ] **Step 9: Commit**

```bash
git add src/features/orders/application/build-orders.ts src/routes/orders.tsx src/routes/index.tsx tests/unit/build-orders.test.ts
git commit -m "feat(orders): add buildOrders use case and /orders screen"
```

---

## Done when
`buildOrders` groups low, not-already-ordered, has-a-supplier items into one message per supplier with quantities filled to target (never negative) and today's date (unit-tested, 2 tests); `getLowStock`'s `onOrder` is correct across no-mark/marked/mark-then-delivered (unit-tested, 2 tests) and against real Postgres (integration-tested, 2 tests); `/orders` shows working Copy and Mark ordered buttons, including the empty state, verified live in a browser end to end (mark, reload, delivery clears it); full gate clean; `docs/TASKS.md` T-031 moves to `done`, `docs/REQUIREMENTS.md` (FR-12, FR-13, FR-21, and the Requirements column correction noted in the spec)/`docs/CONTRACTS.md`/`docs/PROGRESS.md`/`docs/AGENT-ACTIONS-LOG.md` get their usual entries.
