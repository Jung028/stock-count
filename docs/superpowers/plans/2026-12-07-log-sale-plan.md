# Log a sale (T-021) Implementation Plan

> **For agentic workers:** Execute inline (superpowers:executing-plans) — native, single-session, no subagent dispatch. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Selling a drink (a chosen menu item size, at a quantity) writes one negative usage movement per recipe line, so stock on hand falls immediately.

**Architecture:** Same layered pattern as every prior feature. A new `sales` table anchors traceability (parallel to `drafts`). A new `src/features/sales/` folder holds the use case; it reads recipes via `MenuRepository.getRecipeForSize` (new) and writes via `MovementRepository.add` (existing), both injected per this codebase's established DI pattern — application code may not import infrastructure directly (enforced by `eslint.config`'s `no-restricted-imports`, confirmed the hard way during T-020).

**Tech Stack:** Bun, `Bun.sql`, TanStack Start/React 19, Tailwind v4 tokens from `src/styles.css`.

**Spec:** `docs/superpowers/specs/2026-12-07-log-sale-design.md`

## Global Constraints
- Application code (`src/features/sales/application/log-sale.ts`) never imports from any `infrastructure/` folder directly — every repository call arrives as an injected function parameter, exactly like `src/features/count/application/record-count.ts`.
- `movements.kind` stays within its existing check constraint (`'count' | 'sale' | 'delivery' | 'correction'`) — `logSale` always writes `kind: "sale"`.
- No draft/review/confirm cycle, no retry key, no idempotency guard — a sale is one direct write, like every other "Add" action already in this codebase.
- Full gate (`bun run lint && bun run typecheck && bun test`) must stay clean after every task.

## Review Focus
- A size with zero recipe lines: `logSale` must write zero movements, not throw — an empty recipe is a valid state T-020 already allows, and FR-10 doesn't require a non-empty recipe to log a sale.
- A quantity that isn't a whole number (e.g. 1.5 flat whites, for a half-serve) — the domain math (`amount * quantity`) must handle a decimal `quantity` correctly, since `recipe_lines.amount` and `sales.quantity` are both `numeric`, not integer.
- Logging the same sale twice in a row (two separate button presses, not a retry) must write two independent sets of movements — this is expected, not a bug, since there's no idempotency key by design; a test should pin that double-logging is additive, not merged.
- A quantity of 0 or negative — the database must reject the `sales` insert, same pattern as `recipe_lines.amount`.
- The UI picking a size with no recipe yet — the "Log sale" button must be disabled with an honest reason, not silently submit and write nothing.

---

### Task 1: Migration, `getRecipeForSize`, sales domain/infrastructure, `logSale` use case

**Files:**
- Create: `supabase/migrations/20261207010000_sales.sql`
- Modify: `src/features/menu/infrastructure/menu-repository.ts` (add `getRecipeForSize`)
- Modify: `src/features/stock/domain/types.ts` (add optional `saleId` to `NewMovement`)
- Create: `src/features/sales/domain/types.ts`
- Create: `src/features/sales/infrastructure/sale-repository.ts`
- Create: `src/features/sales/application/log-sale.ts`
- Test: `tests/unit/log-sale.test.ts`
- Test: `tests/integration/log-sale.test.ts`

**Interfaces:**
- Consumes: `MenuRepository.getRecipeForSize` (new, this task), `MovementRepository.add` (existing, `src/features/stock/infrastructure/movement-repository.ts`).
- Produces (for Task 2): `src/features/sales/domain/types.ts`'s `NewSale { menuItemSizeId: number; quantity: number }`, `Sale extends NewSale { id: string; createdAt: Date }`; `recordSale(sale: NewSale): Promise<Sale>`; `logSale(menuItemSizeId: number, quantity: number, getRecipeForSize: GetRecipeForSize, recordSale: RecordSale, addMovements: AddMovements): Promise<Movement[]>`.

- [ ] **Step 1: Write the migration**

```sql
-- T-021: sales, and movements.sale_id for traceability
-- See docs/superpowers/specs/2026-12-07-log-sale-design.md

create table if not exists sales (
  id uuid primary key,
  menu_item_size_id bigint not null references menu_item_sizes (id),
  quantity numeric not null check (quantity > 0),
  created_at timestamptz not null default now()
);

alter table movements add column if not exists sale_id uuid references sales (id);
```

