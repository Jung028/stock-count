import { afterAll, beforeAll, expect, test } from "bun:test";
import { sql, SQL, runMigrations } from "~/shared/infrastructure/db";
import { confirmDraft } from "~/features/count/application/confirm-draft";
import { get, save } from "~/features/count/infrastructure/draft-repository";
import { add, addMovementsAndConfirm, getByDraftId, latestMovementDates, onHand } from "~/features/stock/infrastructure/movement-repository";
import { DraftAlreadyConfirmedError, type Movement, type NewDraft } from "~/features/stock/domain/types";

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
