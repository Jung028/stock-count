# T-016: Retry-safe confirm Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A lost reply or a flaky connection on one phone never double-adds stock or saves a half-written count. Replaying the same Confirm request, any number of times, changes stock at most once.

**Architecture:** `movements` gains `draft_id`/`line_number` and a partial unique index on them. `confirmDraft` gains a replay guard (an already-`confirmed` draft returns its stored movements, read back by `draft_id`, instead of recomputing), a staleness check (skippable with `force`) that warns instead of writing when an affected item has moved since the draft opened, and a single-transaction write (`addMovementsAndConfirm`) that inserts the movements and marks the draft confirmed together, falling back to the replay read if a concurrent request wins the unique-index race. `Draft` splits into `NewDraft` (pre-save shape) and `Draft extends NewDraft` (adds `status`/`createdAt`, what `get()` returns) so draft creation stays untouched. Both routes add a same-tick ref guard against double-taps and a "stale" panel styled like the existing skipped-line "Add anyway" panel.

**Tech Stack:** Bun (`Bun.sql`/`sql.begin` transactions), TanStack Start, Supabase/Postgres.

**Spec:** `docs/superpowers/specs/2026-12-03-retry-safe-confirm-design.md`

## Global Constraints

- `movements` is add-only; nothing here updates or deletes an existing row — the new columns are added via `alter table`, and `addMovementsAndConfirm` only ever inserts (AGENTS.md, NFR-08).
- Stock on hand stays a derived sum over `movements`, never stored (AGENTS.md, `stock_on_hand` view, unchanged).
- Confirm still gates on `lineProblems()` being empty across every line (FR-05) — the replay guard and staleness check sit around that gate, never replace it.
- One phone edits one draft — no locking, no multi-device case (architecture note, 2026-12-03). The staleness check only ever warns; it never blocks a `force: true` retry.
- Run tests as `bun run test`, not bare `bun test` (`--max-concurrency=1`; the shared local Postgres races otherwise).
- Run the dev server as `bun --bun node_modules/.bin/vite dev`, not `bun run dev`.
- Lint, typecheck (after `bun run build`, which generates `routeTree.gen.ts`) and build must all pass before the final commit.
- NFR-01: every tap target stays at least 44px; the stale panel's "Confirm anyway" button is no exception.
- CODING-RULES.md: never swallow an error — the unique-violation fallback catches only that one specific error (`SQL.PostgresError` with `errno === "23505"`), rethrowing anything else.

## Review Focus

- `force: true` must still go through the replay guard and `lineProblems()` — it only skips the staleness check, never the safety checks around it. (Task 3)
- A draft whose lines reference zero resolved items (e.g. an invoice draft that is entirely `skipped`) must not call `latestMovementDates` with an empty array, or crash doing so. (Task 3)
- The unique-violation fallback must trigger only on the specific `(draft_id, line_number)` collision (`SQL.PostgresError`, `errno === "23505"`) — any other error during the write must still propagate, never silently turn into a stale-looking success. (Task 3)
- An invoice line whose item is repeated on the same invoice (two lines, same `stockItemId` — the real sample invoice has this) must still get two distinct `line_number`s and two movement rows, never collide on the new unique index. (Task 4)
- Two confirms fired back to back for the same draft id (simulating a retried request, not a leisurely re-check) must produce exactly one set of movements, with the second call's result equal to the first's. (Task 4)

---

## Task 1: Branch, migration, domain type split, repository surfacing, ripple fixes

**Files:**
- Create: `supabase/migrations/20261205000000_retry_safe_confirm.sql`
- Modify: `src/features/stock/domain/types.ts`
- Modify: `src/features/count/infrastructure/draft-repository.ts`
- Modify: `src/features/count/application/record-count.ts`, `src/features/count/application/record-invoice.ts` (both build a pre-save draft and return it; their `Draft`-typed literals and return types narrow to `NewDraft`)
- Modify: `src/routes/count.tsx`, `src/routes/invoice.tsx` (client-held draft state narrows to `NewDraft`; routes never read `status`/`createdAt`)
- Test: `tests/integration/draft-repository.test.ts`, `tests/unit/confirm-draft.test.ts`, `tests/unit/record-invoice.test.ts` — each has a `Draft`-typed fixture or fake that breaks once `Draft` requires `status`/`createdAt`

**Interfaces:**
- Produces: `NewDraft` (`id`, `source`, `date?`, `lines`); `Draft extends NewDraft` (`+ status: "open" | "confirmed"`, `+ createdAt: Date`). `NewMovement` gains `draftId?: string`, `lineNumber?: number`; `Movement` inherits them. New `StaleWarning` type: `{ kind: "stale"; onHand: OnHand[] }`. `movements` table gains nullable `draft_id uuid references drafts(id)`, `line_number int`, and a partial unique index `movements_draft_line_unique on movements (draft_id, line_number) where draft_id is not null`. `draft-repository.ts`'s `get()` now returns the fuller `Draft`; `save()`'s parameter narrows to `NewDraft` (same shape it already receives — no body change).