- [ ] **Step 2: Add `getRecipeForSize` to `menu-repository.ts`**

```ts
export async function getRecipeForSize(menuItemSizeId: number): Promise<RecipeLineWithItem[]>
```
Reuses the same join and `toRecipeLine`-style mapping `listItems` already uses, scoped with `where mis.id = ${menuItemSizeId}` instead of fetching every item. Returns `[]` when the size has no lines (left join, same as `listItems`'s existing empty-recipe handling).

- [ ] **Step 3: Add `saleId` to `NewMovement` in `src/features/stock/domain/types.ts`**

Add `saleId?: string` next to the existing `draftId?: string; lineNumber?: number;` on `NewMovement` (both `NewMovement` and `Movement` pick it up, `Movement` already extends `NewMovement`). This is additive only — no existing field changes.

**Note for the implementer:** `movement-repository.ts`'s `add()` builds its insert row objects explicitly (`item_id`, `change`, `kind`, `draft_id`, `line_number`) — add `sale_id: row.saleId` to that same object literal so a passed `saleId` actually persists; this file is being modified by this task regardless (no new export, just the one field), so it isn't a separate step.

- [ ] **Step 4: Write domain types in `src/features/sales/domain/types.ts`**

```ts
export interface NewSale {
  menuItemSizeId: number;
  quantity: number;
}

export interface Sale extends NewSale {
  id: string;
  createdAt: Date;
}
```

- [ ] **Step 5: Write `sale-repository.ts`**

```ts
export async function recordSale(sale: NewSale): Promise<Sale>
```
Follows `menu-repository.ts`'s conventions: `sql`-tagged insert with `id: crypto.randomUUID()`, returning the full row mapped to `Sale`.

- [ ] **Step 6: Write the failing unit test for `logSale`'s math**

```ts
import { expect, test } from "bun:test";
import { logSale } from "~/features/sales/application/log-sale";
import type { RecipeLineWithItem } from "~/features/menu/domain/types";

const recipe: RecipeLineWithItem[] = [
  { id: 1, menuItemSizeId: 10, stockItemId: 100, amount: 200, stockItemName: "Oat milk", unit: "carton" },
  { id: 2, menuItemSizeId: 10, stockItemId: 101, amount: 18, stockItemName: "Espresso beans", unit: "bag" },
];

test("logSale writes one negative movement per recipe line, scaled by quantity", async () => {
  const getRecipeForSize = async (id: number) => (id === 10 ? recipe : []);
  const recordSale = async (sale: { menuItemSizeId: number; quantity: number }) => ({
    ...sale,
    id: "sale-1",
    createdAt: new Date(),
  });
  const addMovements = async (rows: { itemId: number; change: number; kind: string; saleId?: string }[]) =>
    rows.map((row, i) => ({ ...row, id: i + 1, createdAt: new Date() }));

  const movements = await logSale(10, 3, getRecipeForSize, recordSale, addMovements as any);

  expect(movements).toHaveLength(2);
  expect(movements[0]).toMatchObject({ itemId: 100, change: -600, kind: "sale", saleId: "sale-1" });
  expect(movements[1]).toMatchObject({ itemId: 101, change: -54, kind: "sale", saleId: "sale-1" });
});

test("logSale on a size with no recipe writes zero movements", async () => {
  const getRecipeForSize = async () => [];
  const recordSale = async (sale: { menuItemSizeId: number; quantity: number }) => ({
    ...sale,
    id: "sale-2",
    createdAt: new Date(),
  });
  const addMovements = async (rows: unknown[]) => rows;

  const movements = await logSale(11, 1, getRecipeForSize, recordSale, addMovements as any);
  expect(movements).toEqual([]);
});

test("a decimal quantity scales recipe amounts correctly", async () => {
  const getRecipeForSize = async () => recipe;
  const recordSale = async (sale: { menuItemSizeId: number; quantity: number }) => ({
    ...sale,
    id: "sale-3",
    createdAt: new Date(),
  });
  const addMovements = async (rows: { change: number }[]) => rows.map((r, i) => ({ ...r, itemId: 0, kind: "sale" as const, id: i, createdAt: new Date() }));

  const movements = await logSale(10, 1.5, getRecipeForSize, recordSale, addMovements as any);
  expect(movements[0].change).toBe(-300);
  expect(movements[1].change).toBe(-27);
});
```

- [ ] **Step 7: Run test to verify it fails**

Run: `bun test tests/unit/log-sale.test.ts`
Expected: FAIL (module not found)

- [ ] **Step 8: Implement `logSale` in `src/features/sales/application/log-sale.ts`**

```ts
export type GetRecipeForSize = (menuItemSizeId: number) => Promise<RecipeLineWithItem[]>;
export type RecordSale = (sale: NewSale) => Promise<Sale>;
export type AddMovements = (rows: NewMovement[]) => Promise<Movement[]>;

export async function logSale(
  menuItemSizeId: number,
  quantity: number,
  getRecipeForSize: GetRecipeForSize,
  recordSale: RecordSale,
  addMovements: AddMovements,
): Promise<Movement[]>
```
Body: fetch the recipe; if empty, still call `recordSale` (the sale happened; it simply used no tracked ingredients) and return `[]` without calling `addMovements` (an empty `rows` array is a valid no-op per `MovementRepository.add`'s existing `if (rows.length === 0) return []` guard, but skipping the call entirely when there's nothing to write is clearer intent); otherwise record the sale, then build one `NewMovement` per recipe line (`itemId: line.stockItemId, change: -(line.amount * quantity), kind: "sale", saleId: sale.id`) and call `addMovements`.

- [ ] **Step 9: Run test to verify it passes**

Run: `bun test tests/unit/log-sale.test.ts`
Expected: PASS (3 tests)

- [ ] **Step 10: Write the integration test**

```ts
import { afterAll, beforeAll, expect, test } from "bun:test";
import { sql, runMigrations } from "~/shared/infrastructure/db";
import { addItem, addSize, setRecipe, getRecipeForSize } from "~/features/menu/infrastructure/menu-repository";
import { recordSale } from "~/features/sales/infrastructure/sale-repository";
import { logSale } from "~/features/sales/application/log-sale";
import { add, onHand } from "~/features/stock/infrastructure/movement-repository";

let stockItemId: number;

beforeAll(async () => {
  await runMigrations();
  const [supplier] = await sql`insert into suppliers (name) values ('Reuben Hills') returning id`;
  const [item] = await sql`
    insert into stock_items (name, unit, contents_measure, contents_size, supplier_id)
    values ('Oat milk', 'carton', 'ml', 1000, ${supplier.id})
    returning id
  `;
  stockItemId = Number(item.id);
  await add([{ itemId: stockItemId, change: 1000, kind: "delivery" }]);
});

afterAll(async () => {
  await sql`drop table if exists movements, sales, recipe_lines, menu_item_sizes, menu_items, stock_item_aliases, stock_items, suppliers cascade`;
});

test("logSale lowers stock on hand by recipe amount times quantity", async () => {
  const item = await addItem("Flat white");
  const size = await addSize(item.id, "Regular", 0);
  await setRecipe(size.id, [{ stockItemId, amount: 200 }]);

  await logSale(size.id, 3, getRecipeForSize, recordSale, add);

  const rows = await onHand();
  const row = rows.find((r) => r.itemId === stockItemId);
  expect(row?.qty).toBe(1000 - 600);
});

test("getRecipeForSize returns only the named size's lines", async () => {
  const item = await addItem("Long black");
  const sizeA = await addSize(item.id, "Small", 0);
  const sizeB = await addSize(item.id, "Large", 1);
  await setRecipe(sizeA.id, [{ stockItemId, amount: 50 }]);
  await setRecipe(sizeB.id, [{ stockItemId, amount: 100 }]);

  const recipeA = await getRecipeForSize(sizeA.id);
  expect(recipeA).toHaveLength(1);
  expect(recipeA[0]?.amount).toBe(50);
});

test("logging the same sale twice is additive, not merged", async () => {
  const item = await addItem("Cappuccino");
  const size = await addSize(item.id, "Regular", 0);
  await setRecipe(size.id, [{ stockItemId, amount: 10 }]);

  const before = (await onHand()).find((r) => r.itemId === stockItemId)?.qty ?? 0;
  await logSale(size.id, 1, getRecipeForSize, recordSale, add);
  await logSale(size.id, 1, getRecipeForSize, recordSale, add);
  const after = (await onHand()).find((r) => r.itemId === stockItemId)?.qty ?? 0;

  expect(before - after).toBe(20);
});

test("a quantity of 0 is rejected by the database", async () => {
  const item = await addItem("Mocha");
  const size = await addSize(item.id, "Regular", 0);
  await setRecipe(size.id, [{ stockItemId, amount: 10 }]);

  await expect(logSale(size.id, 0, getRecipeForSize, recordSale, add)).rejects.toThrow();
});
```

- [ ] **Step 11: Run test to verify it passes**

Run: `bun test tests/integration/log-sale.test.ts`
Expected: PASS (4 tests)

- [ ] **Step 12: Run the full gate**

Run: `bun run lint && bun run typecheck && bun test`
Expected: all clean, 7 new tests on top of the prior count (3 unit + 4 integration)

- [ ] **Step 13: Commit**

```bash
git add supabase/migrations/20261207010000_sales.sql src/features/menu/infrastructure/menu-repository.ts src/features/stock/domain/types.ts src/features/stock/infrastructure/movement-repository.ts src/features/sales/ tests/unit/log-sale.test.ts tests/integration/log-sale.test.ts
git commit -m "feat(sales): add sales table, getRecipeForSize, and logSale use case"
```

---

### Task 2: /log-sale screen

**Files:**
- Create: `src/routes/log-sale.tsx`
- Modify: `src/routes/index.tsx` (add a link)

**Interfaces:**
- Consumes: Task 1's `logSale`, `getRecipeForSize`, `recordSale`, `add` (from `movement-repository.ts`), and `MenuRepository.listItems` (for the drink/size picker — reuses T-020's existing loader pattern from `src/routes/menu.tsx`).

