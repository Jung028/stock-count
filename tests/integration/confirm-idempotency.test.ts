import { afterAll, beforeAll, expect, test } from "bun:test";
import { sql, SQL, runMigrations } from "~/shared/infrastructure/db";
import { confirmDraft } from "~/features/count/application/confirm-draft";
import { get, save } from "~/features/count/infrastructure/draft-repository";
import { add, addMovementsAndConfirm, getByDraftId, latestMovementDates, onHand } from "~/features/stock/infrastructure/movement-repository";
import { DraftAlreadyConfirmedError, type Movement, type NewDraft, type NewMovement } from "~/features/stock/domain/types";

let itemId: number;

beforeAll(async () => {
  await runMigrations();
  const [supplier] = await sql`insert into suppliers (name) values ('Reuben Hills') returning id`;
  const [item] = await sql`
    insert into stock_items (name, unit, contents_measure, contents_size, supplier_id)
    values ('Oat milk', 'carton', 'ml', 1000, ${supplier.id})
    returning id
  `;
  itemId = Number(item.id);
});

afterAll(async () => {
  await sql`drop table if exists draft_lines, drafts cascade`;
  await sql`drop view if exists stock_on_hand`;
  await sql`drop table if exists movements, stock_item_aliases, stock_items, suppliers cascade`;
});

test("two sequential confirmDraft calls for the same draft id produce one set of movements and equal results", async () => {
  const draft: NewDraft = {
    id: crypto.randomUUID(),
    source: "count",
    lines: [
      { stockItemId: itemId, name: "oat milk", quantity: 2, cartonSize: 1, packSize: 1, resolution: "confirmed", skipped: false },
      { stockItemId: itemId, name: "oat milk", quantity: 1, cartonSize: 1, packSize: 1, resolution: "confirmed", skipped: false },
    ],
  };
  await save(draft);
  const first = await confirmDraft(draft.id, get, onHand, latestMovementDates, getByDraftId, addMovementsAndConfirm);
  const second = await confirmDraft(draft.id, get, onHand, latestMovementDates, getByDraftId, addMovementsAndConfirm);
  expect(second).toEqual(first);
  const stored = await getByDraftId(draft.id);
  expect(stored).toHaveLength((first as Movement[]).length);
});

// Carried-forward finding from the whole-branch review: the "two sequential calls" test above never
// exercises the real race-recovery path, because the first call fully completes (including the
// draft's status flip to confirmed) before the second call's get(id) even runs — so the second call
// always short-circuits at confirmDraft's replay guard and never reaches the unique-index conflict.
//
// A plain `Promise.all([confirmDraft(...), confirmDraft(...)])` with the real `get` was tried first,
// as the simpler option. Measured over 20 runs it raced only ~45% of the time (9/20): Bun's event
// loop and the connection pool often let the first call's `get` -> ... -> addMovementsAndConfirm
// chain fully resolve, including the status flip, before the second call's `get` even issues its
// query, so the second call kept hitting the replay guard instead of the real conflict (confirmed by
// a `conflicts` counter wrapping addMovementsAndConfirm going to 0 on those runs). That is not
// reliable enough to assert on every run, so this test uses the review's forced-snapshot fallback
// instead: both calls are fed the SAME pre-fetched "open" snapshot of the draft via a stub `get`, so
// neither can ever take the replay guard — both are forced past it into the real write path, where
// the `(draft_id, line_number)` unique index guarantees exactly one of the two real
// addMovementsAndConfirm transactions is rejected. This is deterministic: confirmed clean across 20
// repeated runs (see test report).
test("two confirmDraft calls given the same stale 'open' snapshot are forced to race on the unique index: one hits the real conflict and replays the other's result", async () => {
  const draft: NewDraft = {
    id: crypto.randomUUID(),
    source: "count",
    lines: [
      { stockItemId: itemId, name: "oat milk", quantity: 5, cartonSize: 1, packSize: 1, resolution: "confirmed", skipped: false },
    ],
  };
  await save(draft);

  // Both calls are handed this same pre-confirm snapshot (status "open") instead of querying live,
  // so neither one can ever see a "confirmed" status and take the replay guard.
  const snapshot = await get(draft.id);
  if (!snapshot) throw new Error("test setup: draft not found immediately after save");
  const staleGet = async () => snapshot;

  let conflicts = 0;
  const trackedAddMovementsAndConfirm = async (rows: NewMovement[], draftId: string) => {
    try {
      return await addMovementsAndConfirm(rows, draftId);
    } catch (err) {
      if (err instanceof DraftAlreadyConfirmedError) conflicts++;
      throw err;
    }
  };

  const [first, second] = await Promise.all([
    confirmDraft(draft.id, staleGet, onHand, latestMovementDates, getByDraftId, trackedAddMovementsAndConfirm),
    confirmDraft(draft.id, staleGet, onHand, latestMovementDates, getByDraftId, trackedAddMovementsAndConfirm),
  ]);

  // Proof the race actually happened against real Postgres: exactly one of the two calls hit the
  // real (draft_id, line_number) unique-index violation and had it translated into
  // DraftAlreadyConfirmedError by addMovementsAndConfirm. Since both calls were forced past the
  // replay guard (same stale "open" snapshot for both), this can only come from the real write path.
  expect(conflicts).toBe(1);

  expect(second).toEqual(first);

  const stored = await getByDraftId(draft.id);
  expect(stored).toHaveLength(1);

  // "count" draft lines set the item's on-hand to the counted quantity (the change written is
  // counted - current, computed from the same pre-write on-hand both racing calls read) — so the
  // on-hand after exactly one write lands at the counted quantity itself, not starting + quantity.
  const after = await onHand();
  const endingQty = after.find((row) => row.itemId === itemId)?.qty ?? 0;
  expect(endingQty).toBe(5);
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

// Carried-forward finding from Task 3's review: addMovementsAndConfirm must only translate the
// (draft_id, line_number) unique violation into DraftAlreadyConfirmedError. A different constraint
// violation (here, an item_id foreign-key violation) must pass through as a plain Postgres error.
test("a non-conflict Postgres error (FK violation) from addMovementsAndConfirm is not swallowed into DraftAlreadyConfirmedError", async () => {
  const draftId = crypto.randomUUID();
  await sql`insert into drafts (id, source) values (${draftId}, 'count')`;
  const nonexistentItemId = 999_999_999;

  const call = addMovementsAndConfirm(
    [{ itemId: nonexistentItemId, change: 1, kind: "delivery", draftId, lineNumber: 0 }],
    draftId,
  );

  await expect(call).rejects.not.toBeInstanceOf(DraftAlreadyConfirmedError);
  await expect(call.catch((err) => err)).resolves.toBeInstanceOf(SQL.PostgresError);
  await expect(call.catch((err) => err)).resolves.toMatchObject({ errno: "23503" });

  // The draft must not have been left confirmed by a failed write.
  const [row] = await sql`select status from drafts where id = ${draftId}`;
  expect(row?.status).toBe("open");
});