- [ ] **Step 1: Branch**

Already done for this session: `feature/retry-safe-confirm`, branched from `main` (T-015 merged). If starting fresh, run `git switch -c feature/retry-safe-confirm main`.

- [ ] **Step 2: Write the migration**

`supabase/migrations/20261205000000_retry_safe_confirm.sql`:
```sql
alter table movements add column if not exists draft_id uuid references drafts (id);
alter table movements add column if not exists line_number integer;

create unique index if not exists movements_draft_line_unique
  on movements (draft_id, line_number)
  where draft_id is not null;
```

- [ ] **Step 3: Apply and confirm it's idempotent**

Run: `supabase start` (if not already running), then `psql $DATABASE_URL -f supabase/migrations/20261205000000_retry_safe_confirm.sql` twice — the second run must not error.

- [ ] **Step 4: Edit `src/features/stock/domain/types.ts`**

Split `Draft`:
```ts
export interface NewDraft {
  id: string;
  source: "count" | "invoice";
  date?: string;
  lines: DraftLine[];
}

export interface Draft extends NewDraft {
  status: "open" | "confirmed";
  createdAt: Date;
}
```
Add to `NewMovement`: `draftId?: string; lineNumber?: number;` (`Movement extends NewMovement` already inherits them, no change needed there). Add:
```ts
export interface StaleWarning {
  kind: "stale";
  onHand: OnHand[];
}
```

- [ ] **Step 5: Write the failing round-trip assertions for `get()`**

Add to `tests/integration/draft-repository.test.ts` (match its existing style):
```ts
test("get() surfaces status \"open\" and a createdAt for a freshly saved draft", async () => {
  const draft: NewDraft = { id: crypto.randomUUID(), source: "count", lines: [] };
  await save(draft);
  const found = await get(draft.id);
  expect(found?.status).toBe("open");
  expect(found?.createdAt).toBeInstanceOf(Date);
});
test("get() surfaces status \"confirmed\" after confirm()", async () => {
  const draft: NewDraft = { id: crypto.randomUUID(), source: "count", lines: [] };
  await save(draft);
  await confirm(draft.id);
  const found = await get(draft.id);
  expect(found?.status).toBe("confirmed");
});
```
(`confirm()` still exists at this point — Task 3 removes it once nothing calls it.)

- [ ] **Step 6: Run them, confirm they fail**

Run: `DATABASE_URL=... bun run test` — expect FAIL (`status`/`createdAt` not yet selected in `get()`).

- [ ] **Step 7: Update `draft-repository.ts`**