- [ ] **Step 1: Build `src/routes/log-sale.tsx`**

A `createFileRoute("/log-sale")` component with a `loader` calling a `GET` server function that returns `listItems()` (same shape `menu.tsx` already loads). One `POST` server function wraps `logSale(menuItemSizeId, quantity, getRecipeForSize, recordSale, add)`.

Screen content, reusing established tokens/classes (header eyebrow/title/subtitle, no close button — tab-bar screen like `/menu`):
1. A `<select>` of drinks (menu items), then a second `<select>` of that drink's sizes (disabled until a drink is picked).
2. A quantity number input (default `1`).
3. A "Log sale" button, disabled when no size is picked, quantity isn't a positive number, or the picked size's recipe is empty (the picker already has each size's `recipe.length` from the loaded `MenuItemWithSizes[]` — no extra fetch needed) — the disabled state shows an inline reason, e.g. "This size has no recipe yet" (matches `count.tsx`'s pattern of a disabled button with a visible reason, never a silent no-op).
4. On success, show a confirmation line ("Logged. Stock updated.") and reset the quantity field — no navigation away, so a busy barista can log several sales in a row.

- [ ] **Step 2: Add the `/log-sale` link to `src/routes/index.tsx`**

Same `<Link>` pattern as the existing three links.

- [ ] **Step 3: Manual browser verification**

Start the dev server, seed one stock item (same approach as T-020's verification), add a menu item/size/recipe via `/menu`, then on `/log-sale`: pick the drink and size, log a sale, confirm the success message, then check `/menu`'s stock-on-hand isn't directly visible there — instead query `stock_on_hand` directly (or add a quick `onHand()` check) to confirm the ledger actually moved. Log a second sale of the same size to confirm double-logging is additive (Review Focus item 3), not merged.

- [ ] **Step 4: Run the full gate**

Run: `bun run lint && bun run typecheck && bun test`
Expected: all clean, same count as after Task 1 (no new automated tests for the UI itself, same established pattern as every prior route)

- [ ] **Step 5: Commit**

```bash
git add src/routes/log-sale.tsx src/routes/index.tsx
git commit -m "feat(sales): add /log-sale screen"
```

---

## Done when
`/log-sale` lets a person pick a drink, a size and a quantity and log it; stock on hand drops by recipe amount × quantity per ingredient, verified live against real Postgres including a double-log check; `tests/unit/log-sale.test.ts` (3 tests) and `tests/integration/log-sale.test.ts` (4 tests) pass; full gate clean; `docs/TASKS.md` T-021 moves to `done`, `docs/PROGRESS.md`/`docs/REQUIREMENTS.md`/`docs/CONTRACTS.md`/`docs/AGENT-ACTIONS-LOG.md` get their usual entries.