`save(draft: NewDraft)`: same body, only the parameter type changes. `get(id)`: select `status`, `created_at` alongside the existing columns; return them as `status: draftRow.status, createdAt: draftRow.created_at` on the returned `Draft` (the driver already returns `created_at`-style timestamp columns as `Date`, same as `MovementRow` — confirm empirically with Step 6's test).

- [ ] **Step 8: Run them, confirm they pass**

Run: `DATABASE_URL=... bun run test` — expect PASS.

- [ ] **Step 9: Fix the now-broken build (ripple from the `Draft`/`NewDraft` split)**

Required fields moved off `Draft` onto a type nothing here constructs directly, so every place that builds or fakes a bare `{ id, source, lines }` object typed `Draft` now fails to type-check against `NewDraft` instead:
- `record-count.ts`: `SaveDraft` becomes `(draft: NewDraft) => Promise<void>`; `recordCount`'s return type becomes `Promise<NewDraft>`; its local `const draft: Draft = ...` becomes `const draft: NewDraft = ...`.
- `record-invoice.ts`: same — `recordInvoice`'s return type becomes `Promise<NewDraft>`; its local `const draft: Draft = ...` becomes `: NewDraft`.
- `src/routes/count.tsx`: `useState<Draft | null>` → `useState<NewDraft | null>`; `updateLines`'s `const next: Draft = ...` → `: NewDraft`; `saveLinesServerFn`'s `.validator((draft: Draft) => draft)` → `(draft: NewDraft) => draft`. Import `NewDraft` alongside the existing `Draft`-from-`DraftLine`/`Movement` import (or drop the now-unused `Draft` import if nothing in this file still needs it — check).
- `src/routes/invoice.tsx`: same three changes, plus `UploadOutcome`'s `{ kind: "draft"; draft: Draft }` → `draft: NewDraft`.
- `tests/unit/confirm-draft.test.ts`: `cleanDraft`, `problemDraft`, and the three inline `invoiceDraft` literals each need `status: "open"` and `createdAt: new Date()` added — these fakes stand in for what `get()` returns, which is now the fuller `Draft`.
- `tests/unit/record-invoice.test.ts`: `const saved: Draft[] = []` → `NewDraft[]`; `const save = async (draft: Draft) => ...` → `(draft: NewDraft) => ...`.
- `tests/integration/draft-repository.test.ts`: every existing `const draft: Draft = { id, source, ... }` literal that's only ever passed to `save()` (all of them except the two new Step 5 tests, which you already wrote as `NewDraft`) → retype as `NewDraft`.

Run: `bun run typecheck && bun run test` — expect both PASS.

- [ ] **Step 10: Commit**

```bash
git add supabase/migrations/20261205000000_retry_safe_confirm.sql src/features/stock/domain/types.ts src/features/count/infrastructure/draft-repository.ts src/features/count/application/record-count.ts src/features/count/application/record-invoice.ts src/routes/count.tsx src/routes/invoice.tsx tests/integration/draft-repository.test.ts tests/unit/confirm-draft.test.ts tests/unit/record-invoice.test.ts
git commit -m "feat(stock): split Draft/NewDraft, add movements draft_id/line_number (T-016)"
```

## Task 2: `MovementRepository` additions

**Files:**
- Modify: `src/features/stock/infrastructure/movement-repository.ts`
- Test: `tests/integration/movement-repository.test.ts`

**Interfaces:**
- Consumes: `movements` with its new `draft_id`/`line_number` columns (Task 1); `sql.begin` (Bun's transaction API, `node_modules/bun-types/docs/runtime/sql.mdx`).
- Produces: `add(rows: NewMovement[])` unchanged signature, now also inserting `draft_id`/`line_number` when present on a row; `getByDraftId(draftId: string): Promise<Movement[]>`; `latestMovementDates(itemIds: number[]): Promise<Map<number, Date>>`; `addMovementsAndConfirm(rows: NewMovement[], draftId: string): Promise<Movement[]>`.

- [ ] **Step 1: Write the failing tests**

Add to `tests/integration/movement-repository.test.ts` (match its existing inline-seed style):
```ts
test("add() persists draftId/lineNumber, and getByDraftId reads them back in order", async () => {
  const draftId = crypto.randomUUID();
  await sql`insert into drafts (id, source) values (${draftId}, 'count')`;
  await add([
    { itemId, change: 1, kind: "delivery", draftId, lineNumber: 1 },
    { itemId, change: 2, kind: "delivery", draftId, lineNumber: 0 },
  ]);
  const rows = await getByDraftId(draftId);
  expect(rows.map((r) => r.lineNumber)).toEqual([0, 1]);
});

test("latestMovementDates returns the latest created_at per item, any kind, for only the given ids", async () => {
  const [other] = await sql`
    insert into stock_items (name, unit, contents_measure, contents_size, supplier_id)
    values ('Mango', 'each', 'each', 1, null) returning id
  `;
  const otherId = Number(other.id);
  await add([{ itemId, change: 1, kind: "sale" }]);
  const dates = await latestMovementDates([itemId]);
  expect(dates.get(itemId)).toBeInstanceOf(Date);
  expect(dates.has(otherId)).toBe(false);
});

test("addMovementsAndConfirm inserts rows and marks the draft confirmed, atomically", async () => {
  const draftId = crypto.randomUUID();
  await sql`insert into drafts (id, source) values (${draftId}, 'count')`;
  const inserted = await addMovementsAndConfirm(
    [{ itemId, change: 3, kind: "delivery", draftId, lineNumber: 0 }],
    draftId,
  );
  expect(inserted).toHaveLength(1);
  const [row] = await sql`select status from drafts where id = ${draftId}`;
  expect(row?.status).toBe("confirmed");
});

test("addMovementsAndConfirm rejects on a repeated (draft_id, line_number)", async () => {
  const draftId = crypto.randomUUID();
  await sql`insert into drafts (id, source) values (${draftId}, 'count')`;
  await addMovementsAndConfirm([{ itemId, change: 1, kind: "delivery", draftId, lineNumber: 0 }], draftId);
  await expect(
    addMovementsAndConfirm([{ itemId, change: 1, kind: "delivery", draftId, lineNumber: 0 }], draftId),
  ).rejects.toMatchObject({ errno: "23505" });
});
```

- [ ] **Step 2: Run them, confirm they fail**

Run: `DATABASE_URL=... bun run test` — expect FAIL, functions not defined.

- [ ] **Step 3: Implement `getByDraftId` and `latestMovementDates`**

`getByDraftId`: `select * from movements where draft_id = ${draftId} order by line_number`, mapped through the existing `toMovement`. `latestMovementDates`: return `new Map()` immediately if `itemIds.length === 0` (Review Focus); otherwise `select item_id, max(created_at) as created_at from movements where item_id = any(${itemIds}) group by item_id`, built into a `Map<number, Date>` the same way `latestCountDates` already does.

- [ ] **Step 4: Implement `addMovementsAndConfirm`**

```ts
export async function addMovementsAndConfirm(rows: NewMovement[], draftId: string): Promise<Movement[]> {
  return sql.begin(async (tx) => {
    const inserted = rows.length === 0
      ? []
      : await tx`insert into movements ${tx(rows.map((row) => ({
          item_id: row.itemId, change: row.change, kind: row.kind, draft_id: row.draftId, line_number: row.lineNumber,
        })))} returning *`;
    await tx`update drafts set status = 'confirmed', confirmed_at = now() where id = ${draftId}`;
    return inserted.map(toMovement);
  });
}
```
Also update `add()`'s existing insert to pass `draft_id: row.draftId, line_number: row.lineNumber` in its per-row object (both `undefined` when absent, which Bun sends as SQL `NULL`).

- [ ] **Step 5: Run them, confirm they pass**

Run: `DATABASE_URL=... bun run test` — expect PASS.

- [ ] **Step 6: Update `docs/CONTRACTS.md`**

C-002 `MovementRepository`: add `getByDraftId(draftId)`, `latestMovementDates(itemIds)`, `addMovementsAndConfirm(rows, draftId)` to its signature list; note `add()`'s rows now carry optional `draftId`/`lineNumber`. Add a change-log row.

- [ ] **Step 7: Commit**

```bash
git add src/features/stock/infrastructure/movement-repository.ts tests/integration/movement-repository.test.ts docs/CONTRACTS.md
git commit -m "feat(stock): MovementRepository.getByDraftId/latestMovementDates/addMovementsAndConfirm (T-016)"
```

## Task 3: `confirmDraft` rewrite — replay guard, staleness, force

**Files:**
- Modify: `src/features/count/application/confirm-draft.ts`
- Modify: `src/features/count/infrastructure/draft-repository.ts` (remove the now-unused `confirm()` export)
- Test: `tests/unit/confirm-draft.test.ts`
- Test: remove the now-obsolete `confirm() marks the draft confirmed` test from `tests/integration/draft-repository.test.ts` and its `confirm` import, and the Task 1 Step 5 test that calls `confirm()` directly — replace that one assertion by calling `addMovementsAndConfirm` instead to reach a `"confirmed"` status (see Step 1 below)

**Interfaces:**
- Consumes: `getByDraftId`, `latestMovementDates`, `addMovementsAndConfirm` (Task 2); `Draft.status`/`createdAt`, `StaleWarning` (Task 1); `SQL` (for `SQL.PostgresError`, import alongside `sql` in `src/shared/infrastructure/db.ts` and re-export it the same way).
- Produces: new `confirmDraft` signature:
```ts
export type LatestMovementDates = (itemIds: number[]) => Promise<Map<number, Date>>;
export type GetMovementsByDraft = (draftId: string) => Promise<Movement[]>;
export type AddMovementsAndConfirm = (rows: NewMovement[], draftId: string) => Promise<Movement[]>;

export async function confirmDraft(
  id: string,
  get: GetDraft,
  getOnHand: GetOnHand,
  latestMovementDates: LatestMovementDates,
  getMovementsByDraft: GetMovementsByDraft,
  addMovementsAndConfirm: AddMovementsAndConfirm,
  options: { force?: boolean } = {},
): Promise<Movement[] | LineProblem[] | StaleWarning>
```
No more `addMovements`/`confirmRow` parameters — `addMovementsAndConfirm` replaces both.

- [ ] **Step 1: Fix Task 1's Step 5 draft-repository test, and delete the obsolete `confirm()` test**

In `tests/integration/draft-repository.test.ts`: change `"get() surfaces status \"confirmed\" after confirm()"` to call `addMovementsAndConfirm([], draft.id)` instead of `confirm(draft.id)` (import it from `movement-repository`). Delete the pre-existing `"confirm() marks the draft confirmed"` test entirely, and drop `confirm` from this file's `draft-repository` import.

- [ ] **Step 2: Add `SQL` to the shared db module**

In `src/shared/infrastructure/db.ts`: `import { sql, SQL } from "bun"; export { sql, SQL };`

- [ ] **Step 3: Rewrite the fixtures and write the failing tests**

In `tests/unit/confirm-draft.test.ts`, add `status: "open"` and a fixed `createdAt` (e.g. `new Date("2026-01-01")`) to every existing fixture that doesn't already have one from Task 1. Then add:
```ts
test("a draft already confirmed returns getMovementsByDraft's result and touches nothing else", async () => {
  const confirmedDraft: Draft = { ...cleanDraft, status: "confirmed" };
  const get = async () => confirmedDraft;
  let onHandCalled = false, addCalled = false;
  const getOnHand = async (): Promise<OnHand[]> => { onHandCalled = true; return []; };
  const latestMovementDates = async () => new Map<number, Date>();
  const stored: Movement[] = [{ id: 9, itemId: 1, change: 7, kind: "count", createdAt: new Date() }];
  const getMovementsByDraft = async () => stored;
  const addMovementsAndConfirm = async (): Promise<Movement[]> => { addCalled = true; return []; };

  const result = await confirmDraft(confirmedDraft.id, get, getOnHand, latestMovementDates, getMovementsByDraft, addMovementsAndConfirm);

  expect(result).toBe(stored);
  expect(onHandCalled).toBe(false);
  expect(addCalled).toBe(false);
});

test("an open draft whose item moved after the draft's createdAt returns a StaleWarning and writes nothing", async () => {
  const draft: Draft = { ...cleanDraft, createdAt: new Date("2026-01-01") };
  const get = async () => draft;
  const getOnHand = async (): Promise<OnHand[]> => [{ itemId: 1, qty: 9, daysLeft: null }];
  const latestMovementDates = async () => new Map([[1, new Date("2026-01-02")]]);
  let addCalled = false;
  const getMovementsByDraft = async () => [];
  const addMovementsAndConfirm = async (): Promise<Movement[]> => { addCalled = true; return []; };

  const result = await confirmDraft(draft.id, get, getOnHand, latestMovementDates, getMovementsByDraft, addMovementsAndConfirm);

  expect(result).toEqual({ kind: "stale", onHand: [{ itemId: 1, qty: 9, daysLeft: null }] });
  expect(addCalled).toBe(false);
});

test("the same stale setup with force: true proceeds to write", async () => {
  const draft: Draft = { ...cleanDraft, createdAt: new Date("2026-01-01") };
  const get = async () => draft;
  const getOnHand = async (): Promise<OnHand[]> => [{ itemId: 1, qty: 9, daysLeft: null }];
  const latestMovementDates = async () => new Map([[1, new Date("2026-01-02")]]);
  const getMovementsByDraft = async () => [];
  let written: NewMovement[] = [];
  const addMovementsAndConfirm = async (rows: NewMovement[]): Promise<Movement[]> => { written = rows; return []; };

  await confirmDraft(draft.id, get, getOnHand, latestMovementDates, getMovementsByDraft, addMovementsAndConfirm, { force: true });

  expect(written).toEqual([{ itemId: 1, change: 5, kind: "count", draftId: draft.id, lineNumber: 0 }]);
});

test("an invoice draft where only a skipped line's item moved does not warn", async () => {
  const draft: Draft = {
    id: "draft-6", source: "invoice", status: "open", createdAt: new Date("2026-01-01"),
    lines: [
      { stockItemId: 1, name: "oat milk", quantity: 7, cartonSize: 1, packSize: 1, resolution: "confirmed", skipped: true },
      { stockItemId: 2, name: "soy milk", quantity: 3, cartonSize: 1, packSize: 1, resolution: "confirmed", skipped: false },
    ],
  };
  const get = async () => draft;
  const getOnHand = async (): Promise<OnHand[]> => [];
  let queriedIds: number[] = [];
  const latestMovementDates = async (ids: number[]) => { queriedIds = ids; return new Map([[1, new Date("2026-01-02")]]); };
  const getMovementsByDraft = async () => [];
  let written: NewMovement[] = [];
  const addMovementsAndConfirm = async (rows: NewMovement[]): Promise<Movement[]> => { written = rows; return []; };

  await confirmDraft(draft.id, get, getOnHand, latestMovementDates, getMovementsByDraft, addMovementsAndConfirm);

  expect(queriedIds).toEqual([2]);
  expect(written).toEqual([{ itemId: 2, change: 3, kind: "delivery", draftId: draft.id, lineNumber: 1 }]);
});

test("an invoice draft with a skipped line ahead of a kept one keeps the kept line's original index as lineNumber", async () => {
  // same draft as above, already asserts lineNumber: 1 on the kept (second, index-1) line — this test
  // documents that assertion's intent explicitly; no separate run needed if the test above covers it.
});

test("a repeated item on one invoice gets two distinct lineNumbers", async () => {
  const draft: Draft = {
    id: "draft-7", source: "invoice", status: "open", createdAt: new Date("2026-01-01"),
    lines: [
      { stockItemId: 1, name: "water", quantity: 2, cartonSize: 1, packSize: 1, resolution: "confirmed", skipped: false },
      { stockItemId: 1, name: "water", quantity: 3, cartonSize: 1, packSize: 1, resolution: "confirmed", skipped: false },
    ],
  };
  const get = async () => draft;
  const getOnHand = async (): Promise<OnHand[]> => [];
  const latestMovementDates = async () => new Map<number, Date>();
  const getMovementsByDraft = async () => [];
  let written: NewMovement[] = [];
  const addMovementsAndConfirm = async (rows: NewMovement[]): Promise<Movement[]> => { written = rows; return []; };

  await confirmDraft(draft.id, get, getOnHand, latestMovementDates, getMovementsByDraft, addMovementsAndConfirm);

  expect(written.map((r) => r.lineNumber)).toEqual([0, 1]);
});

test("a unique-violation from addMovementsAndConfirm falls back to getMovementsByDraft's result", async () => {
  const draft: Draft = { ...cleanDraft, createdAt: new Date("2026-01-01") };
  const get = async () => draft;
  const getOnHand = async (): Promise<OnHand[]> => [{ itemId: 1, qty: 0, daysLeft: null }];
  const latestMovementDates = async () => new Map<number, Date>();
  const stored: Movement[] = [{ id: 1, itemId: 1, change: 7, kind: "count", createdAt: new Date() }];
  const getMovementsByDraft = async () => stored;
  const violation = new SQL.PostgresError("duplicate key", { code: "ERR_POSTGRES_SERVER_ERROR", errno: "23505" } as never);
  const addMovementsAndConfirm = async (): Promise<Movement[]> => { throw violation; };

  const result = await confirmDraft(draft.id, get, getOnHand, latestMovementDates, getMovementsByDraft, addMovementsAndConfirm);

  expect(result).toBe(stored);
});

test("a non-unique-violation error from addMovementsAndConfirm still propagates", async () => {
  const draft: Draft = { ...cleanDraft, createdAt: new Date("2026-01-01") };
  const get = async () => draft;
  const getOnHand = async (): Promise<OnHand[]> => [{ itemId: 1, qty: 0, daysLeft: null }];
  const latestMovementDates = async () => new Map<number, Date>();
  const getMovementsByDraft = async () => [];
  const addMovementsAndConfirm = async (): Promise<Movement[]> => { throw new Error("connection reset"); };

  await expect(
    confirmDraft(draft.id, get, getOnHand, latestMovementDates, getMovementsByDraft, addMovementsAndConfirm),
  ).rejects.toThrow("connection reset");
});

test("an invoice draft with every line skipped skips the latestMovementDates call entirely and still confirms", async () => {
  const draft: Draft = {
    id: "draft-8", source: "invoice", status: "open", createdAt: new Date("2026-01-01"),
    lines: [{ stockItemId: 1, name: "oat milk", quantity: 7, cartonSize: 1, packSize: 1, resolution: "confirmed", skipped: true }],
  };
  const get = async () => draft;
  const getOnHand = async (): Promise<OnHand[]> => [];
  let latestCalled = false;
  const latestMovementDates = async () => { latestCalled = true; return new Map<number, Date>(); };
  const getMovementsByDraft = async () => [];
  let written: NewMovement[] = [];
  const addMovementsAndConfirm = async (rows: NewMovement[]): Promise<Movement[]> => { written = rows; return []; };

  await confirmDraft(draft.id, get, getOnHand, latestMovementDates, getMovementsByDraft, addMovementsAndConfirm);

  // Review Focus: a draft whose resolved item set is empty (everything skipped) must not call
  // latestMovementDates at all, not call it with an empty array — Step 5's `itemIds.length > 0` guard.
  expect(latestCalled).toBe(false);
  expect(written).toEqual([]);
});
```
Also update every pre-existing passing test in this file (the DR-31/invoice-math ones) to call `confirmDraft` with the new 6/7-argument signature (`latestMovementDates: async () => new Map()`, `getMovementsByDraft: async () => []`, and rename their `addMovements`/`confirmRow` fakes into one `addMovementsAndConfirm` fake that captures `written` and returns `rows.map(...)` as before).

- [ ] **Step 4: Run them, confirm they fail**

Run: `bun run test` — expect FAIL (old signature, old behavior).

- [ ] **Step 5: Implement the rewrite**

```ts
function linesToWrite(draft: Draft): Array<{ line: DraftLine; lineNumber: number }> {
  return draft.lines
    .map((line, lineNumber) => ({ line, lineNumber }))
    .filter(({ line }) => draft.source !== "invoice" || !line.skipped);
}
```
In `confirmDraft`: load the draft (throw if missing, unchanged). If `draft.status === "confirmed"`, return `getMovementsByDraft(id)` immediately. Otherwise run the existing `lineProblems` gate (unchanged, still returns the `LineProblem[]` and writes nothing). Then compute `const entries = linesToWrite(draft)` and `const itemIds = [...new Set(entries.map(({ line }) => line.stockItemId).filter((x): x is number => x !== null))]`. Unless `options.force`, and only when `itemIds.length > 0`, call `latestMovementDates(itemIds)`; if any id's date is after `draft.createdAt`, fetch `getOnHand()` and return `{ kind: "stale", onHand: onHand.filter((row) => itemIds.includes(row.itemId)) }`. Otherwise compute `newMovements` exactly as today (the existing `source === "invoice"` vs. count branch, count branch still calling `getOnHand()` for its own correcting math), using `entries` instead of the old `draft.lines`/`filter`, and setting `draftId: id, lineNumber` from each entry on every row. Call `addMovementsAndConfirm(newMovements, id)` inside a `try`; on an error, if `err instanceof SQL.PostgresError && err.errno === "23505"`, return `getMovementsByDraft(id)`; otherwise rethrow. Return the inserted movements on success.

- [ ] **Step 6: Remove `confirm()` from `draft-repository.ts`**

Nothing calls it anymore (confirmation now happens inside `addMovementsAndConfirm`'s transaction). Delete the export.

- [ ] **Step 7: Run them, confirm they pass**

Run: `bun run test` — expect PASS.

- [ ] **Step 8: Update `docs/CONTRACTS.md`**

U-002 `confirmDraft`: update its signature note (new `force` option, new `StaleWarning` branch in its return type); C-003 `DraftRepository`: drop `confirm(id)` from its signature list, note `get()` now returns `status`/`createdAt`.

- [ ] **Step 9: Commit**

```bash
git add src/features/count/application/confirm-draft.ts src/features/count/infrastructure/draft-repository.ts src/shared/infrastructure/db.ts tests/unit/confirm-draft.test.ts tests/integration/draft-repository.test.ts docs/CONTRACTS.md
git commit -m "feat(count): confirmDraft replay guard, staleness check, force option (T-016)"
```

## Task 4: Idempotency integration tests

**Files:**
- Create: `tests/integration/confirm-idempotency.test.ts`

**Interfaces:**
- Consumes: `confirmDraft` (Task 3), `get`/`save` (`draft-repository`), `getByDraftId`/`latestMovementDates`/`addMovementsAndConfirm`/`onHand` (`movement-repository`), `findByAlias` (existing `stock-item-repository`, only if needed to build a realistic draft — a hand-built `Draft` with a real seeded `stockItemId` is enough here, matching `movement-repository.test.ts`'s seeding style).

- [ ] **Step 1: Write the failing tests**

Seed one stock item (same inline style as `movement-repository.test.ts`'s `beforeAll`). Build and `save()` one real count draft referencing it (2+ lines).
```ts
test("two sequential confirmDraft calls for the same draft id produce one set of movements and equal results", async () => {
  const draft: NewDraft = { id: crypto.randomUUID(), source: "count", lines: [/* two lines on the seeded item(s) */] };
  await save(draft);
  const first = await confirmDraft(draft.id, get, onHand, latestMovementDates, getByDraftId, addMovementsAndConfirm);
  const second = await confirmDraft(draft.id, get, onHand, latestMovementDates, getByDraftId, addMovementsAndConfirm);
  expect(second).toEqual(first);
  const stored = await getByDraftId(draft.id);
  expect(stored).toHaveLength((first as Movement[]).length);
});

test("inserting two movements with the same (draft_id, line_number) directly is rejected by the unique index", async () => {
  const draftId = crypto.randomUUID();
  await sql`insert into drafts (id, source) values (${draftId}, 'count')`;
  await add([{ itemId, change: 1, kind: "delivery", draftId, lineNumber: 0 }]);
  await expect(add([{ itemId, change: 1, kind: "delivery", draftId, lineNumber: 0 }])).rejects.toMatchObject({ errno: "23505" });
});

test("a repeated item on one real invoice draft writes two movement rows, not a collision", async () => {
  const draft: NewDraft = {
    id: crypto.randomUUID(), source: "invoice", date: "2026-01-01",
    lines: [
      { stockItemId: itemId, name: "water", quantity: 1, cartonSize: 1, packSize: 1, resolution: "confirmed", skipped: false },
      { stockItemId: itemId, name: "water", quantity: 2, cartonSize: 1, packSize: 1, resolution: "confirmed", skipped: false },
    ],
  };
  await save(draft);
  const result = await confirmDraft(draft.id, get, onHand, latestMovementDates, getByDraftId, addMovementsAndConfirm);
  expect((result as Movement[])).toHaveLength(2);
});
```

- [ ] **Step 2: Run them, confirm they fail**

Run: `DATABASE_URL=... bun run test` — expect FAIL until wiring is exactly right (no new production code expected — this proves Tasks 1-3 compose correctly against the real database).

- [ ] **Step 3: Fix wiring until it passes**

- [ ] **Step 4: Run them, confirm they pass**

Run: `DATABASE_URL=... bun run test` (twice, for migration idempotency) — expect PASS both times.

- [ ] **Step 5: Commit**

```bash
git add tests/integration/confirm-idempotency.test.ts
git commit -m "test(count): confirm-idempotency integration tests (T-016)"
```

## Task 5: UI — ref guard, stale panel, both routes

**Files:**
- Modify: `src/routes/count.tsx`, `src/routes/invoice.tsx`

**Interfaces:**
- Consumes: `confirmDraft`'s new signature and `StaleWarning` (Task 3); `getByDraftId`, `latestMovementDates`, `addMovementsAndConfirm` (Task 2) in place of the old `add`/`confirm` wiring inside each route's `confirmServerFn`.

- [ ] **Step 1: Update `confirmServerFn` in both routes**

```ts
const confirmServerFn = createServerFn({ method: "POST" })
  .validator((data: { id: string; force?: boolean }) => data)
  .handler(async ({ data }) =>
    confirmDraft(data.id, get, onHand, latestMovementDates, getByDraftId, addMovementsAndConfirm, { force: data.force }),
  );
```
Update each file's `movement-repository` import list accordingly (drop `add`/`confirm` if nothing else in the file still needs them — `count.tsx` and `invoice.tsx` currently import `add`/`confirm`/`onHand`/`latestCountDates` only for this server function, so check and trim to `onHand, latestMovementDates, getByDraftId, addMovementsAndConfirm` plus whatever `invoice.tsx` still needs for `latestCountDates` in its own `checkInvoiceServerFn`/`uploadInvoiceServerFn`).

- [ ] **Step 2: Add the `Result` union's `"stale"` kind and a type guard**

```ts
type Result =
  | { kind: "movements"; movements: Movement[] }
  | { kind: "problems"; problems: LineProblem[] }
  | { kind: "stale"; onHand: OnHand[] };
```
`confirmDraft`'s outcome is `Movement[] | LineProblem[] | StaleWarning` — `StaleWarning` is the only non-array variant, so branch with `Array.isArray(outcome)` before the existing `isProblems` check.

- [ ] **Step 3: Add the ref guard and rewrite `handleConfirm`**

Both files: add `const confirmingRef = useRef(false);` at the top of the component. `handleConfirm` becomes:
```ts
async function handleConfirm(force = false) {
  if (!draft || confirmingRef.current) return;
  confirmingRef.current = true;
  setBusy(true);
  try {
    const outcome = await confirmServerFn({ data: { id: draft.id, force } });
    if (!Array.isArray(outcome)) {
      setResult({ kind: "stale", onHand: outcome.onHand });
    } else if (isProblems(outcome)) {
      setResult({ kind: "problems", problems: outcome });
    } else {
      setResult({ kind: "movements", movements: outcome });
      setDraft(null);
    }
  } finally {
    confirmingRef.current = false;
    setBusy(false);
  }
}
```
(`count.tsx` gains the `setDraft(null)` on success here — it didn't clear the draft before; `invoice.tsx` already did.)

- [ ] **Step 4: Render the stale panel**

Below the existing line list, in place of the plain Confirm button while `result?.kind === "stale"`: a `bg-amber-50`/`border-amber-600`/`text-amber-800` panel (same classes as the existing `skipped`-line panel in `invoice.tsx`) listing each `result.onHand` row's current qty next to the matching draft line's name (match by `row.itemId === line.stockItemId` over `draft?.lines`), then a `min-h-11` amber-bordered "Confirm anyway" button calling `handleConfirm(true)`. When `result?.kind !== "stale"`, render the existing plain green Confirm button as today.

- [ ] **Step 5: Run the full test suite and typecheck**

Run: `bun run lint && bun run typecheck && bun run test` — all PASS (no new automated test exercises the UI directly; Task 6's browser pass covers it).

- [ ] **Step 6: Commit**

```bash
git add src/routes/count.tsx src/routes/invoice.tsx
git commit -m "feat(count): ref-guarded confirm, stale-stock warning panel (T-016)"
```

## Task 6: Browser verification, records, final gate, PR

**Files:**
- Modify: `docs/TASKS.md` (T-016 -> `review` or `done`, your call based on gate results), `docs/PROGRESS.md`, `docs/AGENT-ACTIONS-LOG.md`, `docs/ARCHITECTURE.md` (if its 2026-12-03 note needs a status word added once this is built)

- [ ] **Step 1: Verify in a real browser**

Start the dev server (`bun --bun node_modules/.bin/vite dev`). Using the browser tool: confirm a count draft normally (success, draft clears). Then, to force a stale warning: open a count draft for an item, in another tab/request add a `delivery` movement for that same item (or directly `insert into movements`), then Confirm the first draft — the amber "stock changed" panel should appear instead of writing; tap "Confirm anyway" and verify it writes. Separately, confirm a draft, then call the confirm server function again for the same id (e.g. by re-submitting, or via a second tab still showing the Confirm button before it cleared) and verify no second set of movements appears in Postgres. Check the browser console for errors throughout.

- [ ] **Step 2: Update the records**

`docs/TASKS.md` (T-016 status + note), `docs/PROGRESS.md` (one line), `docs/AGENT-ACTIONS-LOG.md` (one row summarizing the task), `docs/ARCHITECTURE.md` (mark the 2026-12-03 note built, if it's written as a forward-looking plan today).

- [ ] **Step 3: Final gate**

Run: `bun run lint && bun run build && bun run typecheck && bun run test` (twice, for migration idempotency) — all must pass.

- [ ] **Step 4: Commit, push, open the PR**

```bash
git add -A
git commit -m "docs: T-016 retry-safe confirm records update"
git push -u origin feature/retry-safe-confirm
gh pr create --title "feat(count): retry-safe confirm (T-016)" --body "..."
```

Wait for merge before branching for the next task (AGENTS.md's one-branch-in-flight rule).
